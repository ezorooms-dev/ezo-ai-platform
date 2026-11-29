"use client";

import { useState } from "react";
import { Upload, CheckCircle2, ShieldCheck, Loader2, FileText } from "lucide-react";

export default function KycUploadWidget({
  bookingCode,
  existingIdType,
  existingIdMasked,
  existingDocumentUrl,
}: {
  bookingCode: string;
  existingIdType?: string | null;
  existingIdMasked?: string | null;
  existingDocumentUrl?: string | null;
}) {
  const [idType, setIdType] = useState<string>(existingIdType || "aadhaar");
  const [idLast4, setIdLast4] = useState<string>(
    existingIdMasked ? existingIdMasked.slice(-4) : ""
  );
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(
    existingDocumentUrl || null
  );
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select your Aadhaar or Government ID photo/PDF.");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("booking_code", bookingCode);
      formData.append("id_type", idType);
      formData.append("id_last4", idLast4);
      formData.append("file", file);

      const res = await fetch("/api/bookings/kyc", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed. Please try again.");
      } else {
        setUploadedUrl(data.id_document_url);
      }
    } catch {
      setError("Network error uploading ID. Please retry.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-3xl bg-[#141414] border border-[#262626] p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#FFC107]" />
            Express KYC ID Upload
          </h3>
          <p className="text-xs text-[#A3A3A3] mt-0.5">
            Upload your Aadhaar or valid ID once to skip paper registers at the
            desk.
          </p>
        </div>
        {uploadedUrl && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-400 px-3 py-1 text-xs font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Uploaded
          </span>
        )}
      </div>

      {uploadedUrl ? (
        <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="text-xs">
              <p className="font-bold text-white uppercase">{idType}</p>
              <p className="text-emerald-300">
                ID verified & synced to hotel front desk
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUploadedUrl(null)}
            className="text-xs font-bold text-[#FFC107] hover:underline"
          >
            Replace
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                ID Type
              </label>
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-3.5 py-3 text-sm text-white focus:outline-none focus:border-[#FFC107]"
              >
                <option value="aadhaar">Aadhaar Card</option>
                <option value="driving_license">Driving License</option>
                <option value="passport">Passport</option>
                <option value="voter_id">Voter ID</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A3A3A3] mb-1.5">
                Last 4 Digits
              </label>
              <input
                type="text"
                maxLength={4}
                value={idLast4}
                onChange={(e) =>
                  setIdLast4(e.target.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4))
                }
                placeholder="1234"
                className="w-full rounded-2xl bg-[#0A0A0A] border border-[#262626] px-3.5 py-3 text-sm text-white placeholder:text-[#737373] focus:outline-none focus:border-[#FFC107]"
              />
            </div>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#262626] hover:border-[#FFC107] bg-[#0A0A0A] p-6 cursor-pointer transition text-center">
            <Upload className="w-6 h-6 text-[#FFC107] mb-2" />
            <span className="text-sm font-bold text-white">
              {file ? file.name : "Tap to take photo or upload ID"}
            </span>
            <span className="text-xs text-[#737373] mt-1">
              JPG, PNG, or PDF (stored securely in guest-ids)
            </span>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          {error && (
            <div className="rounded-2xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-400 font-semibold">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={uploading || !file}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FFC107] text-[#0A0A0A] font-extrabold py-3.5 px-5 text-sm hover:bg-[#FFB300] disabled:opacity-50 transition"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Uploading ID...
              </>
            ) : (
              "Submit KYC to Front Desk"
            )}
          </button>
        </form>
      )}
    </div>
  );
}
