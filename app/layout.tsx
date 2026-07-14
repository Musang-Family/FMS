import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "SciFun FMS - Foundation Management System",
  description: "Internal management platform for SciFun Foundation",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The app shell (sidebar/bottom nav) lives in app/(dashboard)/layout.tsx so
  // that standalone pages like /login render without it.
  return (
    <html lang="en">
      <body className={`${inter.variable} ${manrope.variable} ${inter.className} antialiased`}>
        {children}
      </body>
    </html>
  );
}
