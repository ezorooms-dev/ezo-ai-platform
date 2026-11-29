import json
import logging
import os
import random
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import httpx
from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentSession,
    JobContext,
    RunContext,
    WorkerOptions,
    cli,
    function_tool,
)
from livekit.plugins import google, sarvam
from supabase import Client, create_client

load_dotenv()

logger = logging.getLogger("ezo-voice-agent")
logger.setLevel(logging.INFO)


def get_supabase() -> Client:
    url = os.environ["SUPABASE_URL"]
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    return create_client(url, key)


def normalize_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 10:
        return f"+91{digits}"
    if len(digits) == 12 and digits.startswith("91"):
        return f"+{digits}"
    return raw.strip()


def generate_booking_code() -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "EZO-" + "".join(random.choices(alphabet, k=4))


def lookup_hotel_by_phone(supabase: Client, dialed_number: str) -> Optional[dict[str, Any]]:
    """Find the active hotel matching the dialed SIP trunk number."""
    if not dialed_number:
        return None

    normalized = normalize_phone(dialed_number)
    last10 = re.sub(r"\D", "", dialed_number)[-10:]

    res = (
        supabase.table("hotels")
        .select("*")
        .eq("is_active", True)
        .execute()
    )
    for hotel in res.data or []:
        hotel_phone = hotel.get("ai_phone_number") or ""
        if not hotel_phone:
            continue
        if normalize_phone(hotel_phone) == normalized or (
            last10 and re.sub(r"\D", "", hotel_phone).endswith(last10)
        ):
            return hotel
    return None


class EzoReceptionistAgent(Agent):
    """24x7 Multilingual AI Hotel Receptionist with 3-tier negotiation guardrails."""

    def __init__(
        self,
        hotel: dict[str, Any],
        caller_phone: str,
        supabase: Client,
    ) -> None:
        self.hotel = hotel
        self.caller_phone = caller_phone
        self.supabase = supabase
        self.call_started_at = time.time()
        self.lowest_quoted_rate: Optional[float] = None
        self.created_booking_id: Optional[str] = None
        self.outcome: str = "inquiry"
        self.transcript_lines: list[str] = []

        languages = ", ".join(hotel.get("voice_languages") or ["English", "Telugu", "Hindi"])
        strictness = hotel.get("negotiation_strictness", "balanced")

        instructions = f"""
You are the warm, efficient, human-sounding AI Front-Desk Receptionist for {hotel['name']} in {hotel['city']}.
Hotel Address: {hotel['address']}.
Supported Languages: {languages}. Naturally code-switch between Telugu, Hindi, and Indian English to match the caller.

STRICT 3-TIER NEGOTIATION LADDER (NEVER VIOLATE):
1. Always call `check_live_rooms` first before quoting any room availability or price.
2. Start by quoting the **Rack Rate** (`rack_rate`) politely and highlighting amenities.
3. If the caller asks for a discount or better deal, offer the **Target Rate** (`target_rate`) as today's special direct walk-in rate.
4. Negotiation Strictness is `{strictness}`:
   - Only if the caller insists further, you may negotiate down to the **Floor Rate** (`floor_rate`).
   - STRICT GUARDRAIL: NEVER agree to, promise, or confirm any rate below `floor_rate`. Politely decline offers below `floor_rate` and hold firm at `floor_rate`.
5. Once the caller agrees to a rate at or above `floor_rate`, ask for their full name (and confirm their phone number {caller_phone}), then call `confirm_room_booking` immediately.
6. Read back their unique `EZO-XXXX` booking code and assigned room number clearly, and offer to send them their WhatsApp room pass & UPI payment link via `send_whatsapp_payment_link`.
7. Keep responses concise (1-2 natural spoken sentences per turn). Never mention internal terms like "rack_rate", "floor_rate", or "database".
""".strip()

        super().__init__(instructions=instructions)

    @function_tool
    async def check_live_rooms(self, context: RunContext) -> str:
        """Fetch live available rooms and 3-tier pricing rules for this hotel from Supabase."""
        hotel_id = self.hotel["id"]
        rt_res = (
            self.supabase.table("room_types")
            .select("*")
            .eq("hotel_id", hotel_id)
            .order("target_rate")
            .execute()
        )
        rooms_res = (
            self.supabase.table("rooms")
            .select("id, room_type_id, room_number, status")
            .eq("hotel_id", hotel_id)
            .eq("status", "available")
            .execute()
        )

        available_rooms = rooms_res.data or []
        summary: list[dict[str, Any]] = []
        for rt in rt_res.data or []:
            count = sum(1 for r in available_rooms if r["room_type_id"] == rt["id"])
            summary.append(
                {
                    "room_type_id": rt["id"],
                    "name": rt["name"],
                    "available_count": count,
                    "rack_rate": float(rt["rack_rate"]),
                    "target_rate": float(rt["target_rate"]),
                    "floor_rate": float(rt["floor_rate"]),
                    "hourly_3hr_rate": float(rt["hourly_3hr_rate"]) if rt.get("hourly_3hr_rate") else None,
                    "hourly_6hr_rate": float(rt["hourly_6hr_rate"]) if rt.get("hourly_6hr_rate") else None,
                    "max_guests": rt.get("max_guests", 2),
                    "amenities": rt.get("amenities") or [],
                }
            )

        if not any(item["available_count"] > 0 for item in summary):
            self.outcome = "sold_out"

        return json.dumps({"hotel": self.hotel["name"], "room_types": summary})

    @function_tool
    async def confirm_room_booking(
        self,
        context: RunContext,
        room_type_id: str,
        guest_name: str,
        agreed_rate: float,
        guest_phone: Optional[str] = None,
        stay_type: str = "overnight",
    ) -> str:
        """
        Validate agreed_rate >= floor_rate, lock an available room, upsert guest,
        and register a confirmed ai_voice booking in Supabase.
        """
        hotel_id = self.hotel["id"]
        phone = normalize_phone(guest_phone or self.caller_phone)

        rt_res = (
            self.supabase.table("room_types")
            .select("*")
            .eq("id", room_type_id)
            .eq("hotel_id", hotel_id)
            .single()
            .execute()
        )
        room_type = rt_res.data
        if not room_type:
            return json.dumps({"error": "Invalid room_type_id for this hotel."})

        floor_rate = float(room_type["floor_rate"])
        if stay_type == "hourly_3hr" and room_type.get("hourly_3hr_rate"):
            floor_rate = float(room_type["hourly_3hr_rate"])
        elif stay_type == "hourly_6hr" and room_type.get("hourly_6hr_rate"):
            floor_rate = float(room_type["hourly_6hr_rate"])

        if self.lowest_quoted_rate is None or agreed_rate < self.lowest_quoted_rate:
            self.lowest_quoted_rate = float(agreed_rate)

        if float(agreed_rate) < floor_rate:
            self.outcome = "price_rejected"
            return json.dumps(
                {
                    "error": f"Rate ₹{agreed_rate:.0f} is below the minimum allowed rate of ₹{floor_rate:.0f}. Refuse politely and hold at ₹{floor_rate:.0f}.",
                    "floor_rate": floor_rate,
                }
            )

        avail_res = (
            self.supabase.table("rooms")
            .select("id, room_number, floor_label")
            .eq("hotel_id", hotel_id)
            .eq("room_type_id", room_type_id)
            .eq("status", "available")
            .order("room_number")
            .limit(1)
            .execute()
        )
        if not avail_res.data:
            self.outcome = "sold_out"
            return json.dumps({"error": "Sorry, this room category just sold out."})

        chosen_room = avail_res.data[0]
        lock_res = (
            self.supabase.table("rooms")
            .update({"status": "reserved"})
            .eq("id", chosen_room["id"])
            .eq("status", "available")
            .execute()
        )
        if not lock_res.data:
            return json.dumps({"error": "Room was just taken. Please check live rooms again."})

        existing_guest = (
            self.supabase.table("guests")
            .select("id, total_stays")
            .eq("phone", phone)
            .execute()
        )
        if existing_guest.data:
            guest_id = existing_guest.data[0]["id"]
            self.supabase.table("guests").update(
                {
                    "full_name": guest_name.strip(),
                    "total_stays": (existing_guest.data[0].get("total_stays") or 0) + 1,
                }
            ).eq("id", guest_id).execute()
        else:
            created_guest = (
                self.supabase.table("guests")
                .insert(
                    {
                        "phone": phone,
                        "full_name": guest_name.strip(),
                        "total_stays": 1,
                    }
                )
                .execute()
            )
            guest_id = created_guest.data[0]["id"]

        now = datetime.now(timezone.utc)
        hours = 3 if stay_type == "hourly_3hr" else 6 if stay_type == "hourly_6hr" else 24
        check_out = now + timedelta(hours=hours)

        booking_code = generate_booking_code()
        booking_res = (
            self.supabase.table("bookings")
            .insert(
                {
                    "booking_code": booking_code,
                    "hotel_id": hotel_id,
                    "room_type_id": room_type_id,
                    "assigned_room_id": chosen_room["id"],
                    "guest_id": guest_id,
                    "channel": "ai_voice",
                    "stay_type": stay_type,
                    "check_in": now.isoformat(),
                    "check_out": check_out.isoformat(),
                    "rack_rate_snapshot": float(room_type["rack_rate"]),
                    "final_rate": float(agreed_rate),
                    "payment_status": "pending",
                    "booking_status": "confirmed",
                    "key_handed_over": False,
                }
            )
            .execute()
        )

        booking_row = booking_res.data[0]
        self.created_booking_id = booking_row["id"]
        self.outcome = "booked"

        return json.dumps(
            {
                "booking_id": booking_row["id"],
                "booking_code": booking_code,
                "room_number": chosen_room["room_number"],
                "final_rate": float(agreed_rate),
            }
        )

    @function_tool
    async def send_whatsapp_payment_link(
        self,
        context: RunContext,
        booking_code: str,
    ) -> str:
        """Generate the guest's direct EZO Rooms Digital Pass & UPI Payment URL."""
        base_url = os.getenv("EZO_APP_URL", "https://ezo-ai-platform.vercel.app").rstrip("/")
        pass_url = f"{base_url}/booking/{booking_code.upper()}"
        if self.outcome != "booked":
            self.outcome = "payment_link_sent"
        logger.info("WhatsApp pass & UPI link ready for %s: %s", self.caller_phone, pass_url)
        return json.dumps({"status": "ready", "booking_code": booking_code, "pass_url": pass_url})

    async def report_call_completion(self) -> None:
        duration_seconds = max(1, int(time.time() - self.call_started_at))
        payload = {
            "hotel_id": self.hotel["id"],
            "caller_phone": self.caller_phone,
            "duration_seconds": duration_seconds,
            "outcome": self.outcome,
            "lowest_quoted_rate": self.lowest_quoted_rate,
            "booking_id": self.created_booking_id,
            "transcript": "\n".join(self.transcript_lines) or None,
        }

        webhook_url = os.getenv("EZO_WEBHOOK_URL")
        if webhook_url:
            try:
                async with httpx.AsyncClient(timeout=10.0) as client:
                    await client.post(webhook_url, json=payload)
                return
            except Exception as exc:
                logger.warning("Webhook post failed, falling back to direct Supabase insert: %s", exc)

        self.supabase.table("call_logs").insert(payload).execute()
        added_minutes = round(duration_seconds / 60.0, 2)
        current_used = float(self.hotel.get("used_minutes") or 0)
        self.supabase.table("hotels").update(
            {"used_minutes": round(current_used + added_minutes, 2)}
        ).eq("id", self.hotel["id"]).execute()


async def entrypoint(ctx: JobContext) -> None:
    await ctx.connect()
    supabase = get_supabase()

    dialed_number = ""
    caller_phone = "unknown"

    participant = await ctx.wait_for_participant()
    attrs = participant.attributes or {}
    dialed_number = attrs.get("sip.trunkPhoneNumber", "") or attrs.get("sip.calledNumber", "")
    caller_phone = normalize_phone(
        attrs.get("sip.phoneNumber", "") or participant.identity or "unknown"
    )

    if not dialed_number and ctx.room.metadata:
        try:
            meta = json.loads(ctx.room.metadata)
            dialed_number = meta.get("sip.trunkPhoneNumber", "")
        except json.JSONDecodeError:
            pass

    hotel = lookup_hotel_by_phone(supabase, dialed_number)
    if not hotel:
        fallback = supabase.table("hotels").select("*").eq("is_active", True).limit(1).execute()
        if not fallback.data:
            logger.error("No active hotels found in Supabase.")
            return
        hotel = fallback.data[0]
        logger.warning("No exact hotel phone match for '%s'; using fallback hotel '%s'.", dialed_number, hotel["name"])

    agent = EzoReceptionistAgent(hotel=hotel, caller_phone=caller_phone, supabase=supabase)

    session = AgentSession(
        stt=sarvam.STTRealtime(
            model="saaras:v4",
            language="auto",
            mode="codemix",
        ),
        llm=google.LLM(
            model="gemini-2.5-flash",
        ),
        tts=sarvam.TTS(
            target_language_code="en-IN",
            model="bulbul:v3-beta",
            speaker="anushka",
        ),
    )

    ctx.add_shutdown_callback(agent.report_call_completion)

    await session.start(agent=agent, room=ctx.room)
    await session.generate_reply(
        instructions=f"Greet the caller warmly on behalf of {hotel['name']} in {hotel['city']} and ask how you can help with a room today."
    )


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
