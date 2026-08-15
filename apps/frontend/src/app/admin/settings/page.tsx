"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    vodafoneCashNumber: "",
    instaPayId: "",
    paymentInstructions: ""
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setError("");
    try {
      const res = await api.get("/admin/settings");
      if (res.data?.settings) {
        setFormData({
          vodafoneCashNumber: res.data.settings.vodafoneCashNumber || "",
          instaPayId: res.data.settings.instaPayId || "",
          paymentInstructions: res.data.settings.paymentInstructions || ""
        });
      }
    } catch (err: any) {
      console.error("Failed to fetch settings", err);
      if (err?.response?.status === 401 || err?.response?.status === 403) {
        setError("غير مصرح بك. يرجى إعادة تسجيل الدخول كمدير للنظام.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess(false);

    try {
      await api.put("/admin/settings", formData);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      console.error("Failed to save settings", err);
      setError(err.response?.data?.error || "حدث خطأ أثناء حفظ الإعدادات");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[400px] flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6 text-foreground pt-4 animate-in fade-in duration-500" dir="rtl">
      {/* Page Header */}
      <header>
        <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / الإعدادات</p>
        <h1 className="text-2xl font-black tracking-tight">إعدادات المنصة</h1>
        <p className="text-sm text-muted font-medium mt-1">إدارة بيانات الدفع الخاصة بالمنصة لاشتراكات المعلمين.</p>
      </header>

      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border-ui/60">
          <h2 className="text-base font-black text-foreground">بيانات الدفع</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-6">

          {error && (
            <div className="p-4 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-500 rounded-xl text-sm font-bold border border-danger-200 dark:border-danger-500/20">
              {error}
            </div>
          )}

          {success && (
            <div className="p-4 bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 rounded-xl text-sm font-bold border border-success-200 dark:border-success-500/20">
              تم حفظ الإعدادات بنجاح
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">رقم فودافون كاش للمنصة</label>
              <input
                type="text"
                value={formData.vodafoneCashNumber}
                onChange={(e) => setFormData({ ...formData, vodafoneCashNumber: e.target.value })}
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500 transition-colors font-mono"
                placeholder="010XXXXXXXX"
                dir="ltr"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">معرف إنستاباي للمنصة (InstaPay ID)</label>
              <input
                type="text"
                value={formData.instaPayId}
                onChange={(e) => setFormData({ ...formData, instaPayId: e.target.value })}
                className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500 transition-colors font-mono"
                placeholder="riwaq@instapay"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">تعليمات الدفع (تظهر للمعلمين)</label>
            <textarea
              value={formData.paymentInstructions}
              onChange={(e) => setFormData({ ...formData, paymentInstructions: e.target.value })}
              className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500 transition-colors min-h-[100px]"
              placeholder="يرجى تحويل المبلغ المطلوب إلى أحد الحسابات الموضحة وإرفاق صورة الإيصال."
            />
          </div>

          <div className="pt-4 flex justify-end border-t border-border-ui/50">
            <button
              type="submit"
              disabled={saving}
              className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-xl text-sm font-black shadow-sm shadow-primary-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "جاري الحفظ..." : "حفظ الإعدادات"}
            </button>
          </div>
        </form>
      </section>

      {/* System Info */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-border-ui/60">
          <h2 className="text-base font-black text-foreground">معلومات النظام</h2>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center justify-between gap-3 bg-background border border-border-ui rounded-xl px-4 py-3">
            <span className="text-muted font-bold">منصة رِواق</span>
            <span className="text-foreground font-black">الإصدار 1.0.0</span>
          </div>
          <div className="flex items-center justify-between gap-3 bg-background border border-border-ui rounded-xl px-4 py-3">
            <span className="text-muted font-bold">حالة الخدمات</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-success-600 dark:text-success-400">
              <span className="w-1.5 h-1.5 rounded-full bg-success-500 animate-pulse"></span>
              مباشر
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
