"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import api, { clearLocalSession } from "../../lib/api";
import {
  adminSecurityError,
  registerAdminPasskey,
} from "../../lib/adminPasskeys";
import { RecoveryCodes } from "./AdminRecovery";
type Passkey = {
  id: string;
  name: string;
  createdAt: string;
  lastUsedAt?: string | null;
};
type Session = { id: string; createdAt: string; expiresAt: string };
type Security = {
  enabled: boolean;
  passkeys: Passkey[];
  recoveryCodesRemaining: number;
};
export default function AdminSecurityPanel() {
  const [status, setStatus] = useState<Security | null>(null),
    [sessions, setSessions] = useState<Session[]>([]),
    [password, setPassword] = useState(""),
    [name, setName] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [codes, setCodes] = useState<string[]>([]),
    [requiresLogin, setRequiresLogin] = useState(false),
    [done, setDone] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword !== confirmPassword) { setError("كلمتا المرور غير متطابقتين."); return; }
    void action(async () => {
      const { data } = await api.post("/admin/security/password", { currentPassword, newPassword });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      if (data.requiresLogin) { clearLocalSession(true); setDone(true); }
    });
  }
  async function load() {
    const [security, active] = await Promise.all([
      api.get("/admin/security"),
      api.get("/admin/security/sessions"),
    ]);
    setStatus(security.data);
    setSessions(active.data.sessions);
  }
  useEffect(() => {
    load().catch((e) => setError(adminSecurityError(e)));
  }, []);
  async function action(run: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await run();
    } catch (e) {
      setError(adminSecurityError(e));
    } finally {
      setBusy(false);
    }
  }
  function register(event: React.FormEvent) {
    event.preventDefault();
    void action(async () => {
      const result = await registerAdminPasskey(
        "/admin/security/registration/options",
        "/admin/security/registration/verify",
        { password, name },
        { name },
      );
      setPassword("");
      setName("");
      setCodes(result.recoveryCodes);
      setRequiresLogin(Boolean(result.requiresLogin));
      if (result.requiresLogin) {
        clearLocalSession(true);
      } else await load();
    });
  }
  return (
    <div dir="rtl" className="mx-auto max-w-3xl space-y-6 text-foreground">
      <h1 className="text-2xl font-bold">أمان حسابي</h1>
      <p className="text-muted leading-7">تابع طريقة دخولك، غيّر كلمة المرور، وراجع مرات تسجيل الدخول المفتوحة لحسابك.</p>
      {error && <p role="alert">{error}</p>}
      {codes.length ? (
        <RecoveryCodes
          codes={codes}
          onSaved={() => {
            setCodes([]);
            if (requiresLogin) setDone(true);
          }}
        />
      ) : done ? (
        <p>
          تم إلغاء الجلسات السابقة.{" "}
          <Link
            href="/admin"
            prefetch={false}
            onClick={(event) => {
              event.preventDefault();
              // A fresh document resets the cached admin layout after all sessions are revoked.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.href = "/admin";
            }}
            className="underline"
          >
            تسجيل الدخول من جديد
          </Link>
        </p>
      ) : status ? (
        <>
          <section className="rounded-2xl border border-border-ui bg-surface p-6 space-y-3">
            <h2 className="text-xl font-bold">طريقة الدخول لحسابك</h2>
            <p>{status.enabled ? "الدخول بقفل الجهاز مفعّل لحسابك." : "حسابك لا يستخدم الدخول بالبصمة. يمكنك متابعة استخدام طريقة الدخول الحالية."}</p>
            <p className="text-sm text-muted leading-7">مفتاح المرور هو وسيلة دخول تستخدم بصمة الإصبع أو الوجه أو رمز قفل جهازك. الجهاز يتحقق من هويتك؛ المنصة لا تستقبل بصمتك أو صورة وجهك.</p>
          </section>
          <details open={status.enabled} className="space-y-4 rounded-2xl border border-border-ui p-6">
            <summary className="cursor-pointer text-lg font-bold">{status.enabled ? "إدارة أجهزة الدخول بالبصمة أو قفل الجهاز" : "إعداد الدخول بالبصمة أو قفل الجهاز (اختياري)"}</summary>
            <p>
              {status.enabled
                ? "مفتاح المرور مطلوب لتسجيل الدخول."
                : "هذا الإعداد يغيّر طريقة الدخول: بعد التفعيل ستحتاج قفل الجهاز بدل الدخول بكود البريد، وستنتهي جلساتك الحالية. لا تحتاج تفعيله لاستخدام حسابك الآن."}
            </p>
            <ul className="space-y-3">
              {status.passkeys.map((key) => (
                <li
                  key={key.id}
                  className="flex items-center justify-between gap-4"
                >
                  <span>
                    {key.name || "مفتاح مرور"}{" "}
                    <small>
                      {new Date(key.createdAt).toLocaleDateString("ar-EG-u-nu-latn")}
                    </small>
                  </span>
                  <button
                    disabled={busy || status.passkeys.length <= 1}
                    onClick={() =>
                      void action(async () => {
                        const { data } = await api.delete(
                          `/admin/security/passkeys/${encodeURIComponent(key.id)}`,
                        );
                        if (data.requiresLogin) {
                          clearLocalSession(true);
                          setDone(true);
                        } else await load();
                      })
                    }
                  >
                    حذف المفتاح
                  </button>
                </li>
              ))}
            </ul>
            {status.passkeys.length === 1 && (
              <p>أضف مفتاحًا بديلًا قبل حذف آخر مفتاح.</p>
            )}
            <form onSubmit={register} className="space-y-4">
              <label className="block">
                اسم الجهاز للتعرّف عليه لاحقًا
                <input
                  name="name"
                  placeholder="مثل: لابتوب المكتب"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                />
              </label>
              {!status.enabled && (
                <label className="block">
                  كلمة المرور الحالية
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  />
                </label>
              )}
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-primary-600 px-5 py-3 text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                {busy ? "جارٍ التحقق…" : "إضافة مفتاح مرور"}
              </button>
            </form>
          </details>
          {status.enabled && (
            <section className="space-y-4 rounded-2xl border border-border-ui p-6">
              <h2 className="text-xl font-bold">رموز الاسترداد</h2>
              <p>الرموز المتبقية: {status.recoveryCodesRemaining.toLocaleString("en-US")}</p>
              <button
                disabled={busy}
                onClick={() =>
                  void action(async () => {
                    const { data } = await api.post(
                      "/admin/security/recovery-codes",
                    );
                    setCodes(data.recoveryCodes);
                    setRequiresLogin(Boolean(data.requiresLogin));
                    if (data.requiresLogin) clearLocalSession(true);
                    else await load();
                  })
                }
              >
                إنشاء رموز جديدة وإلغاء القديمة والجلسات
              </button>
            </section>
          )}
          <section className="space-y-4 rounded-2xl border border-border-ui bg-surface p-6">
            <h2 className="text-xl font-bold">تغيير كلمة المرور</h2>
            <p>تغيير كلمة المرور يُلغي الجلسات الحالية.</p>
            <form onSubmit={changePassword} className="space-y-4">
              <label className="block">كلمة المرور الحالية<input name="currentPassword" type="password" autoComplete="current-password" required value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3"/></label>
              <label className="block">كلمة المرور الجديدة<input name="newPassword" type="password" autoComplete="new-password" minLength={12} required value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3"/></label>
              <label className="block">تأكيد كلمة المرور الجديدة<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} required value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3"/></label>
              <button type="submit" disabled={busy} className="rounded-xl bg-primary-600 px-5 py-3 text-white disabled:opacity-50">تغيير كلمة المرور</button>
            </form>
          </section>
          <section className="space-y-4 rounded-2xl border border-border-ui p-6">
            <h2 className="text-xl font-bold">مرات تسجيل الدخول المفتوحة</h2>
            <p className="text-sm text-muted">كل جلسة تعني تسجيل دخول مفتوحًا على متصفح، وقد يكون عندك أكثر من جلسة على نفس الجهاز. العدد الحالي: {sessions.length.toLocaleString("en-US")}</p>
            {sessions.length === 0 && <p>لا توجد جلسات مسجلة في هذه القائمة.</p>}
            <p>إلغاء جلسة يوقف تجديدها؛ قد يظل الوصول الحالي صالحًا حتى انتهاء مدته. إلغاء جميع الجلسات يوقف الوصول فورًا.</p>
            <ul className="space-y-3">
              {sessions.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border-ui p-4">
                  <span>
                    بدأت {new Date(session.createdAt).toLocaleString("ar-EG-u-nu-latn")} ·
                    تنتهي {new Date(session.expiresAt).toLocaleString("ar-EG-u-nu-latn")}
                  </span>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void action(async () => {
                        await api.delete(
                          `/admin/security/sessions/${encodeURIComponent(session.id)}`,
                        );
                        await load();
                      })
                    }
                  >
                    إيقاف تجديد هذا الدخول
                  </button>
                </li>
              ))}
            </ul>
            <button
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  await api.post("/admin/security/sessions/revoke-all");
                  clearLocalSession(true);
                  setDone(true);
                })
              }
            >
              تسجيل الخروج من كل الجلسات
            </button>
          </section>
        </>
      ) : !error ? (
        <p role="status">جارٍ تحميل إعدادات الأمان…</p>
      ) : null}
    </div>
  );
}
