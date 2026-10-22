"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";
import { useAdminRole } from "@/lib/adminIdentity";
import { PageHeader } from "@/components/ui/PageHeader";

type AcademyUsage = {
  id: string; name: string; subdomain: string; plan: string; status: string;
  storage: { bytes: string | null; objectCount: number | null; measuredAt: string | null; attemptedAt: string | null; complete: boolean; error: string | null };
  downloads: { bytes: string | null; requests: number | null; unknownByteRequests: number | null; firstReceivedAt: string | null; lastReceivedAt: string | null; complete: boolean };
};
type UsageResponse = { tenants: AcademyUsage[]; nextCursor: string | null; downloadConfigured: boolean; ingestionHealth: { rejectedDeliveries: string; lastRejectedAt: string | null; lastRejectionReason: string | null } };
const count = (value: number | null) => value === null ? "غير متاح" : value.toLocaleString("en-US");
const bytes = (value: string | null) => {
  if (value === null) return "غير متاح";
  const amount = BigInt(value);
  const units = ["B", "KB", "MB", "GB", "TB", "PB", "EB"];
  let divisor = BigInt(1), index = 0;
  while (amount >= divisor * BigInt(1024) && index < units.length - 1) { divisor *= BigInt(1024); index++; }
  const rounded = (amount * BigInt(100) + divisor / BigInt(2)) / divisor;
  const fraction = (rounded % BigInt(100)).toString().padStart(2, "0").replace(/0+$/, "");
  return `${(rounded / BigInt(100)).toLocaleString("en-US")}${fraction ? `.${fraction}` : ""} ${units[index]}`;
};
const plans: Record<string, string> = { FREE: "مجانية", BASIC: "أساسية", PRO: "احترافية", ULTRA: "ألترا" };
const statuses: Record<string, string> = { ACTIVE: "نشطة", PENDING: "بانتظار التفعيل", TRIAL: "تجريبية", TRIALING: "تجريبية", SUSPENDED: "موقوفة", EXPIRED: "منتهية", CANCELLED: "ملغاة", CANCELED: "ملغاة" };
const date = (value: string | null) => value ? new Date(value).toLocaleString("ar-EG-u-nu-latn") : "لم يُقَس بعد";

export default function AdminUsagePage() {
  const role = useAdminRole();
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [cursor, setCursor] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<UsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    if (role !== "OWNER" && role !== "FINANCE") return;
    const abort = new AbortController();
    const load = async () => {
      setLoading(true); setError("");
      try {
        const result = await api.get<UsageResponse>("/admin/usage", { params: { month, ...(cursor ? { cursor } : {}) }, signal: abort.signal });
        if (!abort.signal.aborted) setData(result.data);
      } catch {
        if (!abort.signal.aborted) { setData(null); setError("تعذّر تحميل الاستهلاك. أعد المحاولة."); }
      } finally { if (!abort.signal.aborted) setLoading(false); }
    };
    void load();
    return () => abort.abort();
  }, [role, month, cursor, refresh]);
  if (role !== "OWNER" && role !== "FINANCE") return <p role="alert">هذا القسم متاح للمالك والإدارة المالية.</p>;
  return <div className="space-y-6" dir="rtl">
    <PageHeader title="استهلاك الأكاديميات" description="اعرف مساحة ملفات كل أكاديمية وحجم التحميل المرصود. الأرقام للمتابعة، ولا تحدد رسومًا أو حدودًا جديدة." />
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-2xl border border-border-ui bg-surface p-5"><h2 className="font-bold">مساحة الملفات</h2><p className="mt-2 text-sm text-muted leading-7">مساحة الفيديوهات والصور والملفات المحفوظة للأكاديمية، وتشمل المحتوى المؤرشف.</p></section>
      <section className="rounded-2xl border border-border-ui bg-surface p-5"><h2 className="font-bold">التحميل خلال الشهر</h2><p className="mt-2 text-sm text-muted leading-7">حجم البيانات المرصودة عند مشاهدة أو تنزيل الملفات. قد لا يشمل كل المشاهدات. GB أكبر من MB، وكل GB يساوي 1,024 MB هنا.</p></section>
    </div>
    <details className="rounded-2xl border border-border-ui bg-surface p-5 text-sm leading-7">
      <summary className="cursor-pointer font-bold">كيف نقرأ هذه الأرقام؟</summary>
      <div className="mt-4 space-y-3 text-muted">
      <p>التخزين: حجم الملفات الحالية تحت مجلد كل أكاديمية، ويشمل المحتوى المؤرشف والملفات غير المرتبطة بكورس. يستثني نسخ الملفات القديمة وأجزاء الرفع غير المكتملة. المسح ليس لقطة ذرية، وقد تتغير الملفات أثناءه.</p>
      <p>التنزيل: بايتات جسم استجابات GetObject الناجحة المرصودة من MinIO، بما فيها طلبات المقاطع الجزئية. يستثني التخزين المؤقت في CDN وترويسات الاتصال والطلبات الأخرى. التاريخ قبل تفعيل القياس أو الأحداث المفقودة في طابور المزوّد غير محسوبة؛ الأرقام ليست إجمالي نقل مضمونًا.</p>
      <p>عند فشل المسح تبقى آخر قيمة ناجحة مع تاريخها وحالة عدم اكتمال المحاولة الأخيرة. «غير متاح» لا يعني صفرًا. الشهر حسب توقيت UTC.</p>
    </div>
    </details>
    <div className="flex flex-wrap items-center gap-3">
      <label htmlFor="usage-month" className="font-bold">شهر التنزيل</label>
      <input id="usage-month" type="month" value={month} onChange={event => { setMonth(event.target.value); setCursor(null); }} className="rounded-xl border border-border-ui bg-surface p-3" dir="ltr" />
      <button disabled={loading} onClick={() => setRefresh(value => value + 1)} className="rounded-xl border border-border-ui px-4 py-3 disabled:opacity-50">تحديث القراءات</button>
      {cursor && <button disabled={loading} onClick={() => setCursor(null)} className="rounded-xl border border-border-ui px-4 py-3">الصفحة الأولى</button>}
    </div>
    {loading && <p role="status">جاري تحميل القراءات...</p>}
    {error && <p role="alert" className="text-danger-600">{error}</p>}
    {!loading && data && <>
      <details className="rounded-xl border border-border-ui bg-surface p-4 space-y-2"><summary className="cursor-pointer font-bold">تفاصيل استقبال القياسات</summary>
        <h2 className="font-bold">محاولات التسليم المرفوضة: {BigInt(data.ingestionHealth.rejectedDeliveries).toLocaleString("en-US")}</h2>
        <p className="text-sm">عداد عام منذ بدء القياس، وليس عدد أحداث فريدة أو بايتات. قد تتكرر المحاولة عند فقد الرد. الرفض يعني فجوة محتملة في القياس؛ لا يمكن إسناد الحدث المرفوض إلى أكاديمية بأمان.</p>
        {data.ingestionHealth.lastRejectedAt && <p className="text-sm">آخر رفض: {date(data.ingestionHealth.lastRejectedAt)} — {data.ingestionHealth.lastRejectionReason === "PAYLOAD_TOO_LARGE" ? "حجم الحدث يتجاوز حد الاستقبال" : data.ingestionHealth.lastRejectionReason === "UNSUPPORTED_ENCODING" ? "ترميز غير مدعوم" : "بنية حدث غير صالحة أو غير مدعومة"}</p>}
      </details>
      {(BigInt(data.ingestionHealth.rejectedDeliveries) > BigInt(0) || data.tenants.some(academy => !academy.downloads.complete)) && <p role="status" className="rounded-xl border border-border-ui p-4 text-sm">بعض قياسات التحميل غير مكتملة؛ لا تعتبرها إجمالي الاستهلاك. راجع التفاصيل عند الحاجة.</p>}
      {!data.downloadConfigured && <p className="rounded-xl border border-border-ui p-4">قياس التحميل غير مفعّل حاليًا. أي قراءات سابقة محفوظة، وغياب القراءة لا يعني عدم وجود مشاهدات.</p>}
      {data.tenants.length === 0 && <p>لا توجد أكاديميات في هذه الصفحة.</p>}
      <div className="grid gap-4 xl:grid-cols-2">
        {data.tenants.map(academy => <article key={academy.id} className="rounded-2xl border border-border-ui bg-surface p-5 space-y-4">
          <h2 className="font-bold text-lg">{academy.name}</h2>
          <p className="text-sm text-muted"><bdi>{academy.subdomain}</bdi> · {plans[academy.plan] || academy.plan} · {statuses[academy.status] || academy.status}</p>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-background p-4"><dt className="text-sm text-muted">مساحة الملفات</dt><dd className="mt-2 text-2xl font-bold tabular-nums"><bdi dir="ltr">{bytes(academy.storage.bytes)}</bdi></dd><dd className="mt-2 text-sm text-muted">عدد الملفات: <bdi dir="ltr">{count(academy.storage.objectCount)}</bdi></dd></div>
            <div className="rounded-xl bg-background p-4"><dt className="text-sm text-muted">التحميل المرصود هذا الشهر</dt><dd className="mt-2 text-2xl font-bold tabular-nums"><bdi dir="ltr">{bytes(academy.downloads.bytes)}</bdi></dd><dd className="mt-2 text-sm text-muted">{academy.downloads.complete ? "قراءة متاحة ضمن نطاق القياس" : "قراءة غير مكتملة"}</dd></div>
          </dl>
          <p className="text-sm text-muted">آخر قياس لمساحة الملفات: {date(academy.storage.measuredAt)}</p>
          {!academy.storage.complete && <p className="text-sm">{academy.storage.bytes === null ? "مساحة الملفات غير متاحة؛ لم يكتمل القياس بعد." : "لم تكتمل آخر محاولة؛ المعروض هو آخر قياس ناجح وقد يكون تغيّر."}</p>}
          <details className="border-t border-border-ui pt-4 text-sm leading-7"><summary className="cursor-pointer font-bold">تفاصيل إضافية</summary><dl className="mt-3 space-y-2 text-muted">
            <div><dt>آخر محاولة لقياس الملفات</dt><dd>{date(academy.storage.attemptedAt)} — {academy.storage.complete ? "اكتملت" : "غير مكتملة"}</dd></div>
            {academy.storage.error && <div><dt>حالة القياس</dt><dd>{academy.storage.error === "NOT_SCANNED" ? "لم يبدأ القياس بعد" : "تعذّر إكمال القياس؛ آخر قراءة ناجحة معروضة إن وجدت."}</dd></div>}
            <div><dt>طلبات تحميل مرصودة (ليست عدد الطلاب)</dt><dd dir="ltr">{count(academy.downloads.requests)}</dd></div>
            <div><dt>طلبات لم نتمكن من حساب حجمها</dt><dd dir="ltr">{count(academy.downloads.unknownByteRequests)}</dd></div>
            <div><dt>أول قراءة تحميل في الشهر</dt><dd>{date(academy.downloads.firstReceivedAt)}</dd></div>
            <div><dt>آخر قراءة تحميل في الشهر</dt><dd>{date(academy.downloads.lastReceivedAt)}</dd></div>
          </dl></details>
        </article>)}
      </div>
      {data.nextCursor && <button onClick={() => setCursor(data.nextCursor)} className="rounded-xl border border-border-ui px-4 py-3">الأكاديميات التالية</button>}
    </>}
  </div>;
}
