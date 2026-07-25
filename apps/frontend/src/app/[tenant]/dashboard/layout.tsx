import Sidebar from "@/components/Sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden relative">
      {/* Teacher Sidebar */}
      <Sidebar />

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto">
        <div className="absolute top-0 start-0 w-full h-96 bg-indigo-50/50 rounded-b-full blur-[120px] pointer-events-none"></div>
        <div className="relative z-10 p-12 max-w-7xl mx-auto">
           {children}
        </div>
      </main>
    </div>
  )
}
