"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  KeyRound,
  User,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Users,
  Copy,
  Check,
  Smartphone,
  Sparkles,
  RefreshCw,
  LogOut,
  X,
  Building,
  Info,
  Eye,
  EyeOff,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import api, { clearLocalSession } from "@/lib/api";
import LoginProtectionCard from "@/components/LoginProtectionCard";
import AdminTeamPanel from "@/components/admin/AdminTeamPanel";
import Button from "@/components/ui/Button";

type TabType = "payments" | "security" | "team";

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as TabType) || "payments";
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);

  const [loading, setLoading] = useState(true);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Floating Toast State
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Profile Form State
  const [profileData, setProfileData] = useState({
    firstName: "",
    lastName: "",
    email: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Form State
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Payment Settings Form State
  const [formData, setFormData] = useState({
    vodafoneCashNumber: "",
    instaPayId: "",
    paymentInstructions: "",
  });
  const [savingPayment, setSavingPayment] = useState(false);

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      // 1. Load user profile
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
          } catch {
            // silent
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

  const copyToClipboard = (text: string, fieldId: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);

    try {
      const res = await api.put("/admin/profile", profileData);
      setToast({
        type: "success",
        message: res.data?.message || "تم تحديث بيانات حساب الإدارة بنجاح.",
      });
      if (res.data?.user) {
        const stored = localStorage.getItem("riwaq_user");
        const current = stored ? JSON.parse(stored) : {};
        localStorage.setItem("riwaq_user", JSON.stringify({ ...current, ...res.data.user }));
      }
    } catch (err: any) {
      setToast({
        type: "error",
        message: err.response?.data?.error || err.message || "فشل تحديث البيانات.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setToast({
        type: "error",
        message: "كلمة المرور الجديدة وتأكيدها غير متطابقين.",
      });
      setSavingPassword(false);
      return;
    }

    if (passwordData.newPassword.length < 12) {
      setToast({
        type: "error",
        message: "يجب ألا تقل كلمة المرور الجديدة عن 12 حرفاً لضمان أمان حساب السوبر أدمن.",
      });
      setSavingPassword(false);
      return;
    }

    try {
      const res = await api.put("/admin/password", {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      setToast({
        type: "success",
        message: res.data?.message || "تم تغيير كلمة المرور بنجاح وإلغاء كافة الجلسات السابقة.",
      });
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err: any) {
      setToast({
        type: "error",
        message:
          err.response?.data?.error ||
          err.message ||
          "فشل تغيير كلمة المرور. تأكد من صحة كلمة المرور الحالية.",
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleUpdatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);

    try {
      await api.put("/admin/settings", formData);
      setToast({
        type: "success",
        message: "تم حفظ بيانات استقبال الاشتراكات بنجاح.",
      });
    } catch (err: any) {
      setToast({
        type: "error",
        message: err.response?.data?.error || "حدث خطأ أثناء حفظ إعدادات الدفع.",
      });
    } finally {
      setSavingPayment(false);
    }
  };

  const handleGlobalLogout = async () => {
    if (!window.confirm("هل أنت متأكد من تسجيل الخروج وإنهاء الجلسة الحالية؟")) return;
    try {
      await api.post("/admin/logout");
    } catch {
      // silent
    } finally {
      clearLocalSession(true);
      router.push("/admin/login");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[450px] flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl border-3 border-primary-500/20 border-t-primary-600 animate-spin" />
        <p className="text-xs font-bold text-muted animate-pulse">جاري تحميل إعدادات المنظومة...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-foreground pb-16 animate-in fade-in duration-300" dir="rtl">
      {/* Toast Feedback */}
      {toast && (
        <div
          className={`fixed bottom-6 start-6 z-[99999] max-w-md p-4 rounded-2xl border shadow-xl flex items-center justify-between gap-3 text-xs font-bold transition-all animate-in slide-in-from-bottom-5 ${
            toast.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/80 border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
              : "bg-rose-50 dark:bg-rose-950/80 border-rose-500/30 text-rose-800 dark:text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {toast.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <p className="leading-relaxed">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-muted hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Banner */}
      <PageHeader
        title="إعدادات المنظومة والأمان"
        description="إدارة طرق استقبال مدفوعات المعلمين، حماية وبيانات حساب المدير، وإدارة صلاحيات فريق العمل."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchInitialData}
              className="shadow-2xs text-xs"
              title="تحديث البيانات"
            >
              <RefreshCw className="w-3.5 h-3.5 text-primary-600" />
              <span>تحديث</span>
            </Button>
          </div>
        }
      />

      {/* Navigation Tabs (3 Master Pillars) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab("payments")}
          className={`p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center gap-3.5 relative overflow-hidden ${
            activeTab === "payments"
              ? "bg-surface border-primary-500 shadow-sm ring-1 ring-primary-500/30"
              : "bg-surface border-border-ui/80 hover:border-border-ui hover:bg-surface-hover/60"
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
              activeTab === "payments"
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                : "bg-surface-hover text-muted border-border-ui"
            }`}
          >
            <CreditCard className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-black text-foreground block truncate">
              استقبال مدفوعات الاشتراكات
            </span>
            <span className="text-[11px] text-muted font-medium mt-0.5 block truncate">
              كاش، إنستاباي، والتحويل البنكي
            </span>
          </div>
          {activeTab === "payments" && (
            <div className="absolute top-0 end-0 w-16 h-16 bg-primary-500/10 rounded-full blur-xl -z-0 pointer-events-none" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center gap-3.5 relative overflow-hidden ${
            activeTab === "security"
              ? "bg-surface border-primary-500 shadow-sm ring-1 ring-primary-500/30"
              : "bg-surface border-border-ui/80 hover:border-border-ui hover:bg-surface-hover/60"
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
              activeTab === "security"
                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30"
                : "bg-surface-hover text-muted border-border-ui"
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-black text-foreground block truncate">
              أمان الحساب والمدير
            </span>
            <span className="text-[11px] text-muted font-medium mt-0.5 block truncate">
              كلمة المرور، رمز PIN، والجلسات
            </span>
          </div>
          {activeTab === "security" && (
            <div className="absolute top-0 end-0 w-16 h-16 bg-primary-500/10 rounded-full blur-xl -z-0 pointer-events-none" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("team")}
          className={`p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center gap-3.5 relative overflow-hidden ${
            activeTab === "team"
              ? "bg-surface border-primary-500 shadow-sm ring-1 ring-primary-500/30"
              : "bg-surface border-border-ui/80 hover:border-border-ui hover:bg-surface-hover/60"
          }`}
        >
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border transition-all ${
              activeTab === "team"
                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                : "bg-surface-hover text-muted border-border-ui"
            }`}
          >
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-xs font-black text-foreground block truncate">
              فريق العمل والصلاحيات
            </span>
            <span className="text-[11px] text-muted font-medium mt-0.5 block truncate">
              دعوة الإداريين، الأدوار، والرقابة
            </span>
          </div>
          {activeTab === "team" && (
            <div className="absolute top-0 end-0 w-16 h-16 bg-primary-500/10 rounded-full blur-xl -z-0 pointer-events-none" />
          )}
        </button>
      </div>

      {/* TAB 1: PAYMENTS & SUBSCRIPTIONS */}
      {activeTab === "payments" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-200">
          {/* Settings Form Column */}
          <div className="lg:col-span-7 space-y-5">
            <section className="bg-surface border border-border-ui/80 rounded-3xl p-6 md:p-7 shadow-xs space-y-6">
              <div className="flex items-center gap-3 border-b border-border-ui/60 pb-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-foreground">بيانات تحصيل اشتراكات الأكاديميات</h2>
                  <p className="text-xs text-muted font-medium mt-0.5">
                    هذه الحسابات تظهر تلقائياً للمعلمين عند اختيار تجديد أو ترقية باقتهم في رواق.
                  </p>
                </div>
              </div>

              <form onSubmit={handleUpdatePayment} className="space-y-5 text-xs">
                {/* Vodafone Cash & Wallets */}
                <div className="space-y-2">
                  <label className="block font-black text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-emerald-600" />
                      <span>رقم المحفظة الإلكترونية (فودافون كاش / محافظ البنوك)</span>
                    </span>
                    <span className="text-[10px] text-muted font-normal font-mono">01xxxxxxxxx</span>
                  </label>
                  <input
                    type="text"
                    value={formData.vodafoneCashNumber}
                    onChange={(e) => setFormData({ ...formData, vodafoneCashNumber: e.target.value })}
                    placeholder="مثال: 01012345678"
                    className="w-full text-xs py-3 px-4 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono font-bold"
                    dir="ltr"
                  />
                  <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-muted">
                    <span className="font-bold">المحافظ المدعومة:</span>
                    <span className="bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui/60">فودافون كاش</span>
                    <span className="bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui/60">أورانج كاش</span>
                    <span className="bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui/60">اتصالات كاش</span>
                    <span className="bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui/60">المحافظ البنكية (Smart Wallet)</span>
                  </div>
                </div>

                {/* InstaPay */}
                <div className="space-y-2 pt-2 border-t border-border-ui/60">
                  <label className="block font-black text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span>معرّف إنستاباي InstaPay (اسم الحساب أو الرقم)</span>
                    </span>
                    <span className="text-[10px] text-muted font-normal font-mono">username@instapay</span>
                  </label>
                  <input
                    type="text"
                    value={formData.instaPayId}
                    onChange={(e) => setFormData({ ...formData, instaPayId: e.target.value })}
                    placeholder="مثال: riwaq@instapay"
                    className="w-full text-xs py-3 px-4 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono font-bold"
                    dir="ltr"
                  />
                  <p className="text-[11px] text-muted leading-relaxed">
                    يتيح للمعلم التحويل الفوري المباشر عبر تطبيق إنستاباي من أي حساب بنكي أو بطاقة ميزة في مصر.
                  </p>
                </div>

                {/* Payment Instructions */}
                <div className="space-y-2 pt-2 border-t border-border-ui/60">
                  <label className="block font-black text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Building className="w-4 h-4 text-sky-600" />
                      <span>تعليمات السداد والتحويل البنكي (اختياري)</span>
                    </span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.paymentInstructions}
                    onChange={(e) => setFormData({ ...formData, paymentInstructions: e.target.value })}
                    placeholder="مثال: يرجى كتابة اسم الأكاديمية في خانة ملاحظات التحويل، ورفع صورة الإيصال واضحة ليتم اعتماد الترقية فوراً..."
                    className="w-full text-xs py-3 px-4 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-medium leading-relaxed resize-none"
                  />
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    <span className="text-[10px] text-muted font-bold">عبارات سريعة للاقتراح:</span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          paymentInstructions:
                            (prev.paymentInstructions ? prev.paymentInstructions + "\n" : "") +
                            "يرجى إرفاق صورة واضحة لإيصال التحويل تبيّن رقم العملية والتاريخ.",
                        }))
                      }
                      className="text-[10px] bg-primary-500/10 hover:bg-primary-500/20 text-primary-600 dark:text-primary-400 px-2 py-0.5 rounded-lg border border-primary-500/20 font-bold transition-colors cursor-pointer"
                    >
                      + صورة الإيصال الواضحة
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          paymentInstructions:
                            (prev.paymentInstructions ? prev.paymentInstructions + "\n" : "") +
                            "للمساعدة الفورية في التحويل تواصل مع الدعم الفني عبر الواتساب.",
                        }))
                      }
                      className="text-[10px] bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-lg border border-emerald-500/20 font-bold transition-colors cursor-pointer"
                    >
                      + التواصل مع الدعم
                    </button>
                  </div>
                </div>

                <div className="pt-4 border-t border-border-ui/60 flex items-center justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={savingPayment}
                    className="shadow-sm shadow-primary-500/20 font-black px-6"
                  >
                    {savingPayment ? "جاري الحفظ..." : "حفظ إعدادات التحصيل"}
                  </Button>
                </div>
              </form>
            </section>
          </div>

          {/* Live Preview Column */}
          <div className="lg:col-span-5 space-y-4">
            <div className="sticky top-6">
              <div className="bg-surface border border-border-ui/80 rounded-3xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-border-ui/60 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <h3 className="text-xs font-black text-foreground">معاينة مباشرة (شاشة المعلم)</h3>
                  </div>
                  <span className="text-[10px] text-muted font-bold font-mono">LIVE PREVIEW</span>
                </div>

                <p className="text-[11px] text-muted font-medium leading-relaxed">
                  هذا هو المظهر الدقيق الذي يراه المعلم في صفحة الترقية الخاصة بأكاديميته عند اختيار وسيلة الدفع:
                </p>

                <div className="bg-surface-hover/70 border border-border-ui rounded-2xl p-4 space-y-3">
                  {/* Preview Wallet Box */}
                  <div className="bg-surface p-3.5 rounded-xl border border-border-ui/80 flex items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-500/20">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-muted font-bold block">المحفظة الإلكترونية / كاش</span>
                        <span className="text-xs font-black text-foreground font-mono truncate block" dir="ltr">
                          {formData.vodafoneCashNumber || "لم يُحدد بعد"}
                        </span>
                      </div>
                    </div>
                    {formData.vodafoneCashNumber && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(formData.vodafoneCashNumber, "preview-wallet")}
                        className="p-1.5 rounded-lg border border-border-ui hover:bg-surface-hover text-muted hover:text-foreground transition-colors shrink-0"
                        title="نسخ الرقم"
                      >
                        {copiedField === "preview-wallet" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Preview InstaPay Box */}
                  <div className="bg-surface p-3.5 rounded-xl border border-border-ui/80 flex items-center justify-between gap-3 shadow-2xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0 border border-amber-500/20">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-muted font-bold block">حساب إنستاباي InstaPay</span>
                        <span className="text-xs font-black text-foreground font-mono truncate block" dir="ltr">
                          {formData.instaPayId || "لم يُحدد بعد"}
                        </span>
                      </div>
                    </div>
                    {formData.instaPayId && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(formData.instaPayId, "preview-instapay")}
                        className="p-1.5 rounded-lg border border-border-ui hover:bg-surface-hover text-muted hover:text-foreground transition-colors shrink-0"
                        title="نسخ المعرف"
                      >
                        {copiedField === "preview-instapay" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Preview Instructions Box */}
                  {formData.paymentInstructions && (
                    <div className="bg-surface p-3.5 rounded-xl border border-border-ui/80 text-[11px] leading-relaxed text-muted space-y-1 shadow-2xs">
                      <span className="font-bold text-foreground block text-[10px]">تعليمات السداد:</span>
                      <p className="whitespace-pre-line font-medium text-foreground/80">
                        {formData.paymentInstructions}
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-3 bg-primary-500/10 border border-primary-500/20 rounded-xl text-[11px] text-primary-800 dark:text-primary-300 font-medium flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 text-primary-600 mt-0.5" />
                  <span>
                    يقوم المعلم برفع إيصال التحويل، وسيصلك إشعار فوري في لوحة القيادة وقسم طلبات الاشتراكات للاعتماد بضغطة واحدة.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SECURITY & PROFILE */}
      {activeTab === "security" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in duration-200">
          {/* Admin Profile Details */}
          <section className="bg-surface border border-border-ui/80 rounded-3xl p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-3 border-b border-border-ui/60 pb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-foreground">بيانات حساب الإدارة</h2>
                <p className="text-xs text-muted font-medium mt-0.5">
                  الاسم الأساسي والبريد الإلكتروني المعتمد للمدير العام.
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground">الاسم الأول</label>
                  <input
                    type="text"
                    value={profileData.firstName}
                    onChange={(e) => setProfileData({ ...profileData, firstName: e.target.value })}
                    required
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground">اسم العائلة</label>
                  <input
                    type="text"
                    value={profileData.lastName}
                    onChange={(e) => setProfileData({ ...profileData, lastName: e.target.value })}
                    required
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-foreground">البريد الإلكتروني للإدارة</label>
                <input
                  type="email"
                  value={profileData.email}
                  onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                  required
                  className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                  dir="ltr"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={savingProfile}
                  className="font-bold"
                >
                  {savingProfile ? "جاري الحفظ..." : "حفظ بيانات الحساب"}
                </Button>
              </div>
            </form>
          </section>

          {/* Change Password */}
          <section className="bg-surface border border-border-ui/80 rounded-3xl p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-3 border-b border-border-ui/60 pb-4">
              <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-black text-foreground">تغيير كلمة المرور</h2>
                <p className="text-xs text-muted font-medium mt-0.5">
                  تحديث كلمة مرور السوبر أدمن مع إلغاء الجلسات السابقة تلقائياً.
                </p>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="block font-bold text-foreground">كلمة المرور الحالية</label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? "text" : "password"}
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                    required
                    className="w-full text-xs py-2.5 ps-3.5 pe-10 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground cursor-pointer"
                  >
                    {showCurrentPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground">كلمة المرور الجديدة</label>
                  <div className="relative">
                    <input
                      type={showNewPass ? "text" : "password"}
                      value={passwordData.newPassword}
                      onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                      required
                      minLength={12}
                      className="w-full text-xs py-2.5 ps-3.5 pe-10 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground cursor-pointer"
                    >
                      {showNewPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground">تأكيد كلمة المرور</label>
                  <input
                    type="password"
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                    required
                    minLength={12}
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                    dir="ltr"
                  />
                </div>
              </div>

              <p className="text-[11px] text-muted leading-relaxed">
                * يجب ألا تقل كلمة المرور عن 12 حرفاً. عند التغيير يتم إنهاء صلاحية كافة الرموز السابقة فوراً.
              </p>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={savingPassword}
                  className="font-bold"
                >
                  {savingPassword ? "جاري التحديث..." : "تحديث كلمة المرور"}
                </Button>
              </div>
            </form>
          </section>

          {/* Login Protection Card (PIN Code) */}
          <div className="md:col-span-2">
            <LoginProtectionCard />
          </div>

          {/* Active Sessions & Global Logout */}
          <div className="md:col-span-2 bg-surface border border-border-ui/80 rounded-3xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-foreground">تسجيل الخروج وإنهاء الجلسة</h3>
                <p className="text-xs text-muted font-medium mt-0.5">
                  إنهاء جلسة الدخول الحالية ومسح مفاتيح الأمان من هذا المتصفح.
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleGlobalLogout}
              className="text-rose-600 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/10 font-bold self-start sm:self-auto cursor-pointer"
            >
              <LogOut className="w-4 h-4 me-1.5" />
              تسجيل الخروج الآن
            </Button>
          </div>
        </div>
      )}

      {/* TAB 3: TEAM & ROLES */}
      {activeTab === "team" && (
        <div className="animate-in fade-in duration-200">
          <AdminTeamPanel />
        </div>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[450px] flex flex-col items-center justify-center gap-4">
          <div className="w-12 h-12 rounded-2xl border-3 border-primary-500/20 border-t-primary-600 animate-spin" />
          <p className="text-xs font-bold text-muted animate-pulse">جاري تحميل إعدادات المنظومة...</p>
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
