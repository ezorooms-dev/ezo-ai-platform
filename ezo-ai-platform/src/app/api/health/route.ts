import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const envStatus = {
    NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    RAZORPAY_KEY_ID: Boolean(process.env.RAZORPAY_KEY_ID),
    RAZORPAY_KEY_SECRET: Boolean(process.env.RAZORPAY_KEY_SECRET),
  };

  let dbConnected = false;
  let dbError: string | null = null;
  let activeHotelsCount = 0;

  if (envStatus.NEXT_PUBLIC_SUPABASE_URL && envStatus.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = getSupabaseAdmin();
      const { count, error } = await supabase
        .from("hotels")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true);

      if (error) {
        dbError = error.message;
      } else {
        dbConnected = true;
        activeHotelsCount = count ?? 0;
      }
    } catch (err) {
      dbError = err instanceof Error ? err.message : "Database connection failed";
    }
  } else {
    dbError = "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY";
  }

  return NextResponse.json(
    {
      ok: dbConnected,
      env: envStatus,
      dbConnected,
      activeHotelsCount,
      dbError,
      timestamp: new Date().toISOString(),
    },
    { status: dbConnected ? 200 : 503 }
  );
}
