import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "The Hidden Ones — Pro Career Simulator",
  description:
    "Track your 3v3 The Hidden Ones ranked matches inside a Liquipedia-seeded EVO Double Elimination career.",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full bg-[#090b10] antialiased`}
    >
      <body className="min-h-full bg-[#090b10] text-slate-100 flex flex-col">{children}</body>
    </html>
  );
}
