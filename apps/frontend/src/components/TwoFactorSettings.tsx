"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Copy, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import api from "@/lib/api";

interface TwoFactorStatus {
  enabled: boolean;
  enabledAt: string | null;
  backupCodesRemaining: number;
}

interface SetupData {
  secret: string;
  otpauthUrl: string;
  qrDataUrl: string;
  account: string;
}

export default function TwoFactorSettings() {
  const [status, setStatus] = useState<TwoFactorStatus | null>(null);
  const [setupData, setSetupData] = useState<SetupData | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [manageMode, setManageMode] = useState<"idle" | "disable" | "regenerate">("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [copied, setCopied] = useState("");
  const [requestingSetup, setRequestingSetup] = useState(false);
  const [setupPassword, setSetupPassword] = useState("");

  const loadStatus = async () => {
    try {
      const res = await api.get("/admin/2fa/status");
      setStatus(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || "تعذر تحميل حالة التحقق بخطوتين.");
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const startSetup = async (password: string) => {
    setBusy(true);
    setError("");
    setSuccess("");
    setBackupCodes([]);
    try {
      const res = await api.post("/admin/2fa/setup", { password });
      setSetupData(res.data);
      setCode("");
      setRequestingSetup(false);
      setSetupPassword("");
    } catch (err: any) {
      setError(err.response?.data?.error || "تعذر بدء إعداد التحقق بخطوتين.");
    } finally {
      setBusy(false);
    }
  };

  const confirmEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.post("/admin/2fa/enable", { code });
      setBackupCodes(res.data.backupCodes || []);
      setSetupData(null);
      setCode("");
      setSuccess("تم تفعيل التحقق بخطوتين بنجاح.");
      await loadStatus();
    } catch (err: any) {
      setError(err.response?.data?.error || "كود التحقق غير صحيح.");
    } finally {
      setBusy(false);
    }
  };

  const submitManage = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      if (manageMode === "disable") {
        await api.post("/admin/2fa/disable", { password, code });
        setSuccess("تم تعطيل التحقق بخطوتين. يُنصح بإعادة تفعيله لحماية لوحة الإدارة.");
      } else {
        const res = await api.post("/admin/2fa/backup-codes", { password, code });
        setBackupCodes(res.data.backupCodes || []);
        setSuccess("تم توليد أكواد احتياطية جديدة. الأكواد السابقة لم تعد صالحة.");
      }
      setManageMode("idle");
      setPassword("");
      setCode("");
      await loadStatus();
    } catch (err: any) {
      setError(err.response?.data?.error || "تعذر تنفيذ العملية. تأكد من كلمة المرور والكود.");
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(""), 2500);
    } catch {
      setError("تعذر النسخ تلقائياً. انسخ النص يدوياً.");
    }
  };

  return (
    <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden shadow-sm">
      <div className="px-6 py-4 border-b border-border-ui/60 flex items-center gap-3 bg-surface-hover/30">
        <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-black text-foreground">التحقق بخطوتين (2FA)</h2>
          <p className="text-xs text-muted font-medium">
            حماية إضافية لحساب مدير النظام عبر تطبيق مصادقة على هاتفك، حتى لو تسربت كلمة المرور.
          </p>
        </div>
        {status && (
          <span
            className={`text-[11px] font-black px-3 py-1 rounded-full border ${
              status.enabled
                ? "bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 border-success-200 dark:border-success-500/20"
                : "bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-300 border-warning-200 dark:border-warning-500/20"
            }`}
          >
            {status.enabled ? "مفعّل" : "غير مفعّل"}
          </span>
        )}
      </div>

      <div className="p-6 space-y-5">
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

        {backupCodes.length > 0 && (
          <div className="rounded-2xl border-2 border-warning-300 dark:border-warning-500/30 bg-warning-50/60 dark:bg-warning-500/5 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-black text-foreground">الأكواد الاحتياطية</h3>
              <p className="text-xs text-muted font-medium mt-1">
                اكتب هذه الأكواد واحفظها في مكان آمن الآن. كل كود يُستخدم مرة واحدة فقط، ولن يظهر مرة أخرى.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {backupCodes.map((backupCode) => (
                <code
                  key={backupCode}
                  className="text-center font-mono font-bold text-sm bg-surface border border-border-ui rounded-xl py-2 tracking-wider"
                  dir="ltr"
                >
                  {backupCode}
                </code>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyText(backupCodes.join("\n"), "codes")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copied === "codes" ? "تم النسخ" : "نسخ كل الأكواد"}</span>
              </button>
              <button
                type="button"
                onClick={() => setBackupCodes([])}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-primary-600 hover:bg-primary-700 text-white transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>لقد حفظتها في مكان آمن</span>
              </button>
            </div>
          </div>
        )}

        {!status ? (
          <div className="h-10 w-40 bg-surface-hover/70 rounded-xl animate-pulse" />
        ) : !status.enabled && !setupData ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 text-sm text-muted font-medium leading-relaxed">
              <KeyRound className="w-5 h-5 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
              <p>
                ستحتاج تطبيق مصادقة مثل Google Authenticator أو Authy. عند التفعيل سيُطلب منك كود مكوّن من 6 أرقام
                عند كل تسجيل دخول للوحة الإدارة.
              </p>
            </div>
            {requestingSetup ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void startSetup(setupPassword);
                }}
                className="space-y-3"
              >
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted ms-1">كلمة المرور الحالية لتأكيد الهوية</label>
                  <input
                    type="password"
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    required
                    autoFocus
                    className="field-input font-sans"
                    dir="ltr"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setRequestingSetup(false);
                      setSetupPassword("");
                      setError("");
                    }}
                    className="px-5 py-2.5 rounded-xl text-sm font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md transition-all disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{busy ? "جاري التحضير..." : "متابعة"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setRequestingSetup(true);
                    setError("");
                    setSuccess("");
                  }}
                  disabled={busy}
                  className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md transition-all disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>تفعيل التحقق بخطوتين</span>
                </button>
              </div>
            )}
          </div>
        ) : setupData ? (
          <form onSubmit={confirmEnable} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
              <div className="mx-auto bg-white p-3 rounded-2xl border border-border-ui shadow-sm">
                <img src={setupData.qrDataUrl} alt="QR code for two-factor authentication" className="w-44 h-44" />
              </div>
              <div className="space-y-4">
                <div className="text-sm text-muted font-medium leading-relaxed space-y-1">
                  <p className="font-black text-foreground">1. امسح الكود بتطبيق المصادقة</p>
                  <p>افتح التطبيق، اختر «إضافة حساب»، ثم امسح مربع QR.</p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-muted">أو أدخل هذا المفتاح يدوياً:</p>
                  <div className="flex items-center gap-2">
                    <code
                      className="flex-1 text-xs font-mono font-bold bg-surface-hover border border-border-ui rounded-xl px-3 py-2 break-all"
                      dir="ltr"
                    >
                      {setupData.secret}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(setupData.secret, "secret")}
                      className="p-2.5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
                      aria-label="نسخ المفتاح"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  {copied === "secret" && <p className="text-[11px] font-bold text-success-600">تم نسخ المفتاح</p>}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-muted ms-1">2. أدخل الكود الظاهر في التطبيق لتأكيد التفعيل</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                className="field-input font-mono text-center text-lg tracking-[0.4em]"
                dir="ltr"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setSetupData(null);
                  setCode("");
                  setError("");
                }}
                className="px-5 py-2.5 rounded-xl text-sm font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy || code.length !== 6}
                className="inline-flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md transition-all disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{busy ? "جاري التأكيد..." : "تأكيد وتفعيل"}</span>
              </button>
            </div>
          </form>
        ) : manageMode !== "idle" ? (
          <form onSubmit={submitManage} className="space-y-4">
            <div className="p-4 rounded-xl bg-warning-50/60 dark:bg-warning-500/5 border border-warning-200 dark:border-warning-500/20 text-xs font-bold text-warning-700 dark:text-warning-300 leading-relaxed">
              {manageMode === "disable"
                ? "لتعطيل التحقق بخطوتين، أدخل كلمة مرورك الحالية وكوداً من التطبيق أو كوداً احتياطياً."
                : "لتوليد أكواد احتياطية جديدة، أدخل كلمة مرورك الحالية وكوداً من التطبيق أو كوداً احتياطياً. الأكواد القديمة ستتوقف فوراً."}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted ms-1">كلمة المرور الحالية</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="field-input font-sans"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted ms-1">كود التحقق أو الكود الاحتياطي</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  autoComplete="one-time-code"
                  placeholder="000000"
                  className="field-input font-mono text-center tracking-[0.2em]"
                  dir="ltr"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setManageMode("idle");
                  setPassword("");
                  setCode("");
                  setError("");
                }}
                className="px-5 py-2.5 rounded-xl text-sm font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`inline-flex items-center gap-2 text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md transition-all disabled:opacity-50 ${
                  manageMode === "disable" ? "bg-danger-600 hover:bg-danger-700" : "bg-primary-600 hover:bg-primary-700"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{busy ? "جاري التنفيذ..." : manageMode === "disable" ? "تعطيل التحقق بخطوتين" : "توليد أكواد جديدة"}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
              <span className="inline-flex items-center gap-2 text-success-700 dark:text-success-400 font-bold">
                <ShieldCheck className="w-4 h-4" />
                التحقق بخطوتين مفعّل على هذا الحساب
              </span>
              {status.enabledAt && (
                <span className="text-xs text-muted">
                  منذ {new Date(status.enabledAt).toLocaleDateString("ar-EG")}
                </span>
              )}
              <span className="text-xs text-muted">
                الأكواد الاحتياطية المتبقية: <strong className="font-mono">{status.backupCodesRemaining}</strong>
              </span>
            </div>

            {status.backupCodesRemaining <= 2 && (
              <div className="p-4 rounded-xl bg-warning-50/60 dark:bg-warning-500/5 border border-warning-200 dark:border-warning-500/20 text-xs font-bold text-warning-700 dark:text-warning-300">
                عدد الأكواد الاحتياطية منخفض. ولّد مجموعة جديدة الآن لتجنب فقدان الوصول عند فقدان الهاتف.
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setManageMode("regenerate");
                  setError("");
                  setSuccess("");
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>توليد أكواد احتياطية جديدة</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setManageMode("disable");
                  setError("");
                  setSuccess("");
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border border-danger-200 dark:border-danger-500/20 text-danger-600 dark:text-danger-400 bg-danger-50/60 dark:bg-danger-500/5 hover:bg-danger-50 transition-colors"
              >
                <AlertCircle className="w-4 h-4" />
                <span>تعطيل التحقق بخطوتين</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
