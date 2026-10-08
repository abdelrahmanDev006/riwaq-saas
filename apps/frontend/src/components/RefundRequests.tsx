"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import Alert from "./ui/Alert";
import Badge from "./ui/Badge";
import Button from "./ui/Button";
import Modal from "./ui/Modal";
import Textarea from "./ui/Textarea";
import PaginationBar from "./PaginationBar";

type Status = "PENDING" | "APPROVED" | "REJECTED";
interface Receipt {
  id: string;
  studentId: string;
  status: Status | "REFUNDED";
  amount: number | string;
  courseId: string | null;
  lessonId: string | null;
  course?: { title?: string } | null;
  lesson?: { title?: string } | null;
  student?: { firstName: string; lastName: string; studentCode?: string | null };
}
interface Refund {
  id: string; receiptId: string; amount: number | string; reason: string | null;
  status: Status; reviewedAt: string | null; createdAt: string; receipt: Receipt;
}
const labels = { PENDING: "استرداد قيد المراجعة", APPROVED: "استرداد معتمد", REJECTED: "استرداد مرفوض" };
const manualTransfer = "اعتماد الاسترداد يسجل القرار ويلغي وصول الشراء المعني. يجب ترتيب تحويل المبلغ يدوياً مع الأكاديمية؛ لا يتم إرسال أموال تلقائياً.";
function errorMessage(error: unknown) {
  return (error as { response?: { data?: { error?: string } } })?.response?.data?.error || "تعذر تنفيذ العملية. حاول مرة أخرى.";
}
function contentTitle(receipt: Receipt) {
  return receipt.lesson?.title || (receipt.lessonId ? `حصة من ${receipt.course?.title || "الدورة"}` : receipt.course?.title) || "شراء تعليمي";
}

export default function RefundRequests({ mode }: { mode: "student" | "staff" }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [ownedRefunds, setOwnedRefunds] = useState<Refund[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [page, setPage] = useState(1);
  const [receiptPage, setReceiptPage] = useState(1);
  const [filter, setFilter] = useState<Status | "ALL">("ALL");
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [receiptMeta, setReceiptMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState<{ receiptId?: string; refundId?: string; kind: "request" | "approve" | "reject" } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    let active = true;
    api.get("/auth/me").then(res => {
      if (!active) return;
      const user = res.data?.user;
      const canReview = user?.role === "TENANT_ADMIN" || user?.role === "SUPER_ADMIN" || (user?.role === "INSTRUCTOR" && user.permissions?.includes("manage_payments"));
      if ((mode === "student" && user?.role === "STUDENT") || (mode === "staff" && canReview)) {
        setUserId(user.id); setAllowed(true);
      } else { setError("لا تملك صلاحية الوصول إلى طلبات الاسترداد."); setLoading(false); }
    }).catch(err => { if (active) { setError(errorMessage(err)); setLoading(false); } });
    return () => { active = false; };
  }, [mode]);

  const load = useCallback(async () => {
    setLoading(true); setLoaded(false); setError("");
    try {
      const [list, purchases] = await Promise.all([
        api.get(`/payments/refunds?page=${page}&limit=20${filter === "ALL" ? "" : `&status=${filter}`}`),
        mode === "student" ? api.get(`/students/my-requests?page=${receiptPage}&limit=20`) : Promise.resolve(null),
      ]);
      setRefunds(list.data.refunds || []); setMeta(list.data.pagination);
      const lastPage = Math.max(1, list.data.pagination.totalPages);
      if (page > lastPage) setPage(lastPage);
      if (purchases) {
        setReceipts(purchases.data.requests || []); setReceiptMeta(purchases.data.meta);
        const lastReceiptPage = Math.max(1, Math.ceil(purchases.data.meta.total / purchases.data.meta.limit));
        if (receiptPage > lastReceiptPage) setReceiptPage(lastReceiptPage);
        // Eligibility must include pending requests outside the visible page/filter.
        const first = await api.get("/payments/refunds?page=1&limit=100");
        const all: Refund[] = [...(first.data.refunds || [])];
        for (let next = 2; next <= first.data.pagination.totalPages; next++) {
          const batch = await api.get(`/payments/refunds?page=${next}&limit=100`);
          all.push(...(batch.data.refunds || []));
        }
        setOwnedRefunds(all);
      }
      setLoaded(true);
    } catch (err) { setError(errorMessage(err)); }
    finally { setLoading(false); }
  }, [page, receiptPage, filter, mode]);
  useEffect(() => { if (allowed) void load(); }, [allowed, load]);

  const close = useCallback(() => { if (!busyRef.current) { setAction(null); setReason(""); } }, []);
  async function submit() {
    if (!action || busyRef.current || reason.trim().length > 2000) return;
    busyRef.current = true; setBusy(true); setError(""); setNotice("");
    try {
      if (action.kind === "request") await api.post(`/payments/${action.receiptId}/refund`, { reason: reason.trim() });
      else await api.post(`/payments/refunds/${action.refundId}/${action.kind}`);
      setAction(null); setReason("");
      setNotice(action.kind === "request" ? "تم إرسال طلب الاسترداد للمراجعة." : action.kind === "approve" ? `تم اعتماد الاسترداد. ${manualTransfer}` : "تم رفض طلب الاسترداد.");
      await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { busyRef.current = false; setBusy(false); }
  }
  function open(next: NonNullable<typeof action>) { setError(""); setNotice(""); setReason(""); setAction(next); }

  return <section className="space-y-4" aria-label="طلبات الاسترداد">
    <h2 className="text-xl font-black">طلبات الاسترداد</h2>
    <Alert variant="info" role="note">{manualTransfer}</Alert>
    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {error && !action && <Alert variant="error">{error}</Alert>}
    {allowed && <>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="refund-status" className="text-sm font-bold">حالة الاسترداد</label>
        <select id="refund-status" className="field-input w-auto" disabled={busy || loading} value={filter} onChange={e => { setPage(1); setFilter(e.target.value as typeof filter); }}>
          <option value="ALL">الكل</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <Button variant="outline" disabled={loading || busy} onClick={load}>تحديث</Button>
      </div>
      {loading ? <p role="status">جاري تحميل الطلبات...</p> : loaded && <>
        {mode === "student" && <section className="space-y-3" aria-label="إيصالات الشراء">
          <h3 className="font-bold">إيصالاتك وطلب الاسترداد</h3>
          {receipts.length === 0 && <p className="text-muted">لا توجد إيصالات شراء.</p>}
          {receipts.map(receipt => {
            const existing = ownedRefunds.find(refund => refund.receiptId === receipt.id);
            const blocked = existing && existing.status !== "REJECTED";
            return <article key={receipt.id} className="rounded-xl border border-border-ui bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
              <div><h4 className="font-bold">{contentTitle(receipt)}</h4><p>{Number(receipt.amount).toLocaleString("ar-EG")} ج.م</p><Badge>{receipt.status === "REFUNDED" ? "استرداد معتمد — تحويل المبلغ منفصل" : receipt.status === "APPROVED" ? "إيصال مقبول" : receipt.status === "PENDING" ? "إيصال قيد المراجعة" : "إيصال مرفوض"}</Badge></div>
              {receipt.status === "APPROVED" && receipt.studentId === userId && <Button disabled={busy || !!blocked} onClick={() => open({ kind: "request", receiptId: receipt.id })}>{existing?.status === "PENDING" ? "طلب قيد المراجعة" : existing?.status === "APPROVED" ? "استرداد معتمد" : "طلب استرداد"}</Button>}
            </article>;
          })}
          <PaginationBar meta={receiptMeta} onPageChange={setReceiptPage} />
        </section>}
        <section className="space-y-3" aria-label="سجل الاسترداد">
          <h3 className="font-bold">سجل طلبات الاسترداد</h3>
          {refunds.length === 0 && <p className="text-muted">لا توجد طلبات استرداد ضمن هذا التصنيف.</p>}
          {refunds.map(refund => <article key={refund.id} className="rounded-xl border border-border-ui bg-surface p-4 space-y-3">
            <h4 className="font-bold">{contentTitle(refund.receipt)}</h4>
            {mode === "staff" && <p>{refund.receipt.student?.firstName} {refund.receipt.student?.lastName} — {refund.receipt.student?.studentCode}</p>}
            <p>{Number(refund.amount).toLocaleString("ar-EG")} ج.م</p>
            <Badge variant={refund.status === "PENDING" ? "warning" : refund.status === "APPROVED" ? "success" : "danger"}>{labels[refund.status]}</Badge>
            <p className="whitespace-pre-wrap break-words">{refund.reason || "لم يُذكر سبب"}</p>
            <p className="text-xs text-muted">تاريخ الطلب: <time dateTime={refund.createdAt}>{new Date(refund.createdAt).toLocaleDateString("ar-EG")}</time></p>
            {refund.reviewedAt && <p className="text-xs text-muted">تاريخ المراجعة: <time dateTime={refund.reviewedAt}>{new Date(refund.reviewedAt).toLocaleDateString("ar-EG")}</time></p>}
            {mode === "staff" && refund.status === "PENDING" && <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => open({ kind: "approve", refundId: refund.id })}>اعتماد الاسترداد</Button><Button variant="danger" disabled={busy} onClick={() => open({ kind: "reject", refundId: refund.id })}>رفض الاسترداد</Button></div>}
          </article>)}
          <PaginationBar meta={meta} onPageChange={setPage} />
        </section>
      </>}
    </>}
    <Modal open={!!action} onClose={close} title={action?.kind === "request" ? "طلب استرداد" : action?.kind === "approve" ? "اعتماد الاسترداد" : "رفض الاسترداد"} description={action?.kind === "approve" ? manualTransfer : "سيتم تسجيل القرار وتحديث حالة الطلب."}>
      <form onSubmit={e => { e.preventDefault(); void submit(); }} className="space-y-4" aria-busy={busy}>
        {error && <Alert variant="error" id="refund-error">{error}</Alert>}
        {action?.kind === "request" && <Textarea label="سبب الاسترداد (اختياري)" maxLength={2000} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} hint={`${reason.length}/2000 حرف`} aria-describedby={error ? "refund-error" : undefined} />}
        <div className="flex gap-3"><Button type="submit" isLoading={busy}>{action?.kind === "request" ? "إرسال الطلب" : action?.kind === "approve" ? "تأكيد الاعتماد" : "تأكيد الرفض"}</Button><Button type="button" variant="outline" disabled={busy} onClick={close}>إلغاء</Button></div>
      </form>
    </Modal>
  </section>;
}
