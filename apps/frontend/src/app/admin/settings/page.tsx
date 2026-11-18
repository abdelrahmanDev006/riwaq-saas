"use client";

import { useState, useEffect } from "react";
import { KeyRound, User, CreditCard, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import api from "@/lib/api";
import LoginProtectionCard from "@/components/LoginProtectionCard";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);

  // Profile Form State
  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    email: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");

  // Password Form State
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Payment Settings Form State
  const [formData, setFormData] = useState({
    vodafoneCashNumber: "",
    instaPayId: "",
    paymentInstructions: "",
  });
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      // 1. Load user info from backend or fallback to localStorage
      try {
        const profileRes = await api.get("/admin/profile");
        if (profileRes.data?.user) {
          const u = profileRes.data.user;
          setProfileData({
            firstName: u.firstName || "",
            lastName: u.lastName || "",
            email: u.email || "",
          });
        }
      } catch {
        const storedUser = localStorage.getItem("riwaq_user");
        if (storedUser) {
          try {
            const u = JSON.parse(storedUser);
            setProfileData({
              firstName: u.firstName || u.name?.split(" ")[0] || "Platform",
              lastName: u.lastName || u.name?.split(" ").slice(1).join(" ") || "Admin",
              email: u.email || "admin@riwaq.com",
            });
          } catch (e) {
            void e;
          }
        }
      }

      // 2. Load payment settings
      const res = await api.get("/admin/settings");
      if (res.data?.settings) {
        setFormData({
          vodafoneCashNumber: res.data.settings.vodafoneCashNumber || "",
          instaPayId: res.data.settings.instaPayId || "",
          paymentInstructions: res.data.settings.paymentInstructions || "",
        });
      }
    } catch (err: any) {
      console.error("Failed to fetch initial settings", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileError("");
    setProfileSuccess("");

    try {
      const res = await api.put("/admin/profile", profileData);
      setProfileSuccess(res.data.message || "تم تحديث البيانات بنجاح");
      if (res.data.user) {
        const stored = localStorage.getItem("riwaq_user");
        const current = stored ? JSON.parse(stored) : {};
        localStorage.setItem("riwaq_user", JSON.stringify({ ...current, ...res.data.user }));
      }
      setTimeout(() => setProfileSuccess(""), 4000);
    } catch (err: any) {
      setProfileError(err.response?.data?.error || err.message || "فشل تحديث البيانات");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    setPasswordError("");
    setPasswordSuccess("");

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError("كلمة المرور الجديدة وتأكيدها غير متطابقين");
      setSavingPassword(false);
      return;
    }

    if (passwordData.newPassword.length < 8) {
      setPasswordError("يجب ألا تقل كلمة المرور الجديدة عن 8 أحرف");
      setSavingPassword(false);
      return;
    }

    try {
      const res = await api.put("/admin/password", {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      setPasswordSuccess(res.data.message || "تم تغيير كلمة المرور بنجاح");
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setTimeout(() => setPasswordSuccess(""), 4000);
    } catch (err: any) {
      setPasswordError(
        err.response?.data?.error ||
          err.message ||
          "فشل تغيير كلمة المرور. تأكد من صحة كلمة المرور الحالية."
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);
    setPaymentError("");
    setPaymentSuccess(false);

    try {
      await api.put("/admin/settings", formData);
      setPaymentSuccess(true);
      setTimeout(() => setPaymentSuccess(false), 3000);
    } catch (err: any) {
      setPaymentError(err.response?.data?.error || "حدث خطأ أثناء حفظ الإعدادات");
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-primary-500/20 border-t-primary-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-7 text-foreground pb-16 animate-in fade-in duration-300" dir="rtl">
      {/* Header Banner */}
      <PageHeader
        title="إعدادات الإدارة العليا والأمان"
        description="إدارة بيانات حساب المدير، تغيير كلمة المرور، وحسابات استقبال دفع اشتراكات المنصة."
        />

      {/* 1. Security & Change Password Section */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-border-ui/70 flex items-center gap-3 bg-surface-hover/30">
          <div className="w-10 h-10 rounded-2xl bg-primary-500/10 text-primary-600 flex items-center justify-center">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-foreground">الأمان وتغيير كلمة المرور</h2>
            <p className="text-xs text-muted font-medium mt-0.5">
              قم بتحديث كلمة المرور لحساب الـ Super Admin لضمان أعلى مستوى من الحماية.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="p-6 md:p-8 space-y-5 text-xs">
          {passwordError && (
            <div className="p-4 bg-danger-500/10 text-danger-600 rounded-2xl text-xs font-bold border border-danger-500/25 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordSuccess && (
            <div className="p-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl text-xs font-bold border border-emerald-500/25 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-black text-foreground/80 ms-1">كلمة المرور الحالية</label>
            <input
              type="password"
              value={passwordData.currentPassword}
              onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
              required
              placeholder="••••••••••••"
              className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
              dir="ltr"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block font-black text-foreground/80 ms-1">كلمة المرور الجديدة (8 أحرف كحد أدنى)</label>
              <input
                type="password"
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                required
                placeholder="••••••••••••"
                className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-black text-foreground/80 ms-1">تأكيد كلمة المرور الجديدة</label>
              <input
                type="password"
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                required
                placeholder="••••••••••••"
                className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                dir="ltr"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingPassword}
              className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-2xl text-xs font-black shadow-lg shadow-primary-500/25 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{savingPassword ? "جاري التحديث..." : "حفظ كلمة المرور الجديدة"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* 2. Login protection (email code 2FA) */}
      <LoginProtectionCard />

      {/* 3. Admin Profile Details Section */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-border-ui/70 flex items-center gap-3 bg-surface-hover/30">
          <div className="w-10 h-10 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-foreground">بيانات حساب الإدارة</h2>
            <p className="text-xs text-muted font-medium mt-0.5">
              تعديل الاسم والبريد الإلكتروني الأساسي للمدير العام.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdateProfile} className="p-6 md:p-8 space-y-5 text-xs">
          {profileError && (
            <div className="p-4 bg-danger-500/10 text-danger-600 rounded-2xl text-xs font-bold border border-danger-500/25 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          {profileSuccess && (
            <div className="p-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl text-xs font-bold border border-emerald-500/25 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block font-black text-foreground/80 ms-1">الاسم الأول</label>
              <input
                type="text"
                value={profileData.firstName}
                onChange={(e) => setProfileData({ ...profileData, firstName: e.target.value })}
                required
                className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-black text-foreground/80 ms-1">الاسم الأخير</label>
              <input
                type="text"
                value={profileData.lastName}
                onChange={(e) => setProfileData({ ...profileData, lastName: e.target.value })}
                required
                className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-black text-foreground/80 ms-1">البريد الإلكتروني للإدارة</label>
            <input
              type="email"
              value={profileData.email}
              onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
              required
              className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
              dir="ltr"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-2xl text-xs font-black shadow-lg shadow-primary-500/25 transition-all active:scale-95 disabled:opacity-50"
            >
              {savingProfile ? "جاري الحفظ..." : "حفظ بيانات الحساب"}
            </button>
          </div>
        </form>
      </section>

      {/* 4. Platform Payment Settings */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-border-ui/70 flex items-center gap-3 bg-surface-hover/30">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-foreground">بيانات استقبال دفع اشتراكات المنصة</h2>
            <p className="text-xs text-muted font-medium mt-0.5">
              الحسابات التي يقوم المعلمون بالتحويل إليها لتجديد وترقية باقاتهم.
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdatePayment} className="p-6 md:p-8 space-y-5 text-xs">
          {paymentError && (
            <div className="p-4 bg-danger-500/10 text-danger-600 rounded-2xl text-xs font-bold border border-danger-500/25">
              {paymentError}
            </div>
          )}

          {paymentSuccess && (
            <div className="p-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-2xl text-xs font-bold border border-emerald-500/25">
              تم حفظ إعدادات الدفع بنجاح
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block font-black text-foreground/80 ms-1">رقم المحفظة الإلكترونية للمنصة</label>
              <input
                type="text"
                value={formData.vodafoneCashNumber}
                onChange={(e) => setFormData({ ...formData, vodafoneCashNumber: e.target.value })}
                className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                placeholder="01XXXXXXXXX"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-black text-foreground/80 ms-1">معرف إنستاباي للمنصة (InstaPay ID)</label>
              <input
                type="text"
                value={formData.instaPayId}
                onChange={(e) => setFormData({ ...formData, instaPayId: e.target.value })}
                className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                placeholder="riwaq@instapay"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-black text-foreground/80 ms-1">تعليمات الدفع (تظهر للمعلمين عند الترقية)</label>
            <textarea
              value={formData.paymentInstructions}
              onChange={(e) => setFormData({ ...formData, paymentInstructions: e.target.value })}
              className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all min-h-[100px] resize-none font-medium leading-relaxed"
              placeholder="يرجى تحويل المبلغ المطلوب إلى أحد الحسابات الموضحة وإرفاق صورة الإيصال."
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingPayment}
              className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-2xl text-xs font-black shadow-lg shadow-primary-500/25 transition-all active:scale-95 disabled:opacity-50"
            >
              {savingPayment ? "جاري الحفظ..." : "حفظ بيانات الدفع"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
