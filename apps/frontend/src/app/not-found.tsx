import Link from "next/link";
import { Search, Home } from "lucide-react";
import RiwaqLogo from "@/components/RiwaqLogo";

export default function NotFound() {
  return (
    <div dir="rtl" className="min-h-screen bg-background flex items-center justify-center p-6 text-foreground">
      <div className="max-w-md w-full bg-surface border border-border-ui rounded-2xl p-8 text-center space-y-6 shadow-xs">
        <div className="flex justify-center">
          <RiwaqLogo showText size="md" />
        </div>

        <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 flex items-center justify-center mx-auto border border-primary-500/20">
          <Search className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="text-4xl font-black text-primary-600 font-mono">404</span>
          <h1 className="text-2xl font-black tracking-tight">الصفحة غير موجودة</h1>
          <p className="text-sm text-muted leading-relaxed font-medium">
            عذراً، الصفحة التي تبحث عنها غير موجودة أو تم نقلها أو انتهت صلاحية الرابط.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="w-full py-3.5 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-sm transition-colors shadow-xs flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            العودة للصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
