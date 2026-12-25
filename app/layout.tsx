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
  title: "Company Search — filesure.in",
  description:
    "Search Indian companies by current name, former name, or CIN across 600 sample records with state and status filters.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased [color-scheme:light]`}
    >
      <body className="flex min-h-full flex-col bg-[#f5f6fc] font-sans text-[#0c1438]">
        {children}
      </body>
    </html>
  );
}
