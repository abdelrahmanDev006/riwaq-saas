"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import api from "@/lib/api";

const storageBaseUrl = process.env.NEXT_PUBLIC_STORAGE_BASE_URL || "http://localhost:4000/uploads";

const resolveAvatar = (url: string | null | undefined) => {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  return `${storageBaseUrl}/${url}`;
};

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
  const [avatarKey, setAvatarKey] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [hasPassword, setHasPassword] = useState<boolean | undefined>(undefined);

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
        setAvatarUrl(res.data.user.avatarUrl || null);
        setHasPassword(res.data.user.hasPassword);
      }
    } catch (err) {
      console.error("Failed to fetch settings", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("صورة الملف الشخصي يجب أن تكون JPG أو PNG أو WEBP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");
      return;
    }

    setUploadingAvatar(true);
    setError("");
    try {
      const urlRes = await api.post("/uploads/presigned-avatar-url", {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });
      const { uploadUrl, key } = urlRes.data;

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!putRes.ok) {
        throw new Error(`الرفع فشل (${putRes.status})`);
      }

      setAvatarKey(key);
      setAvatarPreview(URL.createObjectURL(file));
    } catch (err: any) {
      setError(err.response?.data?.error || "فشل رفع صورة الملف الشخصي.");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarKey(null);
    setAvatarPreview(null);
    setAvatarUrl(null);
    if (avatarInputRef.current) avatarInputRef.current.value = "";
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
        ...(avatarKey !== null || avatarUrl === null ? { avatarUrl: avatarKey || "" } : {}),
        ...(newPassword && { currentPassword, newPassword }),
      });

      setSuccess(res.data.message || "تم حفظ التغييرات بنجاح!");
      setCurrentPassword("");
      setNewPassword("");
      if (avatarKey !== null || avatarUrl === null) setAvatarUrl(avatarKey);

      // Update localStorage name if changed
      localStorage.setItem("riwaq_name", firstName.trim());
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ أثناء حفظ الإعدادات.");
    } finally {
      setSaving(false);
    }
  };

  const displayAvatar = avatarPreview || (avatarKey ? `${storageBaseUrl}/${avatarKey}` : resolveAvatar(avatarUrl));
  const displayName = `${firstName || ""} ${lastName || ""}`.trim() || "المعلم";

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-foreground">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-[11px] font-bold text-muted mb-2">
            <Link href="/dashboard" className="hover:text-foreground transition-colors">لوحة التحكم</Link>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
            <span className="text-foreground">الإعدادات</span>
          </nav>
          <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">إعدادات الأكاديمية والملف الشخصي</h1>
          <p className="text-sm text-muted font-medium mt-1.5">بيانات أكاديميتك، وسائل تحويل الأموال، ومعلومات حسابك الشخصي.</p>
        </div>
      </div>

      {/* Messages */}
      {error && (
        <div className="flex items-center gap-2.5 bg-danger-50 dark:bg-danger-500/10 border border-danger-500/20 text-danger-600 dark:text-danger-400 rounded-xl px-4 py-3 text-xs font-bold">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
          {error}
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2.5 bg-success-50 dark:bg-success-500/10 border border-success-500/20 text-success-600 dark:text-success-400 rounded-xl px-4 py-3 text-xs font-bold">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" /></svg>
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Academy Info & Payment Gateways */}
        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-primary-500/60"></span>
          <div className="p-6 md:p-7 space-y-6">
            <div className="flex items-center gap-3 border-b border-border-ui pb-4">
              <span className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
              </span>
              <div>
                <h2 className="text-base font-black text-foreground">بيانات الأكاديمية ووسائل الدفع</h2>
                <p className="text-[11px] font-bold text-muted mt-0.5">البيانات التي تظهر للطلاب عند التسجيل والاشتراك</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">اسم الأكاديمية *</label>
                <input
                  type="text"
                  required
                  value={academyName}
                  onChange={(e) => setAcademyName(e.target.value)}
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">رابط الأكاديمية (Subdomain)</label>
                <input
                  type="text"
                  disabled
                  value={`${subdomain}.${process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost"}`}
                  className="w-full bg-surface-hover/50 border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-bold text-muted cursor-not-allowed"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">رقم فودافون كاش / محفظة إلكترونية</label>
                <input
                  type="text"
                  value={vodafoneCashNumber}
                  onChange={(e) => setVodafoneCashNumber(e.target.value)}
                  placeholder="01012345678"
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">عنوان حساب إنستا باي (InstaPay ID)</label>
                <input
                  type="text"
                  value={instaPayId}
                  onChange={(e) => setInstaPayId(e.target.value)}
                  placeholder="username@instapay"
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black text-muted ms-1">تعليمات التحويل للطلاب (تظهر في شاشة الاشتراك)</label>
              <textarea
                rows={3}
                value={paymentInstructions}
                onChange={(e) => setPaymentInstructions(e.target.value)}
                placeholder="مثال: يرجى كتابة اسمك الثلاثي في سكرين شوت التحويل وتأكيد المبلغ قبل الإرفاق..."
                className="w-full bg-surface border border-border-ui rounded-xl p-4 text-xs font-medium text-foreground focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Personal Info & Avatar */}
        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-secondary-500/60"></span>
          <div className="p-6 md:p-7 space-y-6">
            <div className="flex items-center gap-3 border-b border-border-ui pb-4">
              <span className="w-10 h-10 rounded-xl bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
              </span>
              <div>
                <h2 className="text-base font-black text-foreground">الملف الشخصي للمعلم</h2>
                <p className="text-[11px] font-bold text-muted mt-0.5">صورتك وبيانات التواصل الظاهرة في النظام</p>
              </div>
            </div>

            {/* Avatar upload */}
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative shrink-0">
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={displayName}
                    className="w-24 h-24 rounded-full object-cover border-4 border-border-ui shadow-sm"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-primary-100 dark:bg-primary-500/15 border-4 border-border-ui flex items-center justify-center">
                    <span className="text-3xl font-black text-primary-700 dark:text-primary-400">{displayName.charAt(0)}</span>
                  </div>
                )}
                {uploadingAvatar && (
                  <div className="absolute -bottom-1 -left-1 w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center shadow-md">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path></svg>
                  </div>
                )}
              </div>
              <div className="space-y-2 min-w-0">
                <p className="text-sm font-black text-foreground">{displayName}</p>
                <p className="text-[11px] font-bold text-muted">JPG أو PNG أو WEBP — بحد أقصى 5 ميجابايت</p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-black transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M16 8l-4-4-4 4m4-4v12" /></svg>
                    {uploadingAvatar ? "جاري الرفع..." : "رفع صورة جديدة"}
                  </button>
                  {(avatarKey || avatarUrl) && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={uploadingAvatar}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-surface-hover text-muted hover:text-danger-600 dark:hover:text-danger-400 rounded-xl text-xs font-black border border-border-ui transition-all disabled:opacity-50"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      إزالة الصورة
                    </button>
                  )}
                </div>
                {(avatarKey || avatarPreview) && !avatarUrl && (
                  <p className="text-[10px] font-bold text-success-600 dark:text-success-400">
                    الصورة جاهزة — اضغط "حفظ التغييرات" بالأسفل لحفظها نهائياً.
                  </p>
                )}
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarSelect}
                  className="hidden"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">الاسم الأول *</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">الاسم الأخير *</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-black text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">البريد الإلكتروني (حسابك)</label>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="w-full bg-surface-hover/50 border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-bold text-muted cursor-not-allowed"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">رقم الهاتف / الواتساب</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                  dir="ltr"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Password Change */}
        {hasPassword !== false ? (
          <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <span className="absolute top-0 inset-x-0 h-0.5 bg-warning-500/60"></span>
            <div className="p-6 md:p-7 space-y-6">
              <div className="flex items-center gap-3 border-b border-border-ui pb-4">
                <span className="w-10 h-10 rounded-xl bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
                </span>
                <div>
                  <h2 className="text-base font-black text-foreground">تغيير كلمة المرور</h2>
                  <p className="text-[11px] font-bold text-muted mt-0.5">اترك هذه الحقول فارغة إذا كنت لا ترغب في تغيير كلمة المرور</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted ms-1">كلمة المرور الحالية</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted ms-1">كلمة المرور الجديدة</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="أقل شيء 12 حرفاً"
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <span className="absolute top-0 inset-x-0 h-0.5 bg-success-500/60"></span>
            <div className="p-6 flex items-center gap-4">
              <span className="w-10 h-10 rounded-xl bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </span>
              <div>
                <h2 className="text-base font-black text-foreground">حساب جوجل</h2>
                <p className="text-[11px] font-bold text-muted mt-0.5">أنت مسجل عبر جوجل — لا تحتاج كلمة مرور. تسجيل الدخول يتم دائماً بزر جوجل.</p>
              </div>
            </div>
          </div>
        )}

        {/* Save Submit Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || uploadingAvatar}
            className="px-10 py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-black text-sm shadow-md shadow-primary-600/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "جاري الحفظ..." : uploadingAvatar ? "جارٍ رفع الصورة..." : "حفظ التغييرات"}
          </button>
        </div>
      </form>
    </div>
  );
}