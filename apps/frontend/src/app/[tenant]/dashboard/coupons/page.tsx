"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Copy, Plus, Search, Ticket } from "lucide-react";
import Link from "next/link";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import PlanLockScreen from "@/components/PlanLockScreen";
import PageHeader from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import Alert from "@/components/ui/Alert";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import Select from "@/components/ui/Select";

interface NamedItem { id: string; title: string }
interface CouponScope {
  course?: NamedItem | null;
  module?: NamedItem | null;
  lesson?: NamedItem | null;
}
interface Coupon extends CouponScope {
  id: string;
  code: string;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number | string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}
interface CouponUse extends CouponScope {
  id: string;
  createdAt: string;
  status: string;
  student?: { id: string; firstName: string; lastName: string; email?: string; phone?: string; studentCode?: string } | null;
}
interface CourseDetail {
  modules?: (NamedItem & {
    price?: string | number | null;
    isIndependentlyPurchasable?: boolean;
    lessons?: (NamedItem & { price?: string | number | null })[];
  })[];
}

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "medium" });
const pageLimit = 20;
const initialForm = { code: "", discountType: "PERCENTAGE" as Coupon["discountType"], discountValue: "", maxUses: "100", expiry: "", courseId: "", target: "" };

function scopeLabel({ course, module, lesson }: CouponScope) {
  if (lesson) return `حصة ${lesson.title}`;
  if (module) return `وحدة ${module.title}`;
  return course?.title ?? "كل الكورسات";
}

function couponStatus(coupon: Coupon) {
  if (!coupon.isActive) return { label: "موقوف", variant: "default" } as const;
  if (coupon.expiresAt && Date.parse(coupon.expiresAt) < Date.now()) return { label: "منتهي", variant: "warning" } as const;
  if (coupon.usedCount >= coupon.maxUses) return { label: "استُخدم بالكامل", variant: "warning" } as const;
  return { label: "متاح للاستخدام", variant: "success" } as const;
}

function generateCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => alphabet[n % alphabet.length]).join("");
}

function errorMessage(error: unknown, fallback: string) {
  return isAxiosError<{ error?: string }>(error) ? error.response?.data?.error ?? fallback : fallback;
}

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: pageLimit, total: 0 });
  const [request, setRequest] = useState({ page: 1, q: "", refresh: 0 });
  const [query, setQuery] = useState("");
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed" | "forbidden" | "plan">("loading");
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [courses, setCourses] = useState<NamedItem[]>([]);
  const [courseState, setCourseState] = useState<"loading" | "ready" | "failed">("loading");
  const [targets, setTargets] = useState<{ value: string; label: string }[]>([]);
  const [targetState, setTargetState] = useState<"loading" | "ready" | "failed">("ready");
  const [deleting, setDeleting] = useState<Coupon | null>(null);
  const [usageCoupon, setUsageCoupon] = useState<Coupon | null>(null);
  const [usages, setUsages] = useState<CouponUse[] | null>(null);
  const [usageError, setUsageError] = useState("");
  const [usageRetry, setUsageRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; variant: "error" | "success" } | null>(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(request.page), limit: String(pageLimit), q: request.q });
    api.get<{ coupons: Coupon[]; meta: typeof meta }>(`/coupons?${params}`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setCoupons(data.coupons);
        setMeta(data.meta);
        setLoadState("ready");
      }).catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const response = isAxiosError<{ error?: string; requiredPlan?: string }>(error) ? error.response : undefined;
        if (response?.status === 403) {
          setLoadState(response.data?.requiredPlan === "BASIC" || /الأساسية|BASIC/.test(response.data?.error ?? "") ? "plan" : "forbidden");
        } else setLoadState("failed");
      });
    return () => controller.abort();
  }, [request]);

  useEffect(() => {
    if (!editorOpen) return;
    const controller = new AbortController();
    async function loadCourses() {
      const cfg = { signal: controller.signal };
      try {
        const { data } = await api.get<{ courses: NamedItem[]; meta?: { totalPages: number } }>("/courses?page=1&limit=100", cfg);
        const choices = [...data.courses];
        for (let page = 2; page <= (data.meta?.totalPages ?? 1) && !controller.signal.aborted; page++) {
          const next = await api.get<{ courses: NamedItem[] }>(`/courses?page=${page}&limit=100`, cfg);
          choices.push(...next.data.courses);
        }
        if (!controller.signal.aborted) { setCourses(choices); setCourseState("ready"); }
      } catch {
        if (!controller.signal.aborted) setCourseState("failed");
      }
    }
    void loadCourses();
    return () => controller.abort();
  }, [editorOpen]);

  useEffect(() => {
    if (!editorOpen || !form.courseId) return;
    const controller = new AbortController();
    api.get<{ course: CourseDetail }>(`/courses/${form.courseId}`, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const modules = data.course.modules ?? [];
      setTargets(modules.flatMap((module) => [
        ...(module.isIndependentlyPurchasable ? [{ value: `module:${module.id}`, label: `وحدة ${module.title}` }] : []),
        ...(module.lessons ?? []).filter((lesson) => Number(lesson.price) > 0)
          .map((lesson) => ({ value: `lesson:${lesson.id}`, label: `حصة ${lesson.title}` })),
      ]));
      setTargetState("ready");
    }).catch(() => { if (!controller.signal.aborted) setTargetState("failed"); });
    return () => controller.abort();
  }, [editorOpen, form.courseId]);

  useEffect(() => {
    if (!usageCoupon) return;
    const controller = new AbortController();
    api.get<{ usages: CouponUse[] }>(`/coupons/${usageCoupon.id}/usages`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setUsages(data.usages); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setUsageError(errorMessage(error, "تعذّر تحميل سجل الاستخدام.")); });
    return () => controller.abort();
  }, [usageCoupon, usageRetry]);

  function openEditor() {
    setFormError("");
    setCourseState("loading");
    setTargets([]);
    setTargetState("ready");
    setForm({ ...initialForm, code: generateCode() });
    setEditorOpen(true);
  }
  const closeEditor = useCallback(() => { if (!busy) setEditorOpen(false); }, [busy]);
  const closeDelete = useCallback(() => { if (!busy) setDeleting(null); }, [busy]);
  const closeUsage = useCallback(() => setUsageCoupon(null), []);

  function load(page: number, q = request.q) {
    setLoadState("loading");
    setRequest((previous) => ({ page, q, refresh: previous.refresh + 1 }));
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const code = form.code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(code)) {
      setFormError("اختار كود بحروف وأرقام إنجليزية أو شرطة.");
      return;
    }
    const [target, targetId] = form.target.split(":");
    setBusy(true);
    setFormError("");
    try {
      await api.post("/coupons", {
        code, discountType: form.discountType, discountValue: Number(form.discountValue), maxUses: Number(form.maxUses),
        expiresAt: form.expiry ? new Date(form.expiry).toISOString() : null,
        courseId: form.courseId || null, moduleId: target === "module" ? targetId : null, lessonId: target === "lesson" ? targetId : null,
      });
      setEditorOpen(false);
      setNotice({ text: `تم إنشاء كود الخصم ${code}.`, variant: "success" });
      setQuery("");
      load(1, "");
    } catch (error) {
      setFormError(errorMessage(error, "تعذّر إنشاء كود الخصم."));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(coupon: Coupon) {
    if (toggling) return;
    setToggling(coupon.id);
    try {
      const { data } = await api.patch<{ coupon: { isActive: boolean } }>(`/coupons/${coupon.id}/toggle`);
      setCoupons((items) => items.map((item) => item.id === coupon.id ? { ...item, isActive: data.coupon.isActive } : item));
      setNotice({ text: data.coupon.isActive ? "تم تشغيل كود الخصم." : "تم إيقاف كود الخصم.", variant: "success" });
    } catch (error) {
      setNotice({ text: errorMessage(error, "تعذّر تغيير حالة الكوبون."), variant: "error" });
    } finally {
      setToggling(null);
    }
  }

  async function remove() {
    if (!deleting || busy) return;
    setBusy(true);
    setFormError("");
    try {
      await api.delete(`/coupons/${deleting.id}`);
      setDeleting(null);
      setNotice({ text: "تم حذف كود الخصم.", variant: "success" });
      load(coupons.length === 1 ? Math.max(1, meta.page - 1) : meta.page);
    } catch (error) {
      setFormError(errorMessage(error, "تعذّر حذف كود الخصم."));
    } finally {
      setBusy(false);
    }
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice({ text: `تم نسخ ${code}.`, variant: "success" });
    } catch {
      setNotice({ text: "تعذّر النسخ تلقائيًا. تقدر تحدّد الكود وتنسخه يدويًا.", variant: "error" });
    }
  }

  if (loadState === "plan") {
    return <PlanLockScreen title="كوبونات الخصم" description="اعمل أكواد خصم وحدّد مدتها وعدد مرات استخدامها." planLabel="BASIC" />;
  }

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader title="كوبونات الخصم" description="أنشئ أكواد للطلاب، وتابع نطاق كل خصم واستخدامه."
        actions={loadState !== "forbidden" && <Button onClick={openEditor} disabled={loadState !== "ready"}><Plus aria-hidden="true" className="size-4" /> إنشاء كوبون</Button>} />
      {notice && <Alert variant={notice.variant} role={notice.variant === "success" ? "status" : "alert"}>{notice.text}</Alert>}
      {loadState === "forbidden" ? <Alert variant="info">عرض الكوبونات يحتاج صلاحية إدارة كوبونات الخصم.</Alert> : (
        <section aria-labelledby="coupon-list-title" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="coupon-list-title" className="text-xl font-black text-foreground">{request.q ? "نتائج البحث" : "أكواد الأكاديمية"}</h2>
              {loadState === "ready" && <p className="mt-1 text-sm text-muted"><bdi>{number.format(meta.total)}</bdi> كوبون</p>}
            </div>
            <form className="flex w-full flex-wrap items-end gap-2 sm:w-auto" onSubmit={(event) => { event.preventDefault(); load(1, query.trim()); }}>
              <Input label="ابحث بالكود" type="search" className="min-w-0 flex-1" placeholder="مثال WELCOME25" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100} />
              <Button variant="outline" type="submit" className="min-h-11"><Search aria-hidden="true" className="size-4" /> بحث</Button>
              {request.q && <Button variant="ghost" type="button" onClick={() => { setQuery(""); load(1, ""); }}>مسح البحث</Button>}
            </form>
          </div>
          {loadState === "loading" && <p role="status" className="text-sm text-muted">جاري تحميل الكوبونات…</p>}
          {loadState === "failed" && <Alert variant="error">تعذّر تحميل الكوبونات. <Button variant="outline" size="sm" onClick={() => load(request.page)}>حاول تاني</Button></Alert>}
          {loadState === "ready" && (coupons.length ? (
            <DataTableShell label="قائمة كوبونات الخصم" minWidth="w-full min-w-0" className="rounded-xl border bg-surface">
              <ul className="divide-y divide-border-ui">
                {coupons.map((coupon) => {
                  const status = couponStatus(coupon);
                  return (
                    <li key={coupon.id} className="grid gap-4 p-4 md:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] xl:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2"><code className="font-bold text-foreground [overflow-wrap:anywhere]" dir="ltr">{coupon.code}</code><Badge variant={status.variant}>{status.label}</Badge></div>
                        <p className="break-words text-sm text-muted">{scopeLabel(coupon)}{coupon.course && (coupon.module || coupon.lesson) ? ` · ${coupon.course.title}` : ""}</p>
                      </div>
                      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                        <div><dt className="text-muted">الخصم</dt><dd className="font-bold"><bdi>{number.format(Number(coupon.discountValue))}{coupon.discountType === "PERCENTAGE" ? "%" : " ج.م"}</bdi></dd></div>
                        <div><dt className="text-muted">الاستخدام</dt><dd className="font-bold tabular-nums"><bdi>{number.format(coupon.usedCount)} / {number.format(coupon.maxUses)}</bdi></dd></div>
                        <div><dt className="text-muted">الصلاحية</dt><dd className="font-bold">{coupon.expiresAt ? date.format(new Date(coupon.expiresAt)) : "بدون انتهاء"}</dd></div>
                      </dl>
                      <div className="flex flex-wrap gap-1.5">
                        <Button variant="outline" size="sm" className="min-h-11 xl:min-h-8" aria-label={`نسخ ${coupon.code}`} onClick={() => void copy(coupon.code)}><Copy aria-hidden="true" className="size-3.5" /> نسخ</Button>
                        <Button variant="ghost" size="sm" className="min-h-11 xl:min-h-8" aria-label={`سجل استخدام ${coupon.code}`} onClick={() => { setUsages(null); setUsageError(""); setUsageCoupon(coupon); }}>الاستخدام</Button>
                        <Button variant="ghost" size="sm" className="min-h-11 xl:min-h-8" aria-label={`${coupon.isActive ? "إيقاف" : "تشغيل"} ${coupon.code}`} disabled={Boolean(toggling)} isLoading={toggling === coupon.id} onClick={() => void toggle(coupon)}>{coupon.isActive ? "إيقاف" : "تشغيل"}</Button>
                        <Button variant="ghost" size="sm" className="min-h-11 xl:min-h-8" aria-label={`حذف ${coupon.code}`} onClick={() => { setFormError(""); setDeleting(coupon); }}>حذف</Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </DataTableShell>
          ) : <EmptyState title={request.q ? "مفيش كوبون مطابق للبحث" : "لسه مفيش كوبونات"} icon={<Ticket className="size-8" />}
            description={request.q ? "جرّب تكتب الكود أو جزء منه." : "أنشئ كود خصم عشان تشاركه مع طلابك."} />)}
          {loadState === "ready" && <PaginationBar meta={meta} onPageChange={(page) => load(page)} />}
        </section>
      )}

      <Modal open={editorOpen} onClose={closeEditor} size="lg" title="إنشاء كوبون" className="max-h-[90dvh] overflow-y-auto">
        <form className="space-y-5" onSubmit={create}>
          {formError && <Alert variant="error">{formError}</Alert>}
          <fieldset disabled={busy} className="space-y-3">
            <legend className="mb-3 font-black text-foreground">الكود وقيمة الخصم</legend>
            <div className="flex items-end gap-2">
              <Input label="كود الخصم" dir="ltr" autoComplete="off" required maxLength={100} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="min-w-0 flex-1" />
              <Button variant="outline" type="button" className="min-h-11" onClick={() => setForm({ ...form, code: generateCode() })}>ولّد كود</Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select label="نوع الخصم" value={form.discountType} options={[{ value: "PERCENTAGE", label: "نسبة مئوية" }, { value: "FIXED", label: "مبلغ بالجنيه" }]}
                onChange={(e) => setForm({ ...form, discountType: e.target.value as Coupon["discountType"] })} />
              <Input label={form.discountType === "PERCENTAGE" ? "نسبة الخصم %" : "قيمة الخصم بالجنيه"} type="number" inputMode="decimal" min="0.01" step="0.01"
                max={form.discountType === "PERCENTAGE" ? 100 : undefined} required value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} />
            </div>
          </fieldset>
          <fieldset disabled={busy} className="space-y-3 border-t border-border-ui pt-4">
            <legend className="pe-3 font-black text-foreground">مكان استخدامه وصلاحيته</legend>
            <Select label="ينطبق على" value={form.courseId} options={[{ value: "", label: "كل الكورسات" }, ...courses.map(({ id, title }) => ({ value: id, label: title }))]}
              disabled={courseState !== "ready"} onChange={(e) => {
                setTargets([]);
                setTargetState(e.target.value ? "loading" : "ready");
                setForm({ ...form, courseId: e.target.value, target: "" });
              }} />
            {courseState === "loading" && <p role="status" className="text-sm text-muted">جاري تحميل الكورسات…</p>}
            {courseState === "failed" && <p role="alert" className="text-sm text-muted">تعذّر تحميل الكورسات. تقدر تكمل بكوبون عام أو تفتح النموذج تاني.</p>}
            {form.courseId && (
              <Select label="تخصيص داخل الكورس" value={form.target} disabled={targetState !== "ready"} onChange={(e) => setForm({ ...form, target: e.target.value })}
                hint={targetState === "loading" ? "جاري تحميل الوحدات…" : targetState === "failed" ? "تعذّر تحميل الوحدات. تقدر تكمل بكوبون للكورس بالكامل." : undefined}
                options={[{ value: "", label: "الكورس بالكامل" }, ...targets]} />
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="أقصى عدد استخدامات" type="number" inputMode="numeric" min="1" max="2147483647" required value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} />
              <Input label="تاريخ الانتهاء (اختياري)" type="date" value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value })} />
            </div>
          </fieldset>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border-ui pt-4">
            <Button type="button" variant="outline" onClick={closeEditor} disabled={busy}>إلغاء</Button>
            <Button type="submit" isLoading={busy}>إنشاء الكوبون</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(usageCoupon)} onClose={closeUsage} size="lg" title="سجل استخدام الكوبون" description={usageCoupon?.code} className="max-h-[85dvh] overflow-y-auto">
        {usageError ? <Alert variant="error">{usageError} <Button variant="outline" size="sm" onClick={() => { setUsageError(""); setUsageRetry((n) => n + 1); }}>حاول تاني</Button></Alert>
          : usages === null ? <p role="status" className="text-sm text-muted">جاري تحميل سجل الاستخدام…</p>
          : usages.length ? (
            <ul className="divide-y divide-border-ui">
              {usages.map((usage) => (
                <li key={usage.id} className="flex flex-wrap justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-bold text-foreground">{usage.student ? `${usage.student.firstName} ${usage.student.lastName}` : "طالب"}</p>
                    <p className="text-sm text-muted [overflow-wrap:anywhere]"><bdi>{[usage.student?.studentCode, usage.student?.email, usage.student?.phone].filter(Boolean).join(" · ")}</bdi></p>
                    <p className="text-sm text-muted">{scopeLabel(usage)} · {date.format(new Date(usage.createdAt))}</p>
                  </div>
                  <div className="space-y-1">
                    <Badge variant={usage.status === "APPROVED" ? "success" : "warning"}>{usage.status === "APPROVED" ? "معتمد" : "قيد المراجعة"}</Badge>
                    {usage.student?.id && <Link href={`/dashboard/students/${usage.student.id}`} className="block text-sm font-bold text-primary-600 hover:underline">ملف الطالب</Link>}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">الكوبون لسه ما اتستخدمش.</p>}
      </Modal>

      <Modal open={Boolean(deleting)} onClose={closeDelete} size="sm" title="حذف كود الخصم" description={deleting ? `هيتم حذف الكود ${deleting.code}. لو عايز توقف استخدامه مؤقتًا، استخدم زر الإيقاف.` : undefined}>
        {formError && <Alert variant="error">{formError}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={closeDelete}>إلغاء</Button>
          <Button variant="danger" onClick={() => void remove()} isLoading={busy}>تأكيد الحذف</Button>
        </div>
      </Modal>
    </div>
  );
}
