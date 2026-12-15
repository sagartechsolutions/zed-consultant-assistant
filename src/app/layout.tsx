import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "STS ZED Assistance",
  description: "STS ZED Assistance: ZED handholding documents and portal reports for MSMEs, fast and unique for every company.",
  appleWebApp: { capable: true, title: "STS ZED", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#2549e8", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-dvh">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
