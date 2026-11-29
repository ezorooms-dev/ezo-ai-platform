"use client";

import { useState } from "react";
import { ShieldCheck, Upload, X, CheckCircle2, Loader2 } from "lucide-react";

export default function OneTimeKycModal() {
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [idType, setIdType] = useState("aadhaar");
  const [idLast4, setIdLast4] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const fd = new FormData();
      fd.append("full_name", fullName.trim());
      fd.append("phone", phone.replace(/\D/g, ""));
      fd.append("id_type", idType);
      fd.append("id_last4", idLast4);
      if (file) fd.append("file", file);

      const res = await fetch("/api/guests/profile", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not verify KYC profile.");
      } else {
        setDone(true);
      }
    } catch {
      setError("Network error saving One-Time KYC.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDone(false);
          setError(null);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E8E0D0] hover:border-[#FFC107] px-3.5 py-2 text-xs font-bold text-[#111111] shadow-crew-card transition"
      >
        <ShieldCheck className="w-4 h-4 text-[#D99B00]" />
        <span className="hidden sm:inline">One-Time KYC</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-4xl sm:rounded-4xl bg-[#FFFFFF] border border-[#E8E0D0] p-6 space-y-5 shadow-crew-float text-[#111111]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF6D6] text-[#9A6B00] px-2.5 py-1 text-[11px] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verify Once, Stay Anywhere
                </span>
                <h3 className="text-xl font-black mt-2 tracking-tight">
                  One-Time Guest KYC Vault
                </h3>
                <p className="text-xs text-[#5E5A52] mt-1">
                  Register your ID once. Never submit Aadhaar or wait at hotel
                  reception again.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-full bg-[#FAF7F0] border border-[#E8E0D0] text-[#5E5A52] hover:text-[#111111]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {done ? (
              <div className="rounded-3xl bg-emerald-50 border border-emerald-200 p-5 text-center space-y-3">
                <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
                <h4 className="text-base font-black text-emerald-950">
                  One-Time KYC Activated
                </h4>
                <p className="text-xs text-emerald-800">
                  Next time you book any EZO hotel with <strong>+91{phone}</strong>,
                  your verified ID attaches automatically.
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-full rounded-2xl bg-[#111111] text-white font-bold py-3 text-xs"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5E5A52] mb-1">
                    Full Name (as on ID)
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ananya Reddy"
                    className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5E5A52] mb-1">
                    10-Digit Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="9876543210"
                    className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-4 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5E5A52] mb-1">
                      ID Type
                    </label>
                    <select
                      value={idType}
                      onChange={(e) => setIdType(e.target.value)}
                      className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                    >
                      <option value="aadhaar">Aadhaar</option>
                      <option value="driving_license">Driving License</option>
                      <option value="passport">Passport</option>
                      <option value="voter_id">Voter ID</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5E5A52] mb-1">
                      Last 4 Digits
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={idLast4}
                      onChange={(e) => setIdLast4(e.target.value.slice(0, 4))}
                      placeholder="4821"
                      className="w-full rounded-2xl bg-[#FAF7F0] border border-[#E8E0D0] px-3.5 py-3 text-sm text-[#111111] focus:outline-none focus:border-[#FFC107]"
                    />
                  </div>
                </div>

                <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#E8E0D0] hover:border-[#FFC107] bg-[#FAF7F0] p-4 cursor-pointer text-center transition">
                  <Upload className="w-5 h-5 text-[#D99B00] mb-1" />
                  <span className="text-xs font-bold text-[#111111]">
                    {file ? file.name : "Upload ID Photo / PDF (Optional for quick setup)"}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>

                {error && (
                  <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] hover:bg-[#F5B400] text-[#111111] font-extrabold py-3.5 text-sm shadow-ezo-glow transition"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  Save My One-Time KYC
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
