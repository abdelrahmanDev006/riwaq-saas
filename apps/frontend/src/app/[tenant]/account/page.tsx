"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User, Lock, ShieldCheck, BookOpen, Copy, Check } from "lucide-react";
import api from "@/lib/api";
import TenantHeader from "../../../components/TenantHeader";

type MeUser = {
  id: string;
  studentCode?: string | null;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  isSuspended: boolean;
  tenantId: string | null;
  hasPassword?: boolean;
};

const ROLE_LABELS: Record<string, string> = {
  STUDENT: "طالب",
  INSTRUCTOR: "معلم",
  TENANT_ADMIN: "مدير أكاديمية",
  SUPER_ADMIN: "مدير المنصة",
};

export default function AccountPage() {
  const [me, setMe] = useState<MeUser | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [tenantName, setTenantName] = useState("");
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changing, setChanging] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  useEffect(() => {
    api
      .get("/auth/me")
      .then((res) => {
        const user = res.data?.user as MeUser;
        if (!user) {
          window.location.href = "/login";
          return;
        }
        // Instructors have their accounts managed by academy admin.
        if (user.role === "INSTRUCTOR") {
          window.location.href = "/dashboard";
          return;
        }
        // Teachers/admins manage their profile from the merged dashboard
        // settings page; /account now exists for students only.
        if (user.role !== "STUDENT") {
          window.location.href = "/dashboard/settings";
          return;
        }
        setMe(user);
        setFirstName(user.firstName);
        setLastName(user.lastName);
        setPhone(user.phone || "");
        if (user.tenantId) {
          const hostname = window.location.hostname.split(".")[0];
          return api
            .get(`/public/tenants/${hostname}`)
            .then((r) => setTenantName(r.data?.tenant?.name || ""))
            .catch(() => setTenantName(""));
        }
      })
      .catch(() => {
        setAuthError("تعذر تحميل بيانات الحساب. يرجى تسجيل الدخول.");
        setTimeout(() => {
          window.location.href = "/login";
        }, 1500);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError("");
    setSaveSuccess(false);

    if (!firstName.trim() || !lastName.trim()) {
      setSaveError("الاسم الأول واسم العائلة مطلوبان.");
      return;
    }

    setSaving(true);
    try {
      const res = await api.put("/auth/me", {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || null,
      });
      setMe(res.data?.user || me);
      localStorage.setItem("riwaq_name", res.data?.user?.firstName || "");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("riwaq_profile_updated"));
      }
      setSaveSuccess(true);
    } catch (err: any) {
      setSaveError(err.response?.data?.error || "حدث خطأ أثناء حفظ البيانات.");
    } finally {
      setSaving(false);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess(false);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("جميع الحقول مطلوبة.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("كلمتا المرور الجديدتان غير متطابقتين.");
      return;
    }
    if (newPassword.length < 12) {
      setPasswordError("كلمة المرور الجديدة يجب ألا تقل عن 12 حرفاً.");
      return;
    }

    setChanging(true);
    try {
      await api.post("/auth/me/password", {
        currentPassword,
        newPassword,
      });
      setPasswordSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setPasswordError(err.response?.data?.error || "حدث خطأ أثناء تغيير كلمة المرور.");
    } finally {
      setChanging(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <TenantHeader tenantName="الحساب" />
        <div className="max-w-3xl mx-auto px-6 pt-20 text-center text-muted font-bold">
          جارٍ تحميل بيانات الحساب...
        </div>
      </main>
    );
  }

  if (!me) {
    return (
      <main className="min-h-screen bg-background text-foreground">
        <TenantHeader tenantName="الحساب" />
        <div className="max-w-3xl mx-auto px-6 pt-20 text-center">
          <p className="font-black text-danger-600">{authError}</p>
        </div>
      </main>
    );
  }

  const inputClass =
    "w-full bg-surface-hover border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500 focus:bg-surface transition-all";

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-24 overflow-x-hidden">
      <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_70%)] pointer-events-none z-0"></div>
      <div className="relative z-20">
        <TenantHeader tenantName={tenantName || "الحساب"} />
      </div>

      <div className="w-full max-w-4xl mx-auto px-6 pt-12 pb-16 relative z-10 space-y-8">
        {/* Header */}
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl gradient-primary text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-primary-500/30">
            {(me.firstName.charAt(0) + me.lastName.charAt(0)).trim() || "م"}
          </div>
          <div>
            <h1 className="text-3xl font-black text-foreground">
              {me.firstName} {me.lastName}
            </h1>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="px-3 py-1 rounded-lg bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-black">
                {ROLE_LABELS[me.role] || me.role}
              </span>
              <span className="text-sm text-muted font-bold">{me.email}</span>
            </div>
          </div>
        </div>

        {/* Student Code Box */}
        {me.studentCode && (
          <div className="glass-panel rounded-2xl p-6 bg-gradient-to-r from-primary-500/10 via-surface to-surface border border-primary-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-md shadow-primary-500/30 shrink-0 font-black text-xl">
                #
              </div>
              <div>
                <h2 className="text-xs font-black text-muted uppercase tracking-wider">كود الطالب الخاص بك (Student ID Code)</h2>
                <p className="text-2xl font-black text-primary-600 dark:text-primary-400 dir-ltr text-right tracking-widest mt-0.5 font-mono">
                  {me.studentCode}
                </p>
                <p className="text-[11px] font-bold text-muted mt-0.5">استخدم هذا الكود عند الاشتراك في الكورسات أو التواصل مع المعلم</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (me.studentCode) {
                  navigator.clipboard.writeText(me.studentCode);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 2000);
                }
              }}
              className="px-4 py-2.5 rounded-xl border border-primary-500/40 bg-surface hover:bg-primary-50 dark:hover:bg-primary-500/10 text-primary-600 dark:text-primary-400 font-bold text-xs flex items-center gap-2 transition-all shrink-0 self-stretch sm:self-auto justify-center"
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4 text-success-500" />
                  <span className="text-success-500 font-black">تم نسخ الكود!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>نسخ كود الطالب</span>
                </>
              )}
            </button>
          </div>
        )}

        {me.role === "STUDENT" && (
          <Link
            href="/my-courses"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border-ui bg-surface text-foreground font-black text-sm shadow-sm hover:border-primary-400 hover:text-primary-500 transition-all"
          >
            <BookOpen className="w-4 h-4" />
            دوراتي
          </Link>
        )}

        {/* Personal Info */}
        <form onSubmit={handleSave} className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl gradient-primary text-white flex items-center justify-center shadow-md shadow-primary-500/30">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">البيانات الشخصية</h2>
              <p className="text-xs text-muted font-bold">حدّث بياناتك الأساسية</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-foreground">الاسم الأول</label>
              <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-black text-foreground">اسم العائلة</label>
              <input value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} maxLength={100} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-foreground">رقم الهاتف (اختياري)</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} maxLength={20} dir="ltr" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-black text-foreground">البريد الإلكتروني</label>
              <input value={me.email} disabled className={`${inputClass} opacity-60 cursor-not-allowed`} dir="ltr" />
            </div>
          </div>

          {saveError && (
            <div className="p-3 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs">
              {saveError}
            </div>
          )}
          {saveSuccess && (
            <div className="p-3 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-xl text-success-600 dark:text-success-400 font-bold text-xs">
              تم حفظ التغييرات بنجاح.
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-md shadow-primary-500/30 transition-all disabled:opacity-50"
          >
            {saving ? "جارٍ الحفظ..." : "حفظ التغييرات"}
          </button>
        </form>

        {/* Change Password */}
        {me.hasPassword !== false ? (
        <form onSubmit={handlePassword} className="glass-panel rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-secondary-500 text-white flex items-center justify-center shadow-md shadow-secondary-500/30">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">تغيير كلمة المرور</h2>
              <p className="text-xs text-muted font-bold">كلمة مرور قوية لا تقل عن 12 حرفاً</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black text-foreground">كلمة المرور الحالية</label>
            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputClass} autoComplete="current-password" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-foreground">كلمة المرور الجديدة</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-black text-foreground">تأكيد كلمة المرور الجديدة</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} autoComplete="new-password" />
            </div>
          </div>

          {passwordError && (
            <div className="p-3 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs">
              {passwordError}
            </div>
          )}
          {passwordSuccess && (
            <div className="p-3 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-xl text-success-600 dark:text-success-400 font-bold text-xs">
              تم تغيير كلمة المرور بنجاح.
            </div>
          )}

          <button
            type="submit"
            disabled={changing}
            className="px-6 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-md shadow-primary-500/30 transition-all disabled:opacity-50"
          >
            {changing ? "جارٍ التغيير..." : "تغيير كلمة المرور"}
          </button>
        </form>
        ) : (
          <div className="glass-panel rounded-2xl p-6 flex items-center gap-4">
            <div className="w-9 h-9 rounded-xl bg-success-500/15 text-success-500 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">حساب جوجل</h2>
              <p className="text-xs text-muted font-bold mt-0.5">أنت مسجل عبر جوجل — لا تحتاج كلمة مرور. تسجيل الدخول يتم دائماً بزر جوجل.</p>
            </div>
          </div>
        )}

        {/* Role shortcuts */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {me.role === "STUDENT" && (
            <Link href="/requests" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border-ui bg-surface text-foreground font-black text-sm hover:border-primary-400 hover:text-primary-500 transition-all">
              <ShieldCheck className="w-4 h-4" />
              طلباتي
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}