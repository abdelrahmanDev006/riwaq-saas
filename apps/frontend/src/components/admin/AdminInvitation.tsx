"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import api from "../../lib/api";
import {
  adminSecurityError,
  registerAdminPasskey,
} from "../../lib/adminPasskeys";
import { RecoveryCodes } from "./AdminRecovery";
export default function AdminInvitation() {
  const [token, setToken] = useState(""),
    [invitation, setInvitation] = useState<{ email: string } | null>(null),
    [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [codes, setCodes] = useState<string[]>([]),
    [done, setDone] = useState(false);
  const capturedToken = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    const fragment = window.location.hash.slice(1);
    const value = capturedToken.current ?? (fragment.startsWith("token=")
      ? new URLSearchParams(fragment).get("token") || ""
      : fragment);
    capturedToken.current = value;
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setToken(value);
    if (!value) {
      setError("رابط الدعوة غير صالح.");
      return;
    }
    api
      .get(`/admin/invitations/${encodeURIComponent(value)}`)
      .then(({ data }) => {
        if (active) setInvitation(data);
      })
      .catch((e) => {
        if (active) setError(adminSecurityError(e));
      });
    return () => {
      active = false;
    };
  }, []);
  async function accept(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !invitation) return;
    setBusy(true);
    setError("");
    try {
      const base = `/admin/invitations/${encodeURIComponent(token)}`;
      const result = await registerAdminPasskey(
        `${base}/options`,
        `${base}/accept`,
        {},
        { password },
      );
      setPassword("");
      setCodes(result.recoveryCodes);
    } catch (e) {
      setError(adminSecurityError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main dir="rtl" className="mx-auto max-w-xl space-y-6 p-6 text-foreground">
      <h1 className="text-2xl font-bold">قبول دعوة الإدارة</h1>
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
          تم تفعيل حسابك.{" "}
          <Link className="underline" href="/admin">
            تسجيل الدخول بمفتاح المرور
          </Link>
        </p>
      ) : invitation ? (
        <form onSubmit={accept} className="space-y-4">
          <p>
            الدعوة مخصصة لـ <span dir="ltr">{invitation.email}</span>
          </p>
          <p>اختر كلمة مرور للاسترداد ثم سجّل مفتاح مرور على جهازك.</p>
          <label className="block">
            كلمة مرور جديدة
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-xl border border-border-ui bg-surface p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-primary-600 px-5 py-3 text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            {busy ? "جارٍ التحقق…" : "قبول الدعوة وإنشاء مفتاح المرور"}
          </button>
        </form>
      ) : !error ? (
        <p role="status">جارٍ التحقق من الدعوة…</p>
      ) : null}
    </main>
  );
}
