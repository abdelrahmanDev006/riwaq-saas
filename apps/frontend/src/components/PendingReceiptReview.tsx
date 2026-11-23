"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { Receipt, ShieldCheck, Phone, Eye, Check, X, Loader2 } from "lucide-react";
import Alert from "./ui/Alert";
import Button from "./ui/Button";
import Modal from "./ui/Modal";
import PaginationBar from "./PaginationBar";
interface PendingEnrollment {
  id: string;
  amount: number | string;
  provider?: string;
  paymentMethod?: string;
  senderPhone?: string;
  instapayReference?: string;
  receiptUrl?: string;
  receiptImageUrl?: string;
  createdAt: string;
  user?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
  student?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
  course?: {
    id: string;
    title: string;
    price: number;
  };
  lessonId?: string | null;
  module?: { id: string; title: string } | null;
  lesson?: {
    id: string;
    title: string;
    price?: number | null;
  } | null;
  coupon?: {
    code: string;
    discountType: string;
    discountValue: number;
  } | null;
}


export default function PendingReceiptReview({ onResolved, onCountChange }: { onResolved?: () => void; onCountChange?: (count: number) => void }) {
  const [enrollments, setEnrollments] = useState<PendingEnrollment[]>([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0 });
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const processingRef = useRef(false);
  const [selectedReceipt, setSelectedReceipt] = useState<PendingEnrollment | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await api.get(`/payments/pending?page=${page}&limit=50`);
      const rows = res.data.receipts || res.data.pendingEnrollments || [];
      setEnrollments(rows);
      const pagination = res.data.meta || { page, limit: 50, total: rows.length };
      setMeta(pagination); onCountChange?.(pagination.total);
      const lastPage = Math.max(1, Math.ceil(pagination.total / pagination.limit));
      if (page > lastPage) setPage(lastPage);
    } catch { setError("تعذر تحميل إيصالات الدفع. حاول مرة أخرى."); }
    finally { setLoading(false); }
  }, [onCountChange, page]);
  useEffect(() => {
    let active = true;
    api.get("/auth/me").then(res => {
      if (!active) return;
      const user = res.data?.user;
      if (user?.role === "TENANT_ADMIN" || user?.role === "SUPER_ADMIN" || (user?.role === "INSTRUCTOR" && user.permissions?.includes("manage_payments"))) {
        setAllowed(true); void load();
      } else { setError("لا تملك صلاحية مراجعة إيصالات الدفع."); setLoading(false); }
    }).catch(() => { if (active) { setError("تعذر التحقق من صلاحية الحساب."); setLoading(false); } });
    return () => { active = false; };
  }, [load]);
  async function review(id: string, kind: "approve" | "reject") {
    if (processingRef.current) return;
    processingRef.current = true; setProcessingId(id); setError(""); setNotice("");
    try {
      await api.post(`/payments/${id}/${kind}`);
      setSelectedReceipt(null);
      setNotice(kind === "approve" ? "تم اعتماد الإيصال وتفعيل وصول الشراء المعني." : "تم رفض إيصال الدفع.");
      await load(); onResolved?.();
      window.dispatchEvent(new Event("riwaq:planUpdated"));
    } catch (err) {
      setError((err as { response?: { data?: { error?: string } } })?.response?.data?.error || "تعذرت مراجعة الإيصال. حاول مرة أخرى.");
    } finally { processingRef.current = false; setProcessingId(null); }
  }
  const handleApprove = (id: string) => review(id, "approve");
  const handleReject = (id: string) => review(id, "reject");
  const formatRelativeTime = (iso: string) => new Date(iso).toLocaleDateString("ar-EG");
  const close = useCallback(() => { if (!processingRef.current) setSelectedReceipt(null); }, []);
  return <div className="space-y-4">
    {error && !selectedReceipt && <Alert variant="error">{error}</Alert>}
    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {loading && <p role="status">جاري تحميل الإيصالات...</p>}
    {allowed && <Button variant="outline" onClick={load} disabled={loading || processingId !== null}>تحديث الإيصالات</Button>}
    {allowed && !loading && !error && <>
      <section id="pending-receipts" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-xs shadow-blue-600/25">
              <Receipt className="w-4.5 h-4.5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                <span>طلبات التحويل والإيصالات المعلقة</span>
                {enrollments.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black font-mono">
                    {enrollments.length}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تحويلات المحفظة الإلكترونية وإنستا باي اليدوية التي تنتظر مراجعة الإيصال واعتماد الكورس
              </p>
            </div>
          </div>
        </div>

        {enrollments.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-3xl bg-surface border border-border-ui text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-3xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/60 flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 stroke-[2]" />
            </div>
            <h3 className="text-base font-black text-foreground">جميع التحويلات والاشتراكات مؤكدة</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              لا توجد أي إيصالات تحويل معلقة حالياً. عند قيام أي طالب بالتحويل عبر المحفظة الإلكترونية أو إنستا باي، ستظهر بياناته وصورة الإيصال هنا فوراً للاعتماد.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {enrollments.map((item) => {
              const isProcessing = processingId !== null;
              const method = item.paymentMethod || item.provider;
              const providerLabel =
                method === "VODAFONE_CASH"
                  ? "محفظة إلكترونية"
                  : method === "INSTAPAY"
                  ? "إنستا باي"
                  : method === "BANK_TRANSFER"
                  ? "تحويل بنكي"
                  : method || "تحويل يدوي";
              const student = item.student || item.user;
              const studentName = student?.firstName
                ? `${student.firstName} ${student.lastName || ""}`.trim()
                : "طالب";
              const receiptImg = item.receiptImageUrl || item.receiptUrl;

              return (
                <div
                  key={item.id}
                  className="p-5 rounded-3xl bg-surface border border-border-ui hover:border-blue-500/40 shadow-2xs hover:shadow-md hover:shadow-blue-600/5 transition-all flex flex-col justify-between space-y-4"
                >
                  {/* Top Bar: Method & Time */}
                  <div className="flex items-center justify-between gap-2 border-b border-border-ui/60 pb-3">
                    <span className="text-[11px] font-black px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60">
                      {providerLabel}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 font-mono">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>

                  {/* Student & Course Details */}
                  <div className="space-y-2">
                    <div>
                      <h4 className="text-sm font-black text-foreground">
                        {studentName}
                      </h4>
                      <p className="text-xs text-slate-500 truncate">{student?.email}</p>
                      {student?.phone && (
                        <p className="text-xs font-mono text-slate-500 flex items-center gap-1 mt-0.5" dir="ltr">
                          <Phone className="w-3 h-3 text-blue-600" />
                          <span>{student.phone}</span>
                        </p>
                      )}
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-border-ui space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">نوع الطلب:</span>
                        {item.module ? (
                          <span className="text-xs font-bold text-primary-600 dark:text-primary-400">وحدة كاملة</span>
                        ) : item.lesson ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/60">
                            حصة منفردة
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60">
                            كورس كامل
                          </span>
                        )}
                      </div>

                      {item.module && (
                        <div>
                          <p className="text-[11px] text-sky-600 dark:text-sky-400 font-bold">الوحدة المطلوبة:</p>
                          <p className="text-xs font-black text-foreground line-clamp-1">{item.module.title}</p>
                        </div>
                      )}
                      {item.lesson && (
                        <div>
                          <p className="text-[11px] text-sky-600 dark:text-sky-400 font-bold">الحصة المطلوبة:</p>
                          <p className="text-xs font-black text-foreground line-clamp-1">{item.lesson.title}</p>
                        </div>
                      )}

                      <div>
                        <p className="text-[11px] text-slate-500">{(item.module || item.lesson) ? "من كورس:" : "الكورس المطلوب:"}</p>
                        <p className="text-xs font-black text-foreground line-clamp-1">{item.course?.title}</p>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span className="text-slate-500 font-bold">المبلغ المطلوب:</span>
                        <span className="font-black text-blue-600 dark:text-blue-400 font-mono text-sm">
                          {item.amount} ج.م
                        </span>
                      </div>
                      {item.coupon && (
                        <div className="pt-1 text-[11px] flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                          <span>كوبون مستخدم:</span>
                          <span className="font-mono px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/50 rounded border border-emerald-200 dark:border-emerald-800">{item.coupon.code}</span>
                        </div>
                      )}
                    </div>

                    {/* Sender phone or reference */}
                    {item.senderPhone && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        رقم المحول: <span className="font-bold">{item.senderPhone}</span>
                      </p>
                    )}
                    {item.instapayReference && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        مرجع إنستا باي: <span className="font-bold">{item.instapayReference}</span>
                      </p>
                    )}
                  </div>

                  {/* Receipt Preview & Action Buttons */}
                  <div className="space-y-3 pt-2">
                    {receiptImg && (
                      <button
                        onClick={() => setSelectedReceipt(item)}
                        className="w-full py-2 px-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-black border border-blue-200 dark:border-blue-800/60 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-blue-600" />
                        <span>معاينة صورة الإيصال</span>
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        disabled={isProcessing}
                        onClick={() => handleApprove(item.id)}
                        className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 stroke-[3]" />}
                        <span>تأكيد واعتماد</span>
                      </button>

                      <button
                        disabled={isProcessing}
                        onClick={() => handleReject(item.id)}
                        className="py-2.5 px-3 rounded-xl bg-surface hover:bg-rose-500/10 text-slate-600 dark:text-slate-300 hover:text-rose-600 border border-border-ui text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4 stroke-[2]" />}
                        <span>رفض</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <PaginationBar meta={meta} onPageChange={setPage} />
    </>}
    <Modal open={!!selectedReceipt} onClose={close} title="معاينة إيصال الدفع" size="lg">
      {selectedReceipt && <div className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        <p>{(selectedReceipt.student || selectedReceipt.user)?.firstName} {(selectedReceipt.student || selectedReceipt.user)?.lastName} — {selectedReceipt.module?.title || selectedReceipt.lesson?.title || selectedReceipt.course?.title}</p>
        <p>{selectedReceipt.amount} ج.م</p>
        <img src={resolveStorageUrl(selectedReceipt.receiptImageUrl || selectedReceipt.receiptUrl || "") || undefined} alt="صورة إيصال الدفع" className="max-h-[60vh] w-full object-contain" />
        <div className="flex gap-3"><Button disabled={processingId !== null} onClick={() => handleApprove(selectedReceipt.id)}>تأكيد واعتماد</Button><Button variant="danger" disabled={processingId !== null} onClick={() => handleReject(selectedReceipt.id)}>رفض</Button></div>
      </div>}
    </Modal>
  </div>;
}
