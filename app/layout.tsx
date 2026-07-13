import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/dashboard/Sidebar";
import BottomNav from "@/components/dashboard/BottomNav";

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
  return (
    <html lang="en">
      <body className={`${inter.variable} ${manrope.variable} ${inter.className} antialiased`}>
        <div className="shell">
          {/* Desktop Sidebar */}
          <aside className="sidebar hidden md:block">
            <Sidebar />
          </aside>

          {/* Main Content */}
          <main className="main pb-20 md:pb-0">
            {/* We can add a topbar here if needed, but for now let's keep it simple */}
            <div className="content">
              {children}
            </div>
          </main>

          {/* Mobile Bottom Nav */}
          <BottomNav />
        </div>
      </body>
    </html>
  );
}
