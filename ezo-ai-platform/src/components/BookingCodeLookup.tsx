"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ArrowRight } from "lucide-react";

export default function BookingCodeLookup() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/booking/${encodeURIComponent(cleaned)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 max-w-md">
      <div className="relative flex-1">
        <KeyRound className="w-4 h-4 text-[#D99B00] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Have a pass? Enter EZO-XXXX"
          className="w-full rounded-full bg-white border border-[#E8E0D0] pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#111111] placeholder:text-[#8A8478] focus:outline-none focus:border-[#FFC107] shadow-crew-card"
        />
      </div>
      <button
        type="submit"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#111111] text-white font-bold px-4 py-2.5 text-xs sm:text-sm hover:bg-neutral-800 transition whitespace-nowrap"
      >
        Open Pass
        <ArrowRight className="w-3.5 h-3.5 text-[#FFC107]" />
      </button>
    </form>
  );
}
