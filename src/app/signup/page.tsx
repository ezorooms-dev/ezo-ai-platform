"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
  CheckCircle2,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import { getPortalPathForRole, UserRole } from "@/lib/auth";

export default function SignupPage() {
  const router = useRouter();
  const [role, setRole] = useState<"user" | "owner">("user");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.replace(/\D/g, ""),
            role,
          },
        },
      });

      if (signUpErr) {
        setError(signUpErr.message);
        setLoading(false);
        return;
      }

      if (data.session) {
        const syncRes = await fetch("/api/auth/sync-profile", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({
            full_name: fullName.trim(),
            phone: phone.replace(/\D/g, ""),
            requested_role: role,
          }),
        });
        const syncData = await syncRes.json().catch(() => ({}));
        const finalRole: UserRole = syncData?.profile?.role || role;
        router.push(getPortalPathForRole(finalRole));
      } else {
        setVerifyNotice(true);
        setLoading(false);
      }
    } catch {
      setError("Unexpected error creating account.");
      setLoading(false);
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
          href="/login"
          className="text-xs font-extrabold text-[#111111] bg-white border border-[#E8E0D0] px-3.5 py-2 rounded-full hover:border-[#111111]"
        >
          Sign In
        </Link>
      </header>

      <main className="max-w-md w-full mx-auto my-8 rounded-4xl bg-white border border-[#E8E0D0] p-6 sm:p-8 space-y-5 shadow-crew-float">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Create Your Account</h1>
          <p className="text-xs text-[#5E5A52] mt-1">
            Choose whether you&apos;re booking stays or managing a hotel.
          </p>
        </div>

        {verifyNotice ? (
          <div className="rounded-3xl bg-emerald-50 border border-emerald-200 p-6 text-center space-y-3">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
            <h2 className="text-base font-black text-emerald-950">
              Confirm Your Email
            </h2>
            <p className="text-xs text-emerald-800">
              We sent a verification link to <strong>{email}</strong>. Click it
              and then sign in to access your portal.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center justify-center w-full rounded-2xl bg-[#111111] text-white font-bold py-3 text-xs"
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
          <>
            {/* Role Selector */}
            <div className="rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] p-1 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setRole("user")}
                className={`rounded-xl py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  role === "user"
                    ? "bg-[#111111] text-white"
                    : "text-[#5E5A52]"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                I&apos;m a Guest
              </button>
              <button
                type="button"
                onClick={() => setRole("owner")}
                className={`rounded-xl py-2.5 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  role === "owner"
                    ? "bg-[#111111] text-white"
                    : "text-[#5E5A52]"
                }`}
              >
                <Building2 className="w-3.5 h-3.5 text-[#FFC107]" />
                Hotel Owner
              </button>
            </div>

            <form onSubmit={handleSignup} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  10-Digit WhatsApp Mobile (Syncs One-Time KYC)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#8A8478] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="9876543210"
                    className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] pl-10 pr-4 py-3 text-sm"
                  />
                </div>
              </div>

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
                    className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] pl-10 pr-4 py-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E5A52] mb-1">
                  Password (min 6 chars)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8A8478] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] pl-10 pr-4 py-3 text-sm"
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
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Create {role === "owner" ? "Hotel Owner" : "Guest"} Account
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </main>

      <footer className="text-center text-xs text-[#8A8478] pb-4">
        Already have an account?{" "}
        <Link href="/login" className="font-extrabold text-[#111111] underline">
          Sign in here
        </Link>
      </footer>
    </div>
  );
}
