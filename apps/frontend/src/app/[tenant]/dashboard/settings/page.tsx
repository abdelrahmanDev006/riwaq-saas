"use client";

import { useState, useEffect, useRef } from "react";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getRootDomain } from "@/lib/tenantUrl";
import { Lock, CreditCard } from "lucide-react";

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

  // Paymob Payment Gateway State
  const [paymobEnabled, setPaymobEnabled] = useState(false);
  const [paymobApiKey, setPaymobApiKey] = useState("");
  const [paymobSecretKey, setPaymobSecretKey] = useState("");
  const [paymobPublicKey, setPaymobPublicKey] = useState("");
  const [paymobCardIntegrationId, setPaymobCardIntegrationId] = useState("");
  const [paymobWalletIntegrationId, setPaymobWalletIntegrationId] = useState("");
  const [paymobHmacSecret, setPaymobHmacSecret] = useState("");

  // Profile Form State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarKey, setAvatarKey] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);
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
      const meRes = await api.get("/auth/me").catch(() => null);
      if (meRes?.data?.user?.role === "INSTRUCTOR") {
        window.location.href = "/dashboard";
        return;
      }

      const res = await api.get("/tenant/settings");
      if (res.data.tenant) {
        setAcademyName(res.data.tenant.name || "");
        setSubdomain(res.data.tenant.subdomain || "");
        setVodafoneCashNumber(res.data.tenant.vodafoneCashNumber || "");
        setInstaPayId(res.data.tenant.instaPayId || "");
        setPaymentInstructions(res.data.tenant.paymentInstructions || "");
        setPaymobEnabled(!!res.data.tenant.paymobEnabled);
        setPaymobApiKey(res.data.tenant.paymobApiKey || "");
        setPaymobSecretKey(res.data.tenant.paymobSecretKey || "");
        setPaymobPublicKey(res.data.tenant.paymobPublicKey || "");
        setPaymobCardIntegrationId(res.data.tenant.paymobCardIntegrationId || "");
        setPaymobWalletIntegrationId(res.data.tenant.paymobWalletIntegrationId || "");
        setPaymobHmacSecret(res.data.tenant.paymobHmacSecret || "");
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

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = URL.createObjectURL(file);
    setAvatarPreview(previewUrlRef.current);
    setUploadingAvatar(true);
    setError("");

    try {
      const presignRes = await api.post("/uploads/presigned-avatar-url", {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });
      const { uploadUrl, key } = presignRes.data;

      const xhr = new XMLHttpRequest();
      await new Promise<void>((resolve, reject) => {
        xhr.open("PUT", uploadUrl, true);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`Failed to upload avatar: ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error("Network error during avatar upload"));
        xhr.send(file);
      });

      setAvatarKey(key);
      setAvatarUrl(key);

      // Persist directly so avatar updates immediately everywhere
      await api.put("/auth/me", { avatarUrl: key });

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("riwaq_profile_updated"));
      }

      setSuccess("تم تحديث صورة الملف الشخصي بنجاح!");
    } catch (err: any) {
      console.error("Avatar upload failed:", err);
      setError(err?.response?.data?.error || "فشل رفع الصورة. يرجى المحاولة مرة أخرى.");
      setAvatarPreview(null);
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarKey(null);
    setAvatarPreview(null);
    setAvatarUrl(null);
    if (avatarInputRef.current) avatarInputRef.current.value = "";

    try {
      await api.put("/auth/me", { avatarUrl: null });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("riwaq_profile_updated"));
      }
      setSuccess("تم حذف صورة الملف الشخصي بنجاح.");
    } catch {
      // Ignored
    }
  };

  const handleSave = async (e: React.FormEvent) => {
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
        paymobEnabled,
        paymobApiKey,
        paymobSecretKey,
        paymobPublicKey,
        paymobCardIntegrationId,
        paymobWalletIntegrationId,
        paymobHmacSecret,
        firstName,
        lastName,
        phone,
        avatarUrl: avatarKey !== null ? (avatarKey || "") : (avatarUrl || ""),
        ...(newPassword && { currentPassword, newPassword }),
      });

      setSuccess(res.data.message || "تم حفظ التغييرات بنجاح!");
      setCurrentPassword("");
      setNewPassword("");
      if (avatarKey !== null || avatarUrl === null) setAvatarUrl(avatarKey);

      if (typeof window !== "undefined") {
        localStorage.setItem("riwaq_name", firstName.trim());
        window.dispatchEvent(new Event("riwaq_profile_updated"));
      }
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ أثناء حفظ التغييرات.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  const effectiveAvatarUrl = avatarPreview || (avatarUrl ? resolveStorageUrl(avatarUrl) : null);

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-foreground">إعدادات الأكاديمية والحساب</h1>
        <p className="text-xs font-bold text-muted mt-1">
          إدارة بيانات الأكاديمية، بوابات الدفع الإلكتروني، والملف الشخصي
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 text-xs font-bold text-danger-600 dark:text-danger-400">
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-xs font-bold text-emerald-600 dark:text-emerald-400">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-8">
        {/* Section 1: Academy & Offline Payments */}
        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden shadow-sm">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-primary-500"></span>
          <div className="p-6 md:p-7 space-y-6">
            <div className="flex items-center gap-3 border-b border-border-ui pb-4">
              <span className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
              </span>
              <div>
                <h2 className="text-base font-black text-foreground">بيانات الأكاديمية وطرق التحويل اليدوي</h2>
                <p className="text-[11px] font-bold text-muted mt-0.5">الاسم العام للأكاديمية والتحويل عبر فودافون كاش أو إنستا باي</p>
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
                  placeholder="مثال: أكاديمية النخبة"
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">رابط الأكاديمية (Subdomain)</label>
                <div
                  className="flex items-center justify-between bg-surface-hover/60 border border-border-ui rounded-xl px-4 py-3 cursor-not-allowed select-all"
                  dir="ltr"
                >
                  <div className="flex items-center gap-0.5 font-mono text-sm font-black min-w-0 truncate">
                    <span className="text-foreground">{subdomain || "academy"}</span>
                    <span className="text-muted text-xs font-bold shrink-0">.{getRootDomain()}</span>
                  </div>
                  <span className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-surface border border-border-ui text-muted shrink-0 shadow-sm" dir="rtl">
                    نطاق الأكاديمية
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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

        {/* Section 2: Paymob Payment Gateway Integration */}
        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden shadow-sm">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-emerald-500 via-primary-500 to-indigo-500"></span>
          <div className="p-6 md:p-7 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-ui pb-4">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base font-black text-foreground flex items-center gap-2">
                    <span>بوابة الدفع الإلكتروني المباشر (Paymob)</span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                      فيزا / ماستركارد ومحافظ إلكترونية
                    </span>
                  </h2>
                  <p className="text-[11px] font-bold text-muted mt-0.5">
                    استقبال مدفوعات الطلاب وتفعيل اشتراكاتهم تلقائياً على حسابك في Paymob
                  </p>
                </div>
              </div>

              {/* Paymob Locked / Coming Soon Badge */}
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-black select-none">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>ستتوفر قريباً</span>
              </div>
            </div>

            {/* Paymob Coming Soon Notice */}
            <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs font-bold text-muted leading-relaxed flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-black text-foreground">بوابة الدفع الإلكتروني (Paymob) قيد التجهيز 🔒</p>
                <p>
                  يتم حالياً تجهيز الربط والاعتماد الرسمي لبوابة Paymob وستتوفر قريباً لجميع الأكاديميات والمعلمين لإتاحة الدفع بالفيزا والمحافظ الإلكترونية. حالياً يعتمد النظام على التحويل اليدوي وأكواد الخصم لتفعيل الاشتراكات.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Personal Info & Avatar */}
        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-secondary-500/60"></span>
          <div className="p-6 md:p-7 space-y-6">
            <div className="flex items-center gap-3 border-b border-border-ui pb-4">
              <span className="w-10 h-10 rounded-xl bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
              </span>
              <div>
                <h2 className="text-base font-black text-foreground">بياناتك الشخصية</h2>
                <p className="text-[11px] font-bold text-muted mt-0.5">صورتك واسمك كما يظهران للطلاب في صفحة الكورسات والشهادات</p>
              </div>
            </div>

            {/* Avatar Upload */}
            <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-xl bg-surface-hover/40 border border-border-ui">
              <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-primary-500/10 border-2 border-border-ui flex items-center justify-center shrink-0 shadow-inner">
                {effectiveAvatarUrl ? (
                  <img src={effectiveAvatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-2xl font-black text-primary-600 dark:text-primary-400">
                    {firstName?.[0] || "U"}
                  </span>
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  </div>
                )}
              </div>

              <div className="space-y-2 text-center sm:text-right">
                <div className="flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handleAvatarSelect}
                    disabled={uploadingAvatar}
                  />
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-xl text-xs font-black transition-all disabled:opacity-50"
                  >
                    {uploadingAvatar ? "جارٍ الرفع..." : "تغيير الصورة"}
                  </button>
                  {effectiveAvatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={uploadingAvatar}
                      className="px-4 py-2 bg-danger-50 hover:bg-danger-100 dark:bg-danger-500/10 dark:hover:bg-danger-500/20 text-danger-600 dark:text-danger-400 rounded-xl text-xs font-bold transition-all"
                    >
                      حذف الصورة
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-muted font-bold">
                  JPG أو PNG أو WEBP بحد أقصى 5 ميجابايت. يُفضل مقاس مربع 500×500 بكسل.
                </p>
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
                  placeholder="محمد"
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">اسم العائلة / اللقب *</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="أحمد"
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">البريد الإلكتروني (غير قابل للتغيير)</label>
                <input
                  type="email"
                  disabled
                  value={email}
                  className="w-full bg-surface-hover/50 border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-muted cursor-not-allowed opacity-80"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-muted ms-1">رقم الهاتف الشخصي</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01012345678"
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-bold text-foreground focus:outline-none focus:border-primary-500"
                  dir="ltr"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Password Change */}
        {hasPassword !== false ? (
          <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <span className="absolute top-0 inset-x-0 h-0.5 bg-border-ui"></span>
            <div className="p-6 md:p-7 space-y-6">
              <div className="flex items-center gap-3 border-b border-border-ui pb-4">
                <span className="w-10 h-10 rounded-xl bg-surface-hover text-muted flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base font-black text-foreground">تغيير كلمة المرور</h2>
                  <p className="text-[11px] font-bold text-muted mt-0.5">اترك هذه الحقول فارغة إذا كنت لا ترغب في تغييرها</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted ms-1">كلمة المرور الحالية</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-black text-muted ms-1">كلمة المرور الجديدة (12 حرفاً على الأقل)</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500"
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
