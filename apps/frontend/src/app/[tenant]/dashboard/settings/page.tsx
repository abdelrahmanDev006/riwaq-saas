"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function TeacherSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Academy Form State
  const [academyName, setAcademyName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState("");
  const [instaPayId, setInstaPayId] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");

  // Profile Form State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get("/tenant/settings");
      if (res.data.tenant) {
        setAcademyName(res.data.tenant.name || "");
        setSubdomain(res.data.tenant.subdomain || "");
        setVodafoneCashNumber(res.data.tenant.vodafoneCashNumber || "");
        setInstaPayId(res.data.tenant.instaPayId || "");
        setPaymentInstructions(res.data.tenant.paymentInstructions || "");
      }
      if (res.data.user) {
        setFirstName(res.data.user.firstName || "");
        setLastName(res.data.user.lastName || "");
        setEmail(res.data.user.email || "");
        setPhone(res.data.user.phone || "");
      }
    } catch (err) {
      console.error("Failed to fetch settings", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!academyName.trim() || !firstName.trim() || !lastName.trim()) {
      setError("يرجى ملء جميع الحقول المطلوبة (اسم الأكاديمية، الاسم الأول، والاسم الأخير).");
      return;
    }

    if (newPassword && newPassword.length < 12) {
      setError("كلمة المرور الجديدة يجب ألا تقل عن 12 حرفاً.");
      return;
    }

    setSaving(true);
    try {
      const res = await api.put("/tenant/settings", {
        academyName,
        vodafoneCashNumber,
        instaPayId,
        paymentInstructions,
        firstName,
        lastName,
        phone,
        ...(newPassword && { currentPassword, newPassword }),
      });

      setSuccess(res.data.message || "تم حفظ التغييرات بنجاح! 🎉");
      setCurrentPassword("");
      setNewPassword("");

      // Update localStorage name if changed
      localStorage.setItem("riwaq_name", firstName.trim());
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ أثناء حفظ الإعدادات.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center glass-card rounded-[2.5rem] font-black text-muted animate-pulse max-w-5xl mx-auto my-10">
        جاري تحميل إعدادات الأكاديمية والملف الشخصي...
      </div>
    );
  }

  return (
    <div className="p-6 md:p-10 space-y-8 max-w-5xl mx-auto font-sans">
      {/* Header */}
      <div className="border-b border-border-ui pb-6">
        <h1 className="text-3xl font-black text-foreground tracking-tight">إعدادات الأكاديمية والملف الشخصي ⚙️</h1>
        <p className="text-muted font-bold text-sm mt-1">
          قم بتحديث بيانات أكاديميتك، وسائل تحويل الأموال، ومعلومات حسابك الشخصي.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-danger-500/10 border border-danger-500/20 text-danger-600 rounded-2xl text-xs font-bold">
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 rounded-2xl text-xs font-bold">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Section 1: Academy Info & Payment Gateways */}
        <div className="glass-card p-6 md:p-8 rounded-[2.5rem] border border-border-ui space-y-6 shadow-xl">
          <div className="flex items-center gap-3 border-b border-border-ui/50 pb-4">
            <div className="w-10 h-10 rounded-2xl gradient-primary text-white flex items-center justify-center text-lg font-black shadow-md">
              🏛️
            </div>
            <div>
              <h2 className="text-xl font-black text-foreground">بيانات الأكاديمية ووسائل الدفع</h2>
              <p className="text-xs font-bold text-muted mt-0.5">البيانات التي تظهر للطلاب عند التسجيل والاشتراك</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">اسم الأكاديمية *</label>
              <input
                type="text"
                required
                value={academyName}
                onChange={(e) => setAcademyName(e.target.value)}
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">رابط الأكاديمية (Subdomain)</label>
              <input
                type="text"
                disabled
                value={`${subdomain}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost"}`}
                className="w-full bg-surface-hover/50 border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-mono font-bold text-muted cursor-not-allowed"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">رقم فودافون كاش / محفظة إلكترونية</label>
              <input
                type="text"
                value={vodafoneCashNumber}
                onChange={(e) => setVodafoneCashNumber(e.target.value)}
                placeholder="01012345678"
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">عنوان حساب إنستا باي (InstaPay ID)</label>
              <input
                type="text"
                value={instaPayId}
                onChange={(e) => setInstaPayId(e.target.value)}
                placeholder="username@instapay"
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-black text-muted ms-1">تعليمات التحويل للطلاب (تظهر في شاشة الاشتراك)</label>
            <textarea
              rows={3}
              value={paymentInstructions}
              onChange={(e) => setPaymentInstructions(e.target.value)}
              placeholder="مثال: يرجى كتابة اسمك الثلاثي في سكرين شوت التحويل وتأكيد المبلغ قبل الإرفاق..."
              className="w-full bg-surface-hover border border-border-ui rounded-2xl p-4 text-xs font-medium text-foreground focus:outline-none focus:border-primary-500"
            />
          </div>
        </div>

        {/* Section 2: Personal Instructor Info */}
        <div className="glass-card p-6 md:p-8 rounded-[2.5rem] border border-border-ui space-y-6 shadow-xl">
          <div className="flex items-center gap-3 border-b border-border-ui/50 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-bprimary-500/10 text-bprimary-500 flex items-center justify-center text-lg font-black border border-bprimary-500/20">
              👤
            </div>
            <div>
              <h2 className="text-xl font-black text-foreground">البيانات الشخصية للمعلم</h2>
              <p className="text-xs font-bold text-muted mt-0.5">اسمك ورقم التواصل المسجل في النظام</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">الاسم الأول *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">الاسم الأخير *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">البريد الإلكتروني (حسابك)</label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full bg-surface-hover/50 border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-mono font-bold text-muted cursor-not-allowed"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">رقم الهاتف / الواتساب</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                dir="ltr"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Password Change */}
        <div className="glass-card p-6 md:p-8 rounded-[2.5rem] border border-border-ui space-y-6 shadow-xl">
          <div className="flex items-center gap-3 border-b border-border-ui/50 pb-4">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-lg font-black border border-amber-500/20">
              🔒
            </div>
            <div>
              <h2 className="text-xl font-black text-foreground">تغيير كلمة المرور</h2>
              <p className="text-xs font-bold text-muted mt-0.5">اترك هذه الحقول فارغة إذا كنت لا ترغب في تغيير كلمة المرور</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">كلمة المرور الحالية</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-muted ms-1">كلمة المرور الجديدة</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="أقل شيء 12 حرفاً"
                className="w-full bg-surface-hover border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                dir="ltr"
              />
            </div>
          </div>
        </div>

        {/* Save Submit Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-10 py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-base shadow-xl shadow-primary-500/25 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
          >
            {saving ? "جاري الحفظ..." : "حفظ التغييرات 💾"}
          </button>
        </div>
      </form>
    </div>
  );
}
