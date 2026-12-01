import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./velora.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

const siteTitle = "Velora Park — Intelligent Ultrasonic Parking for Modern Apartments";
const siteDescription =
  "Sistem manajemen parkir pintar apartemen & gedung komersial berbasis sensor ultrasonik (cm), Smart Slot Bollard Lock, dan simulasi proyeksi B2B.";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://velorapark.vercel.app"
  ),
  title: siteTitle,
  description: siteDescription,
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    type: "website",
    locale: "id_ID",
    siteName: "Velora Park",
    images: [
      {
        url: "/assets/bg-white-exterior.jpg",
        width: 1200,
        height: 630,
        alt: "Velora Park — Smart Ultrasonic Apartment Parking System",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/assets/bg-white-exterior.jpg"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f3f5f8] text-[#0f172a]">
        {children}
      </body>
    </html>
  );
}
