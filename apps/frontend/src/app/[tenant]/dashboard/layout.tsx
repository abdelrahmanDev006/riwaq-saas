import type { Metadata } from "next";
import Sidebar from "@/components/Sidebar";
import DashboardGuard from "@/components/DashboardGuard";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      "max-video-preview": -1,
      "max-image-preview": "none",
      "max-snippet": -1,
    },
  },
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden font-sans antialiased">
      {/* Teacher Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 relative overflow-y-auto overflow-x-hidden scroll-smooth">
        <div className="relative p-4 sm:p-6 lg:p-8 pt-20 lg:pt-8 max-w-7xl mx-auto min-h-full">
          <DashboardGuard>
            {children}
          </DashboardGuard>
        </div>
      </main>
    </div>
  );
}
