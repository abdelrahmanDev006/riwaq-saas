export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex h-screen bg-slate-950 overflow-hidden relative text-slate-100">
      {/* Super Admin Sidebar */}
      <aside className="w-72 bg-slate-900/60 backdrop-blur-3xl border-e border-white/10 shadow-[8px_0_30px_rgb(0,0,0,0.5)] flex flex-col z-20 transition-all">
        <div className="p-8 border-b border-white/5">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-xl shadow-emerald-500/20 flex items-center justify-center">
               <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
             </div>
             <div>
               <h2 className="text-2xl font-black text-white tracking-tight leading-tight">الرئيسية</h2>
               <p className="text-xs text-emerald-400 font-bold mt-1">مدير النظام العام (SaaS)</p>
             </div>
          </div>
        </div>
        <nav className="flex-1 p-6 flex flex-col gap-3">
          <a href="#" className="flex items-center gap-4 px-5 py-4 rounded-2xl bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20 shadow-sm">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
             <span>لوحة القيادة</span>
          </a>
          <a href="#" className="flex items-center gap-4 px-5 py-4 rounded-2xl text-slate-500 hover:bg-white/5 hover:text-emerald-400 font-bold transition-all">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
             <span>إدارة الأكاديميات</span>
          </a>
          <a href="#" className="flex items-center gap-4 px-5 py-4 rounded-2xl text-slate-500 hover:bg-white/5 hover:text-emerald-400 font-bold transition-all">
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
             <span>المالية والاشتراكات</span>
          </a>
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto">
        <div className="absolute top-0 start-0 w-full h-96 bg-emerald-900/20 rounded-b-full blur-[150px] pointer-events-none"></div>
        <div className="relative z-10 p-12 max-w-7xl mx-auto">
           {children}
        </div>
      </main>
    </div>
  )
}
