import type { Metadata } from "next";
import AstryxProvider from "@/components/AstryxProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "EZO Rooms & EZO AI — Concierge Direct Stays & Hotel OS",
  description:
    "Verify Once, Stay Anywhere. Direct hotel stays, 3/6/12/24hr bookings, After-8 PM Last-Minute Deals, and 24x7 AI Voice Receptionist.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF7F0] text-[#111111] font-sans selection:bg-[#FFC107] selection:text-[#111111]">
        <AstryxProvider>{children}</AstryxProvider>
      </body>
    </html>
  );
}
