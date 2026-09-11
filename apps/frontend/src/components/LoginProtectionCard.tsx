"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Copy, KeyRound, Mail } from "lucide-react";
import api from "@/lib/api";

interface ProtectionStatus {
  enabled: boolean;
  method: string;
  email: string;
  backupCodesRemaining: number;
}

export default function LoginProtectionCard() {
  const [status, setStatus] = useState<ProtectionStatus | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [newCodes, setNewCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const loadStatus = () => {
    api
      .get("/admin/2fa/status")
      .then((res) => setStatus(res.data))
      .catch((err) => setError(err.response?.data?.error || "تعذر تحميل حالة الحماية."));
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.post("/admin/2fa/backup-codes", { password });
      setNewCodes(res.data.backupCodes || []);
      setShowPasswordPrompt(false);
      setPassword("");
      setSuccess("تم توليد أكواد احتياطية جديدة. الأكواد السابقة لم تعد صالحة.");
      loadStatus();
    } catch (err: any) {
      setError(err.response?.data?.error || "تعذر توليد الأكواد. تأكد من كلمة المرور.");
    } finally {
      setBusy(false);
    }
  };

  const copyCodes = async () => {
    try {
      await navigator.clipboard.writeText(newCodes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("تعذر النسخ تلقائياً. انسخ الأكواد يدوياً.");
    }
  };

  return (
    <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden shadow-sm">
      <div className="px-6 py-4 border-b border-border-ui/60 flex items-center gap-3 bg-surface-hover/30">
        <div className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
          <Mail className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <h2 className="text-base font-black text-foreground">حماية الدخول بكود البريد الإلكتروني</h2>
          <p className="text-xs text-muted font-medium">
            حماية إضافية لحساب مدير النظام: كود مكوّن من 6 أرقام يُرسل لبريدك عند كل تسجيل دخول.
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
            {status.enabled ? "مفعّلة" : "غير مفعّلة"}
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

        {!status ? (
          <div className="h-10 w-48 bg-surface-hover/70 rounded-xl animate-pulse" />
        ) : status.enabled ? (
          <div className="flex items-start gap-3 text-sm text-muted font-medium leading-relaxed">
            <CheckCircle2 className="w-5 h-5 text-success-600 dark:text-success-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-foreground">الحماية مفعّلة على هذا الحساب</p>
              <p className="mt-1">
                الكود يُرسل إلى <span className="font-mono" dir="ltr">{status.email}</span> عند كل تسجيل دخول، وصالح لمدة 10 دقائق.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 text-sm text-muted font-medium leading-relaxed">
            <AlertCircle className="w-5 h-5 text-warning-600 dark:text-warning-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-black text-foreground">الحماية غير مفعّلة حالياً</p>
              <p className="mt-1">
                لتفعيلها يتم ضبط <span className="font-mono text-xs" dir="ltr">REQUIRE_2FA_FOR_SUPER_ADMIN=true</span> على السيرفر وإعادة تشغيل الباك إند.
              </p>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-border-ui/60 space-y-4">
          <div className="flex items-start gap-3 text-xs text-muted font-medium leading-relaxed">
            <KeyRound className="w-4 h-4 text-primary-600 dark:text-primary-400 shrink-0 mt-0.5" />
            <span>
              الأكواد الاحتياطية تسمح بالدخول لو تعذّر وصول كود البريد، وكل كود يُستخدم مرة واحدة.
              {status && (
                <> المتبقي حالياً: <strong className="font-mono">{status.backupCodesRemaining}</strong> من 8.</>
              )}
              {" "}يُنصح بتوليدها وحفظها <strong>قبل</strong> تفعيل الحماية.
            </span>
          </div>

          {newCodes.length > 0 ? (
            <div className="rounded-2xl border-2 border-warning-300 dark:border-warning-500/30 bg-warning-50/60 dark:bg-warning-500/5 p-5 space-y-4">
              <p className="text-xs font-black text-foreground">
                اكتب هذه الأكواد واحفظها في مكان آمن الآن — لن تظهر مرة أخرى.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {newCodes.map((backupCode) => (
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
                  onClick={copyCodes}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copied ? "تم النسخ" : "نسخ كل الأكواد"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewCodes([]);
                    setSuccess("");
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-primary-600 hover:bg-primary-700 text-white transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>لقد حفظتها في مكان آمن</span>
                </button>
              </div>
            </div>
          ) : showPasswordPrompt ? (
            <form onSubmit={handleGenerate} className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted ms-1">كلمة المرور الحالية لتأكيد الهوية</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
                    setShowPasswordPrompt(false);
                    setPassword("");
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
                  <KeyRound className="w-4 h-4" />
                  <span>{busy ? "جاري التوليد..." : "توليد الأكواد"}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordPrompt(true);
                  setError("");
                  setSuccess("");
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>{status && status.backupCodesRemaining > 0 ? "توليد أكواد احتياطية جديدة" : "توليد الأكواد الاحتياطية"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
