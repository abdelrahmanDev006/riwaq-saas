"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Lock, ShieldCheck, Eye, EyeOff } from "lucide-react";
import api from "@/lib/api";

interface PinStatus {
  isCustomPinSet: boolean;
}

export default function LoginProtectionCard() {
  const [status, setStatus] = useState<PinStatus | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadStatus = () => {
    api
      .get("/admin/pin/status")
      .then((res) => setStatus(res.data))
      .catch(() => {
        setStatus({ isCustomPinSet: false });
      });
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const cleanPin = newPin.trim();
    const cleanConfirm = confirmPin.trim();

    if (!cleanPin || !cleanConfirm) {
      setError("يرجى إدخال رمز الأمان وتأكيده.");
      return;
    }

    if (cleanPin !== cleanConfirm) {
      setError("رمز الأمان الجديد وتأكيده غير متطابقين.");
      return;
    }

    if (cleanPin.length < 4 || cleanPin.length > 32) {
      setError("رمز الأمان يجب أن يتكون من 4 إلى 32 خانة (يُفضل 6 أرقام).");
      return;
    }

    setBusy(true);
    try {
      const res = await api.put("/admin/pin", {
        newPin: cleanPin,
      });
      setSuccess(res.data?.message || "تم حفظ وتحديث رمز أمان الإدارة بنجاح.");
      setNewPin("");
      setConfirmPin("");
      setShowForm(false);
      loadStatus();
    } catch (err: any) {
      setError(err.response?.data?.error || "تعذر تحديث رمز الأمان. يرجى المحاولة لاحقاً.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden shadow-sm">
      <div className="px-6 py-4 border-b border-border-ui/60 flex items-center gap-3 bg-surface-hover/30">
        <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-black text-foreground">رمز أمان الإدارة السري (Security PIN)</h2>
          <p className="text-xs text-muted font-medium">
            حماية إضافية لحساب مدير النظام: رمز أمان يتم طلبه عند تسجيل الدخول بعد كلمة المرور لحماية البيانات السيادية.
          </p>
        </div>
        {status && (
          <span
            className={`text-[11px] font-black px-3 py-1 rounded-full border ${
              status.isCustomPinSet
                ? "bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 border-success-200 dark:border-success-500/20"
                : "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 border-primary-200 dark:border-primary-500/20"
            }`}
          >
            {status.isCustomPinSet ? "رمز مخصص ومفعّل" : "حماية PIN نشطة"}
          </span>
        )}
      </div>

      <div className="p-6 space-y-4">
        {error && (
          <div className="p-4 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-400 rounded-xl text-sm font-bold border border-danger-200 dark:border-danger-500/20 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-4 bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 rounded-xl text-sm font-bold border border-success-200 dark:border-success-500/20 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="flex items-start gap-3 text-sm text-muted font-medium leading-relaxed">
          <KeyRound className="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-black text-foreground">
              {status?.isCustomPinSet ? "تم تعيين رمز أمان مخصص لحسابك" : "نظام الحماية برمز الأمان السري (PIN) مفعّل"}
            </p>
            <p className="mt-1 text-xs">
              يُطلب هذا الرمز تلقائياً كخطوة ثانية عند تسجيل الدخول لبوابة الإدارة (`/admin`) لتأكيد هوية الإدارة وحماية اللوحة من أي محاولات وصول غير مصرح بها.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-border-ui/60 space-y-4">
          {showForm ? (
            <form onSubmit={handleUpdatePin} className="space-y-4 bg-surface-hover/30 p-5 rounded-2xl border border-border-ui">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-foreground ms-1">
                    رمز الأمان السري الجديد (PIN)
                  </label>
                  <div className="relative">
                    <input
                      type={showPin ? "text" : "password"}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      required
                      placeholder="مثال: 852963"
                      className="w-full text-xs py-2.5 ps-3.5 pe-10 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-all font-mono tracking-wider"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute end-3 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground transition-colors cursor-pointer"
                      tabIndex={-1}
                      title={showPin ? "إخفاء الرمز" : "إظهار الرمز"}
                    >
                      {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-foreground ms-1">
                    تأكيد رمز الأمان الجديد
                  </label>
                  <input
                    type={showPin ? "text" : "password"}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    required
                    placeholder="أعد كتابة الرمز الجديد"
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-all font-mono tracking-wider"
                    dir="ltr"
                  />
                </div>
              </div>

              <p className="text-[11px] text-muted">
                * يُفضل استخدام 6 أرقام سرية يسهل عليك تذكرها كمدير للنظام.
              </p>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setNewPin("");
                    setConfirmPin("");
                    setError("");
                  }}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={busy || !newPin.trim() || !confirmPin.trim()}
                  className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{busy ? "جاري الحفظ..." : "حفظ رمز الأمان الجديد"}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowForm(true);
                  setError("");
                  setSuccess("");
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black bg-primary-600 hover:bg-primary-700 text-white transition-colors shadow-sm cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{status?.isCustomPinSet ? "تغيير رمز الأمان السري" : "تحديث رمز الأمان (PIN)"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
