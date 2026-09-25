"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getRootDomain } from "@/lib/tenantUrl";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { 
  Lock, 
  CreditCard, 
  Building2, 
  User, 
  ShieldCheck, 
  Camera, 
  Trash2, 
  Save, 
  ExternalLink, 
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Search,
  Globe
} from "lucide-react";

export default function TeacherSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copiedSubdomain, setCopiedSubdomain] = useState(false);

  // Academy Form State
  const [academyName, setAcademyName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState("");
  const [instaPayId, setInstaPayId] = useState("");
  const [paymentInstructions, setPaymentInstructions] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [metaDescription, setMetaDescription] = useState("");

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
        setMetaTitle(res.data.tenant.metaTitle || "");
        setMetaDescription(res.data.tenant.metaDescription || "");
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
        metaTitle,
        metaDescription,
        firstName,
        lastName,
        phone,
        avatarUrl: avatarKey !== null ? (avatarKey || "") : (avatarUrl || ""),
        ...(newPassword && { currentPassword, newPassword }),
      });

      setSuccess(res.data.message || "تم حفظ جميع التغييرات بنجاح!");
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

  const copySubdomain = () => {
    const fullUrl = `https://${subdomain}.${getRootDomain()}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedSubdomain(true);
    setTimeout(() => setCopiedSubdomain(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-primary-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-primary-600 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-sm font-bold text-muted animate-pulse">جاري تحميل إعدادات الأكاديمية...</p>
      </div>
    );
  }

  const effectiveAvatarUrl = avatarPreview || (avatarUrl ? resolveStorageUrl(avatarUrl) : null);

  return (
    <div className="space-y-8 pb-24 text-foreground pt-2">
      <PageHeader
        title="إعدادات الأكاديمية والملف الشخصي"
        description="تخصيص هوية الأكاديمية، طرق التحويل المالي واستقبال اشتراكات الطلاب، وتحديث بياناتك الشخصية."
        actions={
          <Button
            type="button"
            variant="primary"
            onClick={handleSave}
            isLoading={saving}
            disabled={saving || uploadingAvatar}
          >
            <Save className="w-4 h-4 ml-2" />
            <span>حفظ التغييرات</span>
          </Button>
        }
      />

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2.5 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-8">
        {/* Section 1: Academy Details & Payment Instructions */}
        <fieldset className="bg-surface border border-border-ui rounded-xl p-6 md:p-8 space-y-6">
          <legend className="sr-only">بيانات الأكاديمية وطرق التحويل اليدوي</legend>
          <div className="flex items-center gap-3 border-b border-border-ui pb-4">
            <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-foreground">بيانات الأكاديمية وطرق التحويل اليدوي</h2>
              <p className="text-xs text-muted font-medium mt-0.5">
                الاسم العام للأكاديمية والتحويل المباشر عبر المحفظة الإلكترونية وإنستا باي (InstaPay).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">اسم الأكاديمية الرسمي *</label>
              <input
                type="text"
                required
                value={academyName}
                onChange={(e) => setAcademyName(e.target.value)}
                placeholder="مثال: أكاديمية النخبة للفيزياء"
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">رابط الأكاديمية المباشر (Subdomain)</label>
              <div className="flex items-center gap-2">
                <div
                  className="flex-1 flex items-center justify-between bg-background border border-border-ui rounded-xl px-4 py-3 cursor-not-allowed select-all shadow-inner"
                  dir="ltr"
                >
                  <div className="flex items-center gap-1 font-mono text-sm font-black min-w-0 truncate">
                    <span className="text-primary-600 dark:text-primary-400">{subdomain || "academy"}</span>
                    <span className="text-muted text-xs">.{getRootDomain()}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copySubdomain}
                  className="px-4 py-3 bg-surface hover:bg-surface-hover border border-border-ui rounded-xl text-xs font-black text-foreground transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                  title="نسخ الرابط"
                >
                  {copiedSubdomain ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-muted" />}
                  <span className="hidden sm:inline">{copiedSubdomain ? "تم النسخ" : "نسخ الرابط"}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">رقم المحفظة الإلكترونية للتحويل</label>
              <input
                type="text"
                value={vodafoneCashNumber}
                onChange={(e) => setVodafoneCashNumber(e.target.value)}
                placeholder="010xxxxxxxx"
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                dir="ltr"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">عنوان حساب إنستا باي (InstaPay ID)</label>
              <input
                type="text"
                value={instaPayId}
                onChange={(e) => setInstaPayId(e.target.value)}
                placeholder="username@instapay"
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-black text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-black text-foreground">تعليمات التحويل للطلاب (تظهر في شاشة تأكيد الدفع)</label>
            <textarea
              rows={3}
              value={paymentInstructions}
              onChange={(e) => setPaymentInstructions(e.target.value)}
              placeholder="مثال: يرجى كتابة اسم الطالب ورقم هاتفه في ملاحظات التحويل ورفع سكرين شوت واضحة للإيصال للموافقة الفورية على اشتراكك..."
              className="w-full bg-background border border-border-ui rounded-xl p-4 text-xs font-medium text-foreground focus:outline-none focus:border-primary-500 shadow-inner leading-relaxed"
            />
          </div>
        </fieldset>

        {/* Section: SEO & Google Appearance Settings */}
        <fieldset className="bg-surface border border-border-ui rounded-xl p-6 md:p-8 space-y-5">
          <legend className="sr-only">إعدادات الظهور في محركات البحث (SEO)</legend>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-ui pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                <Search className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-foreground">إعدادات الظهور في محركات البحث (SEO)</h2>
                <p className="text-xs text-muted font-medium mt-0.5">
                  تخصيص عنوان ووصف أكاديميتك عند ظهورها في نتائج بحث Google وشبكات التواصل.
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-muted bg-surface-hover border border-border-ui px-3 py-1 rounded-full self-start sm:self-center">
              اختياري مع قيم ذكية تلقائية
            </span>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-foreground">عنوان الأكاديمية في محركات البحث (Meta Title)</label>
                <span className={`text-[10px] font-mono font-bold ${metaTitle.length > 70 ? "text-danger-500" : "text-muted"}`}>
                  {metaTitle.length}/70 حرف (المثالي: 50-60)
                </span>
              </div>
              <input
                type="text"
                value={metaTitle}
                maxLength={70}
                onChange={(e) => setMetaTitle(e.target.value)}
                placeholder={`مثال: ${academyName || "أكاديمية النخبة"} | شرح وتدريبات الثانوية العامة مع الأستاذ ${firstName || "محمد"}`}
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-medium text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
              />
              <p className="text-[11px] text-muted">
                إذا تُرك فارغاً، سيتم توليد عنوان جذاب تلقائياً يشمل اسم الأكاديمية والمعلم ومنصة رِواق.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-foreground">وصف الأكاديمية في محركات البحث (Meta Description)</label>
                <span className={`text-[10px] font-mono font-bold ${metaDescription.length > 200 ? "text-danger-500" : "text-muted"}`}>
                  {metaDescription.length}/200 حرف (المثالي: 140-160)
                </span>
              </div>
              <textarea
                rows={3}
                value={metaDescription}
                maxLength={200}
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="اكتب وصفاً جذاباً وموجزاً عما تقدمه أكاديميتك ومميزات المذاكرة والامتحانات التفاعلية معك..."
                className="w-full bg-background border border-border-ui rounded-xl p-4 text-xs font-medium text-foreground focus:outline-none focus:border-primary-500 shadow-inner leading-relaxed"
              />
              <p className="text-[11px] text-muted">
                إذا تُرك فارغاً، سيتم اعتماد وصف افتراضي شامل ومحسن لكلمات البحث التعليمية.
              </p>
            </div>

            {/* Google SERP Live Preview Card */}
            <div className="mt-4 p-4 rounded-xl border border-border-ui bg-background/80 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-muted mb-2">
                <Globe className="w-3.5 h-3.5 text-primary-600" />
                <span>معاينة النتيجة كما تظهر في بحث Google:</span>
              </div>
              <div className="space-y-1 font-sans" dir="rtl">
                <div className="flex items-center gap-2 text-xs text-muted" dir="ltr">
                  <span className="text-primary-600 font-bold">{subdomain || "academy"}</span>
                  <span>.{getRootDomain()}</span>
                </div>
                <div className="text-base sm:text-lg font-bold text-blue-600 hover:underline cursor-pointer leading-snug">
                  {metaTitle.trim() || `${academyName || "أكاديمية المعلم"} | أكاديمية ${firstName ? `الأستاذ ${firstName}` : "التعليمية"} - منصة رِواق`}
                </div>
                <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed font-normal">
                  {metaDescription.trim() || `انضم إلى أكاديمية ${academyName || "المعلم"} وتصفح المحاضرات التعليمية، واختبارات MCQ ومتابعة الدروس أونلاين عبر منصة رِواق.`}
                </p>
              </div>
            </div>
          </div>
        </fieldset>

        {/* Section 2: Paymob Gateway Coming Soon Card */}
        <fieldset className="bg-surface border border-border-ui rounded-xl p-6 md:p-8 space-y-5">
          <legend className="sr-only">بوابة الدفع الإلكتروني المباشر (Paymob)</legend>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border-ui pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-black text-foreground">بوابة الدفع الإلكتروني المباشر (Paymob)</h2>
                  <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                    فيزا / ماستركارد ومحافظ
                  </span>
                </div>
                <p className="text-xs text-muted font-medium mt-0.5">
                  استقبال مدفوعات الطلاب وتفعيل اشتراكاتهم تلقائياً فور نجاح العملية.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-black self-start sm:self-center">
              <Lock className="w-3.5 h-3.5" />
              <span>قيد الاعتماد النهائي</span>
            </span>
          </div>

          <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs text-muted leading-relaxed flex items-start gap-3">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-black text-foreground">بوابة الدفع التلقائي قادمة قريباً</p>
              <p>
                جاري العمل على إنهاء الاعتماد التجاري والتكامل المباشر مع سيرفرات Paymob. حالياً يدعم النظام نظام الإيصالات الموثقة والمحافظ والتحويل البنكي بكفاءة تامة.
              </p>
            </div>
          </div>
        </fieldset>

        {/* Section 3: Personal Information & Avatar */}
        <fieldset className="bg-surface border border-border-ui rounded-xl p-6 md:p-8 space-y-6">
          <legend className="sr-only">بيانات المعلم والملف الشخصي</legend>
          <div className="flex items-center gap-3 border-b border-border-ui pb-4">
            <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-foreground">بيانات المعلم والملف الشخصي</h2>
              <p className="text-xs text-muted font-medium mt-0.5">صورتك واسمك كما يظهران للطلاب في صفحة الكورسات والشهادات.</p>
            </div>
          </div>

          {/* Avatar Upload */}
          <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-xl bg-background border border-border-ui shadow-inner">
            <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-primary-500/10 border-2 border-primary-500/20 flex items-center justify-center shrink-0 shadow-xs">
              {effectiveAvatarUrl ? (
                <img src={effectiveAvatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl font-mono font-black text-primary-600 dark:text-primary-400">
                  {firstName?.[0] || "U"}
                </span>
              )}
              {uploadingAvatar && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                </div>
              )}
            </div>

            <div className="space-y-2 text-center sm:text-start flex-1">
              <div className="flex flex-wrap items-center gap-2.5 justify-center sm:justify-start">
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
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-black transition-all disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{uploadingAvatar ? "جارٍ الرفع..." : "تغيير الصورة"}</span>
                </button>
                {effectiveAvatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={uploadingAvatar}
                    className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-black transition-all inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف الصورة</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-muted font-bold">
                JPG أو PNG بحد أقصى 5 ميجابايت. يُفضل مقاس مربع 500×500 بكسل.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">الاسم الأول *</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="محمد"
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">اسم العائلة / اللقب *</label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="علي"
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">البريد الإلكتروني الأساسي (محمي)</label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full bg-background/50 border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-bold text-muted cursor-not-allowed opacity-80"
                dir="ltr"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black text-foreground">رقم الهاتف الشخصي</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010xxxxxxxx"
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm font-mono font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                dir="ltr"
              />
            </div>
          </div>
        </fieldset>

        {/* Section 4: Password Change */}
        {hasPassword !== false ? (
          <fieldset className="bg-surface border border-border-ui rounded-xl p-6 md:p-8 space-y-6">
            <legend className="sr-only">أمان الحساب وتغيير كلمة المرور</legend>
            <div className="flex items-center gap-3 border-b border-border-ui pb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-foreground">أمان الحساب وتغيير كلمة المرور</h2>
                <p className="text-xs text-muted font-medium mt-0.5">اترك هذه الحقول فارغة إذا كنت لا ترغب في تعديل كلمة المرور الحالية.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-xs font-black text-foreground">كلمة المرور الحالية</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  dir="ltr"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-foreground">كلمة المرور الجديدة (12 حرفاً على الأقل)</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  dir="ltr"
                />
              </div>
            </div>
          </fieldset>
        ) : (
          <div className="bg-surface border border-border-ui rounded-xl p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-black text-foreground">تسجيل الدخول عبر حساب Google</h2>
              <p className="text-xs text-muted font-medium mt-0.5">حسابك مؤمّن تلقائياً ومربوط بـ Google بدون الحاجة لكلمة مرور منفصلة.</p>
            </div>
          </div>
        )}

        {/* Save CTA */}
        <div className="flex justify-end pt-4">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            isLoading={saving}
            disabled={saving || uploadingAvatar}
          >
            <Save className="w-4 h-4 ml-2" />
            <span>{saving ? "جاري الحفظ..." : uploadingAvatar ? "جارٍ رفع الصورة..." : "حفظ جميع التغييرات"}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
