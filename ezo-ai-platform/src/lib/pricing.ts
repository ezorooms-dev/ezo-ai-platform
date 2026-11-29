export interface EzoPlan {
  id: "pilot" | "desk" | "growth" | "autopilot";
  name: string;
  tagline: string;
  price: number;
  billingLabel: string;
  includedMinutes: number;
  badge?: string;
  benefits: string[];
}

export const EZO_PLANS: EzoPlan[] = [
  {
    id: "pilot",
    name: "EZO Pilot",
    tagline: "All-access 15-day trial to prove real ROI",
    price: 2999,
    billingLabel: "for 15 days",
    includedMinutes: 250,
    badge: "15-Day Trial",
    benefits: [
      "Full QR Desk Standee + EZO Rooms Consumer App listing",
      "After-8 PM Last-Minute Deals + 3/6/12/24hr stays",
      "24×7 AI Voice Receptionist (250 AI mins included)",
      "Zero commission direct bank payouts",
    ],
  },
  {
    id: "desk",
    name: "EZO Desk",
    tagline: "QR Booking & Zero-Leakage Front Desk OS",
    price: 3499,
    billingLabel: "/ month",
    includedMinutes: 0,
    benefits: [
      "Printable Reception QR Standee (45-sec guest lock)",
      "0% OTA commission & direct bank settlements",
      "Live room & housekeeping grid + Staff Lock Mode",
      "One-Time KYC express check-in register",
    ],
  },
  {
    id: "growth",
    name: "EZO Growth",
    tagline: "QR Desk + EZO Rooms Consumer App + Deals",
    price: 5999,
    billingLabel: "/ month",
    includedMinutes: 0,
    badge: "Most Popular",
    benefits: [
      "Everything in EZO Desk",
      "Featured listing on EZO Rooms Guest App",
      "Flexible 3h / 6h / 12h / 24h stays",
      "After-8 PM Last-Minute Deals dynamic pricing engine",
    ],
  },
  {
    id: "autopilot",
    name: "EZO Autopilot",
    tagline: "QR + Guest App + 24×7 AI Voice Receptionist",
    price: 14499,
    billingLabel: "/ month",
    includedMinutes: 1000,
    badge: "Full Automation",
    benefits: [
      "Everything in EZO Growth",
      "Dedicated +91 Telugu, Hindi & English AI Receptionist",
      "1,000 AI voice minutes/mo with 3-tier price negotiation",
      "Call recordings, transcripts & WhatsApp UPI links",
    ],
  },
];

export interface LastMinuteDealResult {
  active: boolean;
  dealPrice: number;
  basePrice: number;
  dropPercent: number;
  surgePercent: number;
  hoursSinceStart: number;
  occupancyPercent: number;
  demandLabel: string;
}

/**
 * Computes the After-8 PM Last-Minute Deal price based on:
 * 1. Hours elapsed since 8 PM IST (price steps down every hour)
 * 2. Current occupancy % (higher vacancy = steeper hourly drop)
 * 3. Live traffic surge (high recent views + low rooms left = slight upward nudge)
 * 4. Hard floor_rate guardrail (never drops below floor_rate)
 */
export function computeLastMinuteDealPrice(params: {
  enabled: boolean;
  startHour?: number;
  targetRate: number;
  floorRate: number;
  availableRooms: number;
  totalRooms: number;
  recentViews?: number;
  previewMode?: boolean;
}): LastMinuteDealResult {
  const {
    enabled,
    startHour = 20,
    targetRate,
    floorRate,
    availableRooms,
    totalRooms,
    recentViews = 0,
    previewMode = false,
  } = params;

  const basePrice = Number(targetRate);
  const safeFloor = Number(floorRate);

  // Current IST hour (UTC+5:30)
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const istHour = new Date(istMs).getUTCHours();

  const isAfterStart = istHour >= startHour || istHour < 4;
  const effectiveActive = enabled && availableRooms > 0 && (isAfterStart || previewMode);

  const safeTotal = Math.max(1, totalRooms);
  const occupiedRooms = Math.max(0, safeTotal - availableRooms);
  const occupancyPercent = Math.round((occupiedRooms / safeTotal) * 100);

  if (!effectiveActive) {
    return {
      active: false,
      dealPrice: basePrice,
      basePrice,
      dropPercent: 0,
      surgePercent: 0,
      hoursSinceStart: 0,
      occupancyPercent,
      demandLabel: "Standard Walk-in Rate",
    };
  }

  let hoursSinceStart = 1;
  if (isAfterStart) {
    hoursSinceStart = istHour >= startHour ? istHour - startHour + 1 : istHour + (24 - startHour) + 1;
  } else if (previewMode) {
    hoursSinceStart = 2; // Simulate 10 PM drop in preview mode
  }
  hoursSinceStart = Math.min(6, Math.max(1, hoursSinceStart));

  // Occupancy-driven hourly drop rate
  const hourlyDropStep =
    occupancyPercent < 45 ? 7 : occupancyPercent < 70 ? 4 : 2;
  const rawDropPct = Math.min(30, hoursSinceStart * hourlyDropStep);

  // Live traffic surge protection when demand spikes & inventory is tight
  let surgePercent = 0;
  let demandLabel = `Dropping every hour · ${availableRooms} left`;
  if (recentViews >= 8 && availableRooms <= 2) {
    surgePercent = 8;
    demandLabel = "High demand surge · Almost gone";
  } else if (recentViews >= 4 && availableRooms <= 3) {
    surgePercent = 4;
    demandLabel = "Rising traffic · Price nudged up";
  }

  const netMultiplier = Math.max(0.65, 1 - rawDropPct / 100 + surgePercent / 100);
  const calculated = Math.round((basePrice * netMultiplier) / 10) * 10;
  const clampedPrice = Math.min(basePrice, Math.max(safeFloor, calculated));

  return {
    active: true,
    dealPrice: clampedPrice,
    basePrice,
    dropPercent: rawDropPct,
    surgePercent,
    hoursSinceStart,
    occupancyPercent,
    demandLabel,
  };
}
