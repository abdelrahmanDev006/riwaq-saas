"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import api, { clearLocalSession } from "../../lib/api";

type Session = { id: string; createdAt: string; expiresAt: string };

const adminSecurityError = (error: unknown): string =>
  (error as { response?: { data?: { error?: string } } })?.response?.data?.error ||
  "تعذر تنفيذ الطلب. حاول مرة أخرى.";

export default function AdminSecurityPanel() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }
    void action(async () => {
      const { data } = await api.post("/admin/security/password", {
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      if (data.requiresLogin) {
        clearLocalSession(true);
        setDone(true);
      }
    });
  }

  async function load() {
    const active = await api.get("/admin/security/sessions");
    setSessions(active.data.sessions || []);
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

  return (
    <div dir="rtl" className="mx-auto max-w-3xl space-y-6 text-foreground">
      <h1 className="text-2xl font-bold">أمان حساب الإدارة والجلسات</h1>
      {error && <p role="alert" className="text-danger-600 rounded-xl border p-3">{error}</p>}
      {done ? (
        <p className="rounded-xl border p-4 bg-surface">
          تم إلغاء الجلسات السابقة.{" "}
          <Link
            href="/admin"
            prefetch={false}
            onClick={(event) => {
              event.preventDefault();
              window.location.href = "/admin";
            }}
            className="underline font-bold text-primary-600"
          >
            تسجيل الدخول
          </Link>
        </p>
      ) : (
        <>
          <section className="space-y-4 rounded-2xl border border-border-ui bg-surface p-6">
            <h2 className="text-xl font-bold">كلمة المرور</h2>
            <p className="text-sm text-muted">تغيير كلمة المرور يُلغي الجلسات الحالية.</p>
            <form onSubmit={changePassword} className="space-y-4">
              <label className="block text-xs font-bold">
                كلمة المرور الحالية
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-ui bg-background p-3 text-sm"
                />
              </label>
              <label className="block text-xs font-bold">
                كلمة المرور الجديدة
                <input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-ui bg-background p-3 text-sm"
                />
              </label>
              <label className="block text-xs font-bold">
                تأكيد كلمة المرور الجديدة
                <input
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-ui bg-background p-3 text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-primary-600 px-5 py-3 text-white text-xs font-black disabled:opacity-50 cursor-pointer"
              >
                {busy ? "جاري التحديث..." : "تغيير كلمة المرور"}
              </button>
            </form>
          </section>

          <section className="space-y-4 rounded-2xl border border-border-ui bg-surface p-6">
            <h2 className="text-xl font-bold">الجلسات النشطة</h2>
            <p className="text-sm text-muted">
              إلغاء جلسة يوقف تجديدها؛ قد يظل الوصول الحالي صالحًا حتى انتهاء مدته. إلغاء جميع الجلسات يوقف الوصول فورًا.
            </p>
            <ul className="space-y-3">
              {sessions.map((session) => (
                <li key={session.id} className="flex justify-between items-center gap-4 p-3 rounded-xl border border-border-ui/60 bg-background text-xs">
                  <span>
                    بدأت {new Date(session.createdAt).toLocaleString("ar-EG")} · تنتهي{" "}
                    {new Date(session.expiresAt).toLocaleString("ar-EG")}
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
                    className="px-3 py-1.5 rounded-lg border border-border-ui hover:bg-surface-hover text-muted hover:text-foreground transition-colors cursor-pointer"
                  >
                    إيقاف تجديد الجلسة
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
              className="px-4 py-2 rounded-xl border border-danger-500/30 text-danger-600 hover:bg-danger-500/10 text-xs font-bold transition-colors cursor-pointer"
            >
              إلغاء جميع الجلسات
            </button>
          </section>
        </>
      )}
    </div>
  );
}
