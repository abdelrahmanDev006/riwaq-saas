import Sidebar from "@/components/Sidebar";
import ProfileCompletionBanner from "@/components/ProfileCompletionBanner";
import SubscriptionLifecycleBanner from "@/components/SubscriptionLifecycleBanner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden relative font-sans">
      {/* Teacher Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto">
        <div className="relative z-10 p-4 md:p-8 pt-20 lg:pt-8 max-w-7xl mx-auto space-y-4">
          <SubscriptionLifecycleBanner />
          <ProfileCompletionBanner href="/dashboard/settings" />
          {children}
        </div>
      </main>
    </div>
  )
}
