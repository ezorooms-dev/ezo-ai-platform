"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Loader2, Lock, Mail, Sparkles } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { getPortalPathForRole, UserRole } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInErr || !data.session) {
        setError(signInErr?.message || "Invalid email or password.");
        setLoading(false);
        return;
      }

      const syncRes = await fetch("/api/auth/sync-profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({}),
      });

      const syncData = await syncRes.json().catch(() => ({}));
      const role: UserRole = syncData?.profile?.role || "user";
      router.push(getPortalPathForRole(role));
    } catch {
      setError("Could not connect to authentication service.");
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setGoogleLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/user`,
        },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        setGoogleLoading(false);
      }
    } catch {
      setError("Google sign-in is not configured in Supabase Auth yet.");
      setGoogleLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#111111] flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-md w-full mx-auto pt-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-2xl bg-[#FFC107] text-[#111111] font-black text-base flex items-center justify-center shadow-ezo-glow">
            EZ
          </span>
          <span className="font-black tracking-tight text-lg">
            EZO <span className="text-[#D99B00]">Rooms</span>
          </span>
        </Link>
        <Link
          href="/signup"
          className="text-xs font-extrabold text-[#111111] bg-white border border-[#E8E0D0] px-3.5 py-2 rounded-full hover:border-[#111111]"
        >
          Create Account
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-8 rounded-4xl bg-white border border-[#E8E0D0] p-6 sm:p-8 space-y-6 shadow-crew-float">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6D6] text-[#8A5F00] px-3 py-1 text-[11px] font-extrabold">
            <Sparkles className="w-3.5 h-3.5 text-[#D99B00]" />
            Guest · Hotel Owner · Admin
          </span>
          <h1 className="text-2xl font-black tracking-tight">Welcome Back</h1>
          <p className="text-xs text-[#5E5A52]">
            Sign in once and we&apos;ll take you straight to your Guest, Owner, or
            Admin portal.
          </p>
        </div>

        <button
          type="button"
          disabled={googleLoading}
          onClick={handleGoogleLogin}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#FAF7F0] hover:bg-[#F2ECE0] border border-[#E8E0D0] py-3.5 px-4 text-sm font-extrabold text-[#111111] transition"
        >
          {googleLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <span className="font-black text-base">G</span>
          )}
          Continue with Google (Free)
        </button>

        <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-[#8A8478]">
          <span className="flex-1 h-px bg-[#E8E0D0]" />
          <span>or sign in with email</span>
          <span className="flex-1 h-px bg-[#E8E0D0]" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8A8478] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] pl-10 pr-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[11px] font-bold uppercase text-[#5E5A52]">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-[11px] font-bold text-[#9A6B00] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A8478] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] pl-10 pr-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-extrabold py-3.5 px-5 text-sm shadow-ezo-glow disabled:opacity-60 transition"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                Sign In
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </main>

      <footer className="text-center text-xs text-[#8A8478] pb-4">
        New to EZO?{" "}
        <Link href="/signup" className="font-extrabold text-[#111111] underline">
          Create a Guest or Hotel Owner account
        </Link>
      </footer>
    </div>
  );
}
