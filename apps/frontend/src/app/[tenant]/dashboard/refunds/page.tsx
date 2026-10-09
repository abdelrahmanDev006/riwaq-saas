import RefundRequests from "@/components/RefundRequests";
import PageHeader from "@/components/ui/PageHeader";

export default function Page() {
  return <div className="space-y-6"><PageHeader title="طلبات الاسترداد" description="مراجعة الطلبات السابقة متاحة بعد انتهاء الاشتراك." /><RefundRequests mode="staff" /></div>;
}
