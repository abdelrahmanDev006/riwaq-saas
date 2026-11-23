import PendingReceiptReview from "@/components/PendingReceiptReview";
import PageHeader from "@/components/ui/PageHeader";

export default function Page() {
  return <div className="space-y-6"><PageHeader title="مراجعة إيصالات الدفع" description="مراجعة الطلبات السابقة متاحة بعد انتهاء الاشتراك." /><PendingReceiptReview /></div>;
}
