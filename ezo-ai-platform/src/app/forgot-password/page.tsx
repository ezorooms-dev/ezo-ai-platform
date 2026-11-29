"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: `${window.location.origin}/login` }
      );
      if (resetErr) setError(resetErr.message);
      else setSent(true);
    } catch {
      setError("Could not send password reset email.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] flex items-center justify-center p-4">
      <div className="max-w-md w-full rounded-4xl bg-white border border-[#E8E0D0] p-6 sm:p-8 space-y-5 shadow-crew-float">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5E5A52] hover:text-[#111111]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>

        <div>
          <h1 className="text-2xl font-black tracking-tight">Reset Password</h1>
          <p className="text-xs text-[#5E5A52] mt-1">
            Enter your account email and we&apos;ll send a reset link.
          </p>
        </div>

        {sent ? (
          <div className="rounded-3xl bg-emerald-50 border border-emerald-200 p-5 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-sm font-black text-emerald-950">Reset Link Sent</p>
            <p className="text-xs text-emerald-800">
              Check your inbox at <strong>{email}</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8A8478] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] pl-10 pr-4 py-3 text-sm"
              />
            </div>

            {error && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-extrabold py-3.5 text-sm shadow-ezo-glow"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Reset Link"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
