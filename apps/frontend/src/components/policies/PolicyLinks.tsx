import Link from "next/link";

export default function PolicyLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="السياسات" className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-xs ${className}`}>
      <Link href="/terms" className="hover:underline">شروط الاستخدام</Link>
      <Link href="/privacy" className="hover:underline">سياسة الخصوصية</Link>
      <Link href="/refund" className="hover:underline">سياسة الدفع والاسترداد</Link>
    </nav>
  );
}
