"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Plus, Users } from "lucide-react";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import PageHeader from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import { MetricStrip } from "@/components/ui/MetricStrip";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";

interface Instructor {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  permissions?: string[];
  isSuspended: boolean;
}

const permissions = [
  { key: "manage_courses", label: "الكورسات", description: "إضافة وتعديل الكورسات والوحدات والدروس." },
  { key: "manage_quizzes", label: "الاختبارات", description: "إعداد الاختبارات ومراجعة الإجابات وتصحيح المقالي." },
  { key: "manage_payments", label: "إيصالات الدفع", description: "مراجعة إيصالات الطلاب وقبولها أو رفضها." },
  { key: "view_students", label: "بيانات الطلاب", description: "الاطّلاع على بيانات الطلاب وتقدّمهم." },
  { key: "manage_coupons", label: "كوبونات الخصم", description: "إنشاء الأكواد وتفعيلها أو إيقافها." },
  { key: "manage_support", label: "دعم الطلاب", description: "عرض تذاكر الطلاب والرد عليها داخل الأكاديمية." },
];

const allPermissions = permissions.map(({ key }) => key);
const number = new Intl.NumberFormat("en-US");
const initialForm = { firstName: "", lastName: "", email: "", phone: "", password: "", isSuspended: false, permissions: allPermissions };

function errorMessage(error: unknown, fallback: string) {
  return isAxiosError<{ error?: string }>(error) ? error.response?.data?.error ?? fallback : fallback;
}

export default function InstructorsPage() {
  const [team, setTeam] = useState<Instructor[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed" | "forbidden" | "plan">("loading");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [editor, setEditor] = useState<{ member: Instructor | null } | null>(null);
  const [form, setForm] = useState(initialForm);
  const [deleting, setDeleting] = useState<Instructor | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTeam = useCallback(async (signal?: AbortSignal) => {
    setLoadState("loading");
    try {
      const { data } = await api.get<{ instructors: Instructor[]; isAllowed?: boolean }>("/tenant/instructors", { signal });
      if (signal?.aborted) return;
      setTeam(data.instructors);
      setLoadState(data.isAllowed === false ? "plan" : "ready");
    } catch (error) {
      if (signal?.aborted) return;
      const response = isAxiosError<{ code?: string; error?: string }>(error) ? error.response : undefined;
      if (response?.status === 403) {
        setLoadState(response.data?.code === "FEATURE_LOCKED" || response.data?.error?.includes("BASIC") ? "plan" : "forbidden");
      } else {
        setLoadState("failed");
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadTeam(controller.signal);
    return () => controller.abort();
  }, [loadTeam]);

  function openEditor(member: Instructor | null) {
    setFormError("");
    setEditor({ member });
    setForm(member ? {
      firstName: member.firstName, lastName: member.lastName, email: member.email, phone: member.phone ?? "",
      password: "", isSuspended: member.isSuspended, permissions: member.permissions ?? allPermissions,
    } : initialForm);
  }

  const closeEditor = useCallback(() => { if (!busy) setEditor(null); }, [busy]);
  const closeDelete = useCallback(() => { if (!busy) setDeleting(null); }, [busy]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || busy) return;
    setBusy(true);
    setFormError("");
    try {
      if (editor.member) {
        const id = editor.member.id;
        const { data } = await api.put<{ instructor: Instructor }>(`/tenant/instructors/${id}`, {
          firstName: form.firstName, lastName: form.lastName, phone: form.phone || null,
          isSuspended: form.isSuspended, permissions: form.permissions,
          ...(form.password.trim() ? { password: form.password } : {}),
        });
        setTeam((items) => items.map((item) => item.id === id ? data.instructor : item));
        setNotice("تم حفظ بيانات المساعد وصلاحياته.");
      } else {
        const { data } = await api.post<{ instructor: Instructor }>("/tenant/instructors", form);
        setTeam((items) => [data.instructor, ...items]);
        setQuery("");
        setStatus("all");
        setNotice("تم إضافة المدرّس المساعد.");
      }
      setEditor(null);
    } catch (error) {
      setFormError(errorMessage(error, "تعذّر حفظ بيانات المدرّس المساعد."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting || busy) return;
    const id = deleting.id;
    setBusy(true);
    setFormError("");
    try {
      await api.delete(`/tenant/instructors/${id}`);
      setTeam((items) => items.filter((item) => item.id !== id));
      setDeleting(null);
      setNotice("تم حذف المدرّس المساعد.");
    } catch (error) {
      setFormError(errorMessage(error, "تعذّر حذف المدرّس المساعد."));
    } finally {
      setBusy(false);
    }
  }

  const filtered = team.filter((member) => {
    const term = query.trim().toLowerCase();
    const matches = [`${member.firstName} ${member.lastName}`, member.email, member.phone ?? ""].some((value) => value.toLowerCase().includes(term));
    return matches && (status === "all" || (status === "suspended") === member.isSuspended);
  });
  const activeCount = team.filter(({ isSuspended }) => !isSuspended).length;

  if (loadState === "plan") {
    return <PlanLockScreen title="المدرّسون المساعدون" description="ضيف مساعد لفريق الأكاديمية وحدّد صلاحياته." planLabel="BASIC" />;
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="المدرّسون المساعدون"
        description="ضيف أعضاء لفريق الأكاديمية وحدّد لكل واحد يقدر يعمل إيه."
        actions={loadState === "ready" && <Button onClick={() => openEditor(null)}><Plus aria-hidden="true" className="size-4" /> إضافة مساعد</Button>}
      />
      {notice && <Alert variant="success" role="status">{notice}</Alert>}
      {loadState === "loading" && <p role="status" className="text-sm text-muted">جاري تحميل فريق الأكاديمية…</p>}
      {loadState === "forbidden" && <Alert variant="info">إدارة المدرّسين المساعدين متاحة لصاحب الأكاديمية.</Alert>}
      {loadState === "failed" && <Alert variant="error">تعذّر تحميل فريق الأكاديمية. <Button variant="outline" size="sm" className="ms-2" onClick={() => void loadTeam()}>حاول تاني</Button></Alert>}

      {loadState === "ready" && <>
        <MetricStrip columns={3} ariaLabel="حالة فريق الأكاديمية" items={[
          { label: "إجمالي المساعدين", value: number.format(team.length) },
          { label: "حسابات نشطة", value: number.format(activeCount) },
          { label: "حسابات موقوفة", value: number.format(team.length - activeCount) },
        ]} />
        {team.length ? (
          <section aria-labelledby="instructors-list-title" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="instructors-list-title" className="text-xl font-black text-foreground">فريق الأكاديمية</h2>
              <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
                <Input label="ابحث عن مساعد" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="الاسم أو البريد أو الهاتف" className="min-w-0 flex-1" />
                <Select label="حالة الحساب" value={status} onChange={(e) => setStatus(e.target.value)} options={[
                  { value: "all", label: "كل الحالات" }, { value: "active", label: "نشط" }, { value: "suspended", label: "موقوف" },
                ]} />
              </div>
            </div>
            <DataTableShell label="قائمة المدرّسين المساعدين" minWidth="w-full min-w-0" className="rounded-xl border bg-surface">
              {filtered.length ? (
                <ul className="divide-y divide-border-ui">
                  {filtered.map((member) => {
                    const name = `${member.firstName} ${member.lastName}`;
                    const allowed = permissions.filter(({ key }) => (member.permissions ?? allPermissions).includes(key));
                    return (
                      <li key={member.id} className="grid gap-4 p-4 md:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-center">
                        <div className="flex min-w-0 gap-3">
                          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-500/10 font-black text-primary-600">{member.firstName[0] ?? "م"}</span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2"><h3 className="break-words font-black text-foreground">{name}</h3><Badge variant={member.isSuspended ? "default" : "success"}>{member.isSuspended ? "موقوف" : "نشط"}</Badge></div>
                            <p className="text-sm text-muted [overflow-wrap:anywhere]"><bdi>{member.email}</bdi></p>
                            {member.phone && <p className="text-sm text-muted"><bdi>{member.phone}</bdi></p>}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-muted">الصلاحيات</p>
                          <div className="flex flex-wrap gap-1.5">
                            {allowed.length ? allowed.map(({ key, label }) => <Badge key={key} variant="default">{label}</Badge>) : <span className="text-sm text-muted">من غير صلاحيات إضافية</span>}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" className="min-h-11 xl:min-h-8" aria-label={`تعديل ${name}`} onClick={() => openEditor(member)}>تعديل</Button>
                          <Button variant="ghost" size="sm" className="min-h-11 xl:min-h-8" aria-label={`حذف ${name}`} onClick={() => { setFormError(""); setDeleting(member); }}>حذف</Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : <EmptyState title="مفيش نتائج مطابقة" action={<Button variant="outline" size="sm" onClick={() => { setQuery(""); setStatus("all"); }}>امسح البحث والفلاتر</Button>} />}
            </DataTableShell>
          </section>
        ) : <EmptyState title="لسه مفيش مدرسين مساعدين" description="لما تضيف مساعد هيظهر هنا مع حالة حسابه وصلاحياته." icon={<Users className="size-8" />} />}
      </>}

      <Modal open={Boolean(editor)} onClose={closeEditor} size="lg" title={editor?.member ? "تعديل المدرّس المساعد" : "إضافة مدرس مساعد"} className="max-h-[90dvh] overflow-y-auto">
        <form className="space-y-5" onSubmit={save}>
          {formError && <Alert variant="error">{formError}</Alert>}
          <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-3 font-black text-foreground">بيانات الحساب</legend>
            <Input label="الاسم الأول" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            <Input label="اسم العائلة" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            <Input label="البريد الإلكتروني" type="email" dir="ltr" required readOnly={Boolean(editor?.member)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input label="رقم الهاتف (اختياري)" type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label={editor?.member ? "كلمة مرور جديدة (اختياري)" : "كلمة المرور"} type="password" dir="ltr" autoComplete="new-password" required={!editor?.member} minLength={8} hint="8 حروف على الأقل" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="sm:col-span-2" />
          </fieldset>

          <fieldset disabled={busy} className="space-y-2 border-t border-border-ui pt-4">
            <legend className="pe-3 font-black text-foreground">الصلاحيات</legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm text-muted">{number.format(permissions.filter(({ key }) => form.permissions.includes(key)).length)} صلاحيات محددة</span>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, permissions: allPermissions })}>حدد الكل</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, permissions: [] })}>امسح التحديد</Button>
              </div>
            </div>
            {permissions.map(({ key, label, description }) => (
              <label key={key} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border-ui p-3 hover:bg-surface-hover">
                <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary-600" checked={form.permissions.includes(key)}
                  onChange={(e) => setForm({ ...form, permissions: e.target.checked ? [...form.permissions, key] : form.permissions.filter((value) => value !== key) })} />
                <span><span className="block text-sm font-bold">{label}</span><span className="block text-sm text-muted">{description}</span></span>
              </label>
            ))}
          </fieldset>

          {editor?.member && (
            <Select label="حالة الحساب" disabled={busy} value={form.isSuspended ? "suspended" : "active"}
              onChange={(e) => setForm({ ...form, isSuspended: e.target.value === "suspended" })}
              options={[{ value: "active", label: "نشط" }, { value: "suspended", label: "موقوف" }]} />
          )}
          <div className="flex flex-wrap justify-end gap-2 border-t border-border-ui pt-4">
            <Button type="button" variant="outline" onClick={closeEditor} disabled={busy}>إلغاء</Button>
            <Button type="submit" isLoading={busy}>{editor?.member ? "احفظ التعديلات" : "إضافة المساعد"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deleting)} onClose={closeDelete} size="sm" title="حذف المدرّس المساعد" description={deleting ? `هيتم حذف الحساب الخاص بـ ${deleting.firstName} ${deleting.lastName} من فريق الأكاديمية.` : undefined}>
        {formError && <Alert variant="error">{formError}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={closeDelete}>إلغاء</Button>
          <Button variant="danger" onClick={() => void remove()} isLoading={busy}>تأكيد الحذف</Button>
        </div>
      </Modal>
    </div>
  );
}
