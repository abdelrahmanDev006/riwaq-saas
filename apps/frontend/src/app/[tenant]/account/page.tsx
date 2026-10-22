"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {safeProfileReturn} from "@/lib/profileCompletion";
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
  requiresProfileCompletion?: boolean;
};

const ROLE_LABELS: Record<string, string> = {
  STUDENT: "طالب",
  INSTRUCTOR: "معلم",
  TENANT_ADMIN: "مدير أكاديمية",
  SUPER_ADMIN: "مدير المنصة",
};

export default function AccountPage() {
  const router=useRouter();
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
        setFirstName(user.firstName === "مستخدم" ? "" : user.firstName);
        setLastName(user.lastName === "جوجل" ? "" : user.lastName);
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

    if (me?.role === "STUDENT" && !phone.trim()) {setSaveError("رقم الموبايل مطلوب لفتح الكورسات.");return;}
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
      const query=new URLSearchParams(window.location.search);
      if(query.get("complete")==="1") router.replace(safeProfileReturn(query.get("returnTo")));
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
      <div className="relative z-20">
        <TenantHeader tenantName={tenantName || "الحساب"} />
      </div>

      <div className="w-full max-w-4xl mx-auto px-6 pt-12 pb-16 relative z-10 space-y-8">
        {me.role === "STUDENT" && me.requiresProfileCompletion && <div role="status" className="rounded-xl border border-primary-500/30 bg-primary-500/10 p-4 text-sm">أكمل اسمك الأول واسم العائلة ورقم موبايلك لفتح الدروس والاختبارات. بعد الحفظ ستعود للصفحة السابقة.</div>}
        {/* Header */}
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-primary-600 text-white font-bold text-2xl flex items-center justify-center">
            {(me.firstName.charAt(0) + me.lastName.charAt(0)).trim() || "م"}
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              {me.firstName} {me.lastName}
            </h1>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-50 dark:bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-semibold">
                {ROLE_LABELS[me.role] || me.role}
              </span>
              <span className="text-sm text-muted font-medium">{me.email}</span>
            </div>
          </div>
        </div>

        {/* Student Code Box */}
        {me.studentCode && (
          <div className="rounded-xl p-6 bg-surface border border-border-ui flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center shrink-0 font-bold text-xl">
                #
              </div>
              <div>
                <h2 className="text-xs font-bold text-muted uppercase tracking-wider">كود الطالب الخاص بك (Student ID Code)</h2>
                <p className="text-2xl font-bold text-primary-600 dark:text-primary-400 dir-ltr text-right tracking-widest mt-0.5 font-mono">
                  {me.studentCode}
                </p>
                <p className="text-xs text-muted mt-0.5">استخدم هذا الكود عند الاشتراك في الكورسات أو التواصل مع المعلم</p>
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
              className="px-4 py-2 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground font-bold text-xs flex items-center gap-2 transition-colors shrink-0 self-stretch sm:self-auto justify-center min-h-[44px]"
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-600 font-bold">تم نسخ الكود!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-muted" />
                  <span>نسخ كود الطالب</span>
                </>
              )}
            </button>
          </div>
        )}

        {me.role === "STUDENT" && (
          <Link
            href="/my-courses"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-ui bg-surface text-foreground font-bold text-sm hover:border-primary-500 transition-colors min-h-[44px]"
          >
            <BookOpen className="w-4 h-4 text-primary-600" />
            <span>دوراتي</span>
          </Link>
        )}

        {/* Personal Info */}
        <form onSubmit={handleSave} className="rounded-xl border border-border-ui bg-surface p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">البيانات الشخصية</h2>
              <p className="text-xs text-muted">حدّث بياناتك الأساسية</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">الاسم الأول</label>
              <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} maxLength={100} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">اسم العائلة</label>
              <input value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} maxLength={100} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">رقم الهاتف (اختياري)</label>
              <input type="tel" required={me.role === "STUDENT"} autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} maxLength={20} dir="ltr" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">البريد الإلكتروني</label>
              <input value={me.email} disabled className={`${inputClass} opacity-60 cursor-not-allowed`} dir="ltr" />
            </div>
          </div>

          {saveError && (
            <div className="p-3 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs">
              {saveError}
            </div>
          )}
          {saveSuccess && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl text-emerald-700 dark:text-emerald-300 font-bold text-xs">
              تم حفظ التغييرات بنجاح.
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm min-h-[44px] transition-colors disabled:opacity-50"
          >
            {saving ? "جارٍ الحفظ..." : "حفظ التغييرات"}
          </button>
        </form>

        {/* Change Password */}
        {me.hasPassword !== false ? (
        <form onSubmit={handlePassword} className="rounded-xl border border-border-ui bg-surface p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">تغيير كلمة المرور</h2>
              <p className="text-xs text-muted">كلمة مرور قوية لا تقل عن 12 حرفاً</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">كلمة المرور الحالية</label>
            <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={inputClass} autoComplete="current-password" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">كلمة المرور الجديدة</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} autoComplete="new-password" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-foreground">تأكيد كلمة المرور الجديدة</label>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputClass} autoComplete="new-password" />
            </div>
          </div>

          {passwordError && (
            <div className="p-3 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs">
              {passwordError}
            </div>
          )}
          {passwordSuccess && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl text-emerald-700 dark:text-emerald-300 font-bold text-xs">
              تم تغيير كلمة المرور بنجاح.
            </div>
          )}

          <button
            type="submit"
            disabled={changing}
            className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm min-h-[44px] transition-colors disabled:opacity-50"
          >
            {changing ? "جارٍ التغيير..." : "تغيير كلمة المرور"}
          </button>
        </form>
        ) : (
          <div className="rounded-xl border border-border-ui bg-surface p-6 flex items-center gap-4">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">حساب جوجل</h2>
              <p className="text-xs text-muted mt-0.5">أنت مسجل عبر جوجل — لا تحتاج كلمة مرور. تسجيل الدخول يتم دائماً بزر جوجل.</p>
            </div>
          </div>
        )}

        {/* Role shortcuts */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {me.role === "STUDENT" && (
            <Link href="/requests" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border-ui bg-surface text-foreground font-bold text-sm hover:border-primary-500 transition-colors min-h-[44px]">
              <ShieldCheck className="w-4 h-4 text-primary-600" />
              <span>طلباتي</span>
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}