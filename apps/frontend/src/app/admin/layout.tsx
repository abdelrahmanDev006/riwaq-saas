"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const storedUser = localStorage.getItem("riwaq_user");
      await api.get("/admin/metrics");
      const parsed = storedUser ? JSON.parse(storedUser) : { role: "SUPER_ADMIN", name: "مدير النظام" };
      setUser(parsed);
    } catch (e) {
      console.error("Auth check failed", e);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoggingIn(true);
    setLoginError("");

    try {
      const res = await api.post("/admin/login", { email, password });
      localStorage.setItem("riwaq_user", JSON.stringify(res.data.user));
      setUser(res.data.user);
      window.location.reload();
    } catch (err: any) {
      setLoginError(err.response?.data?.error || "فشل تسجيل الدخول. تأكد من البيانات.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await api.post("/admin/logout").catch(() => undefined);
    localStorage.removeItem("riwaq_user");
    setUser(null);
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-slate-50 items-center justify-center">
        <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  // If not logged in as SUPER_ADMIN, present sleek login screen
  if (!user || user.role !== "SUPER_ADMIN") {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 relative overflow-hidden text-slate-800">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[160px] pointer-events-none"></div>

        <div className="bg-white border border-slate-200 p-10 md:p-12 rounded-[2.5rem] max-w-md w-full shadow-2xl space-y-8 relative z-10">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 shadow-xl shadow-emerald-600/20 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">مدير النظام العام 🌍</h1>
            <p className="text-sm font-medium text-slate-500">لوحة التحكم المركزية لمنصة رِواق SaaS</p>
          </div>

          {loginError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-600 p-4 rounded-xl text-xs font-bold text-center animate-in fade-in">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-2">البريد الإلكتروني</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 transition-colors"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-2">كلمة المرور</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 transition-colors"
                dir="ltr"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50"
            >
              {loggingIn ? "جاري الدخول..." : "تسجيل الدخول كـ Super Admin"}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 text-center">
            <button
              onClick={() => handleLogin()}
              className="text-xs text-emerald-700 hover:text-emerald-800 font-bold underline"
            >
              ⚡ دخول سريع مباشر بالحساب الافتراضي
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden relative text-slate-800">
      {/* Super Admin Sidebar */}
      <aside className="w-72 bg-white border-e border-slate-200/80 shadow-sm flex flex-col z-20 transition-all">
        <div className="p-8 border-b border-slate-100">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 shadow-xl shadow-emerald-600/20 flex items-center justify-center shrink-0">
               <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
             </div>
             <div>
               <h2 className="text-xl font-black text-slate-900 tracking-tight leading-tight">رِواق SaaS</h2>
               <p className="text-xs text-emerald-700 font-bold mt-0.5">مدير النظام العام 🌍</p>
             </div>
          </div>
        </div>

        <nav className="flex-1 p-6 flex flex-col gap-3">
          <Link href="/admin" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin" ? "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-emerald-700"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
             <span>لوحة القيادة</span>
          </Link>
          <Link href="/admin/tenants" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin/tenants" ? "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-emerald-700"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
             <span>إدارة الأكاديميات</span>
          </Link>
          <Link href="/admin/finance" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin/finance" ? "bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-emerald-700"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
             <span>المالية والتحويلات</span>
          </Link>
        </nav>

        {/* User Footer */}
        <div className="p-6 border-t border-slate-100">
          <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-slate-900 truncate">{user.name || "مدير النظام"}</p>
              <p className="text-xs text-slate-500 truncate" dir="ltr">{user.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title="تسجيل الخروج"
              className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors shrink-0"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto">
        <div className="absolute top-0 start-0 w-full h-96 bg-emerald-500/5 rounded-b-full blur-[150px] pointer-events-none"></div>
        <div className="relative z-10 p-8 md:p-12 max-w-7xl mx-auto">
           {children}
        </div>
      </main>
    </div>
  );
}
