"use client";
import Link from "next/link";
import { useState } from "react";
import {
  adminSecurityError,
  registerAdminPasskey,
} from "../../lib/adminPasskeys";

export function RecoveryCodes({
  codes,
  onSaved,
}: {
  codes: string[];
  onSaved: () => void;
}) {
  return (
    <section
      aria-label="رموز الاسترداد"
      className="space-y-4 rounded-2xl border border-border-ui bg-surface p-6"
    >
      <h2 className="text-xl font-bold">احفظ رموز الاسترداد الآن</h2>
      <p>
        تظهر هذه الرموز مرة واحدة. احتفظ بها في مكان آمن؛ كل رمز صالح لاستخدام
        واحد.
      </p>
      <ul dir="ltr" className="grid gap-2 font-mono">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onSaved}
        className="rounded-xl bg-primary-600 px-5 py-3 text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        لقد حفظتها
      </button>
    </section>
  );
}
export default function AdminRecovery() {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [code, setCode] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [codes, setCodes] = useState<string[]>([]),
    [done, setDone] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await registerAdminPasskey(
        "/admin/passkeys/recovery/options",
        "/admin/passkeys/recovery/verify",
        { email: email.trim(), password, code: code.trim() },
      );
      setCodes(result.recoveryCodes);
      setPassword("");
      setCode("");
    } catch (e) {
      setError(adminSecurityError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main dir="rtl" className="mx-auto max-w-xl space-y-6 p-6 text-foreground">
      <h1 className="text-2xl font-bold">استرداد حساب الإدارة</h1>
      {error && <p role="alert">{error}</p>}
      {codes.length ? (
        <RecoveryCodes
          codes={codes}
          onSaved={() => {
            setCodes([]);
            setDone(true);
          }}
        />
      ) : done ? (
        <p>
          تم استبدال مفتاح المرور وإلغاء الجلسات السابقة.{" "}
          <Link href="/admin" className="underline">
            تسجيل الدخول
          </Link>
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p>
            استخدم كلمة المرور ورمز استرداد لإنشاء مفتاح مرور جديد. ستُلغى
            المفاتيح والجلسات السابقة بعد التحقق.
          </p>
          <label className="block">
            البريد الإلكتروني
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            />
          </label>
          <label className="block">
            كلمة المرور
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
          <label className="block">
            رمز الاسترداد
            <input
              name="code"
              autoComplete="off"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            />
          </label>
          <button
            disabled={busy}
            type="submit"
            className="rounded-xl bg-primary-600 px-5 py-3 text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            {busy ? "جارٍ التحقق…" : "إنشاء مفتاح مرور بديل"}
          </button>
        </form>
      )}
    </main>
  );
}
