"use client";
import { useEffect, useState } from "react";
import api from "../../lib/api";

const roles = { SUPPORT: "الدعم", ACADEMY: "إدارة الأكاديميات", FINANCE: "المالية", OWNER: "مالك المنصة" };
type Role = keyof typeof roles;
const roleHelp: Record<Role, string> = {
 SUPPORT: "متابعة تذاكر الدعم فقط، دون الوصول للمالية أو إعدادات المنصة.",
 ACADEMY: "إدارة الأكاديميات وحالتها وباقاتها، دون حذفها أو الوصول للمالية وفريق الإدارة.",
 FINANCE: "متابعة المدفوعات والاشتراكات والتقارير والاستهلاك، دون تعديل الأكاديميات أو الفريق.",
 OWNER: "صلاحيات كاملة، تشمل إعدادات المنصة وإدارة الفريق والمالية.",
};
const auditLabels: Record<string, string> = {
 ADMIN_TEAM_INVITE: "إنشاء دعوة لإداري", ADMIN_TEAM_INVITATION_ACCEPT: "قبول دعوة الإدارة",
 ADMIN_TEAM_UPDATE: "تعديل عضو في الفريق", ADMIN_TEAM_REMOVE: "إزالة عضو من الفريق",
 ADMIN_TEAM_REVOKE_SESSIONS: "إنهاء جلسات عضو", ADMIN_PASSWORD_CHANGED: "تغيير كلمة المرور",
 ADMIN_EMAIL_CHANGED: "تغيير بريد الإدارة", ADMIN_SESSION_REVOKED: "إيقاف تجديد جلسة",
 ADMIN_SESSIONS_REVOKED: "إنهاء جميع الجلسات", ADMIN_PASSKEY_ENROLLED: "تفعيل الدخول بقفل الجهاز",
 ADMIN_PASSKEY_ADDED: "إضافة جهاز للدخول", ADMIN_PASSKEY_REMOVED: "إزالة جهاز للدخول",
 ADMIN_PASSKEY_LOGIN: "دخول بقفل الجهاز", ADMIN_PASSKEY_CONFIRMATION: "تأكيد إجراء حساس",
 ADMIN_RECOVERY_STARTED: "بدء استعادة حساب", ADMIN_PASSKEY_RECOVERED: "استعادة الدخول بقفل الجهاز",
 ADMIN_RECOVERY_CODES_ROTATED: "تجديد رموز استعادة قفل الجهاز",
};
type Member = { id: string; email: string; firstName: string; lastName: string; platformAdminRole: Role | null; isSuspended: boolean; adminPasskeysEnabled: boolean };
const message = (e: unknown) => (e as { response?: { data?: { error?: string } } })?.response?.data?.error || "تعذر تنفيذ الطلب. حاول مرة أخرى.";
export default function AdminTeamPanel() {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState<Role>("SUPPORT");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [invitation, setInvitation] = useState("");
  const [entries, setEntries] = useState<Array<{ id: string; action: string; actorId: string | null; createdAt: string }>>([]);
  const load = async () => { const { data } = await api.get("/admin/team"); setMembers(data.members); };
  useEffect(() => { load().catch(e => setError(message(e))).finally(() => setLoading(false)); }, []);
  const change = async (member: Member, body: object) => {
    setBusy(true); setError("");
    try { await api.patch(`/admin/team/${member.id}`, body); await load(); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  const remove = async (member: Member) => {
    if (busy || !window.confirm(`إزالة ${member.email} من فريق الإدارة وإلغاء وصوله؟`)) return;
    setBusy(true); setError("");
    try { await api.delete(`/admin/team/${encodeURIComponent(member.id)}`); await load(); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  const invite = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return;
    setBusy(true); setError(""); setInvitation("");
    try { const { data } = await api.post("/admin/team/invitations", { email: email.trim(), firstName: firstName.trim(), lastName: lastName.trim(), platformAdminRole: role }); setInvitation(data.invitationUrl); await load(); }
    catch (e) { setError(message(e)); } finally { setBusy(false); }
  };
  return <section className="space-y-6" dir="rtl">
    <header><h1 className="text-2xl font-bold">فريق الإدارة</h1><p className="text-muted mt-2">أضف الأشخاص الذين يساعدونك، وحدد ما يستطيع كل شخص رؤيته وتعديله. لكل شخص حسابه الخاص.</p></header>
    {error && <p role="alert" className="text-danger-600 rounded-xl border p-3">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-border-ui p-4">{notice}</p>}
    <div className="grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-border-ui bg-surface p-5"><p className="text-sm text-muted">عدد أعضاء الإدارة</p><p className="mt-2 text-3xl font-bold tabular-nums">{loading ? "…" : members.length.toLocaleString("en-US")}</p></div><div className="rounded-2xl border border-border-ui bg-surface p-5"><p className="font-bold">حساب مستقل لكل شخص</p><p className="mt-2 text-sm text-muted leading-7">لا تشارك كلمة مرور حسابك. أنشئ دعوة واختر الصلاحية المناسبة للشخص.</p></div></div>
    <details className="rounded-2xl border border-border-ui bg-surface p-5"><summary className="cursor-pointer font-bold">إضافة شخص لفريق الإدارة</summary>
    <form onSubmit={invite} className="rounded-2xl border border-border-ui bg-surface p-5 space-y-4">
      <h2 className="font-bold text-lg">بيانات الشخص الجديد</h2><p className="text-sm text-muted leading-7">اكتب بياناته، اختر صلاحياته، ثم أرسل له رابط الدعوة بنفسك. سيختار كلمة مرور ويجهّز الدخول بقفل جهازه لتفعيل الحساب.</p>
      <div className="grid sm:grid-cols-2 gap-4">
        <div><label htmlFor="team-first">الاسم الأول</label><input id="team-first" required maxLength={80} value={firstName} onChange={e => setFirstName(e.target.value)} className="mt-1 w-full rounded-xl border p-3 bg-background" /></div>
        <div><label htmlFor="team-last">اسم العائلة</label><input id="team-last" required maxLength={80} value={lastName} onChange={e => setLastName(e.target.value)} className="mt-1 w-full rounded-xl border p-3 bg-background" /></div>
        <div><label htmlFor="team-email">البريد الشخصي للإداري</label><input id="team-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} dir="ltr" className="mt-1 w-full rounded-xl border p-3 bg-background" /></div>
        <div><label htmlFor="team-role">الصلاحية</label><select id="team-role" value={role} onChange={e => setRole(e.target.value as Role)} className="mt-1 w-full rounded-xl border p-3 bg-background">{Object.entries(roles).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></div>
      </div>
      <p className="rounded-xl bg-background p-4 text-sm leading-7" aria-live="polite">{roleHelp[role]}</p>
      <p className="text-sm text-muted">مالك المنصة يقدر يغيّر صلاحيات الفريق وكل إعدادات المنصة. اختار الصلاحية التي يحتاجها الشخص فقط.</p>
      <button disabled={busy} className="rounded-xl bg-primary-600 text-white px-5 py-3 disabled:opacity-50">{busy ? "جاري التنفيذ…" : "إنشاء دعوة"}</button>
      {invitation && <div data-invitation className="rounded-xl border p-4 space-y-2"><p>سلّم هذا الرابط للإداري شخصيًا. صالح لمدة 24 ساعة ويُستخدم مرة واحدة. احتفظ به بعيدًا عن الآخرين.</p><input aria-label="رابط الدعوة" readOnly value={invitation} dir="ltr" className="w-full rounded-lg border bg-background p-3" /><button type="button" onClick={() => navigator.clipboard.writeText(invitation).catch(() => setError("انسخ الرابط من الحقل يدويًا."))}>نسخ رابط الدعوة</button><button type="button" className="ms-4" onClick={() => setInvitation("")}>إخفاء الرابط</button></div>}
    </form></details>
    <div className="space-y-3"><h2 className="font-bold text-lg">أعضاء الفريق</h2>{loading && <p role="status">جاري تحميل أعضاء الفريق…</p>}{!loading && !error && members.length === 0 && <p className="text-muted">لا يوجد أعضاء لعرضهم حاليًا.</p>}{members.map(member => <article key={member.id} className="rounded-2xl border border-border-ui bg-surface p-4 space-y-3">
      <p className="font-bold">{member.firstName} {member.lastName}</p><p dir="ltr" className="break-all text-sm text-muted">{member.email}</p>
      <p className="text-sm font-bold">{roles[member.platformAdminRole || "OWNER"]}</p><p className="text-sm text-muted">{roleHelp[member.platformAdminRole || "OWNER"]}</p>
      <p className="text-sm">{member.isSuspended ? "الحساب موقوف أو لم يُفعّل بعد" : "الحساب نشط"} · {member.adminPasskeysEnabled ? "الدخول ببصمة أو قفل الجهاز مفعّل" : "الدخول بقفل الجهاز غير مفعّل"}</p>
      {!member.adminPasskeysEnabled && <p className="text-sm text-muted">لتغيير صلاحيات هذا الحساب يجب أن يفعّل صاحبه الدخول بقفل الجهاز من صفحة أمان حسابه أولًا.</p>}
      <details className="border-t border-border-ui pt-3"><summary className="cursor-pointer font-bold text-sm">إدارة صلاحيات هذا الشخص</summary><div className="mt-4 flex flex-wrap gap-3"><select aria-label={`صلاحية ${member.email}`} value={member.platformAdminRole || "OWNER"} disabled={busy || !member.adminPasskeysEnabled} onChange={e => change(member, { platformAdminRole: e.target.value })} className="rounded-xl border bg-background p-3">{Object.entries(roles).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select>
      <button disabled={busy || !member.adminPasskeysEnabled} onClick={() => change(member, { isSuspended: !member.isSuspended })} className="rounded-xl border px-4 py-2 disabled:opacity-50">{member.isSuspended ? "تفعيل الحساب" : "إيقاف الحساب"}</button>
      <button disabled={busy} onClick={async () => { setBusy(true); try { await api.post(`/admin/team/${member.id}/revoke-sessions`); setNotice(`تم إنهاء جلسات ${member.firstName} ${member.lastName}.`); } catch (e) { setError(message(e)); } finally { setBusy(false); } }} className="rounded-xl border px-4 py-2">إنهاء جلساته</button><button disabled={busy} onClick={() => remove(member)} className="rounded-xl border border-danger-500/30 text-danger-600 px-4 py-2 disabled:opacity-50">إزالة من الفريق</button></div></details>
    </article>)}</div>
    <button disabled={busy} className="rounded-xl border p-3" onClick={async () => { try { const { data } = await api.get("/admin/audit"); setEntries(data.entries); } catch (e) { setError(message(e)); } }}>عرض آخر عمليات الإدارة</button>
    {entries.length > 0 && <div className="overflow-x-auto rounded-xl border"><table className="w-full text-sm"><thead><tr><th className="p-3">الوقت</th><th>الإجراء</th><th>الإداري</th></tr></thead><tbody>{entries.map(entry => <tr key={entry.id}><td className="p-3">{new Date(entry.createdAt).toLocaleString("ar-EG-u-nu-latn")}</td><td className="p-3">{auditLabels[entry.action] || "عملية إدارية"}<details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">المرجع التقني</summary><bdi>{entry.action}</bdi></details></td><td className="p-3">{members.find(member => member.id === entry.actorId)?.email || "غير متاح"}</td></tr>)}</tbody></table></div>}
  </section>;
}
