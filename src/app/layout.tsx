import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EZO Rooms & EZO AI — Instant Direct Hotel Booking & AI Receptionist",
  description:
    "Zero-friction QR desk hotel bookings and B2B AI Voice Receptionist operating system.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0A0A0A] text-white font-sans selection:bg-[#FFC107] selection:text-[#0A0A0A]">
        {children}
      </body>
    </html>
  );
}
