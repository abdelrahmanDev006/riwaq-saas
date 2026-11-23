import Link from "next/link";
import PolicyLinks from "@/components/policies/PolicyLinks";
import RiwaqLogo from "@/components/RiwaqLogo";
import { LifeBuoy, ShieldCheck, Wallet } from "lucide-react";

export function MarketingFooter() {
  return (
    <footer className="border-t border-border-ui bg-secondary-950 text-white">
      <div className="max-w-7xl mx-auto px-5 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <RiwaqLogo showText size="lg" />
          <p className="text-xs text-white/70 leading-relaxed font-medium">
            رِواق منصة للمدرّسين وصُنّاع المحتوى عشان ينشروا كورساتهم ويديروا طلابهم ومبيعاتهم.
          </p>
        </div>

        <div>
          <h4 className="font-bold text-sm mb-4 text-white">المنصة</h4>
          <ul className="space-y-2.5 text-xs font-medium text-white/70">
            <li><a href="#features" className="hover:text-white transition-colors">المميزات</a></li>
            <li><a href="#how-it-works" className="hover:text-white transition-colors">طريقة العمل</a></li>
            <li><a href="#top-teachers" className="hover:text-white transition-colors">أفضل المعلمين</a></li>
            <li><a href="#pricing" className="hover:text-white transition-colors">باقات الاشتراك</a></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-sm mb-4 text-white">الحساب</h4>
          <ul className="space-y-2.5 text-xs font-medium text-white/70">
            <li><Link href="/login" className="hover:text-white transition-colors">تسجيل الدخول</Link></li>
            <li><Link href="/register" className="hover:text-white transition-colors">إنشاء أكاديمية جديدة</Link></li>
            <li><Link href="/forgot-password" className="hover:text-white transition-colors">استعادة كلمة المرور</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-sm mb-4 text-white">الدعم والأمان</h4>
          <ul className="space-y-2.5 text-xs font-medium text-white/70">
            <li className="flex items-center gap-2"><LifeBuoy className="w-4 h-4 text-primary-400" /> تذاكر دعم من داخل الحساب</li>
            <li className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary-400" /> علامة مائية أثناء مشاهدة الدرس</li>
            <li className="flex items-center gap-2"><Wallet className="w-4 h-4 text-primary-400" /> تحويل مباشر من غير عمولة للمنصة</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-5 py-5 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-medium text-white/60">
          <PolicyLinks />
          <p>© {new Date().getFullYear()} أكاديمية رِواق التعليمية (Riwaq Academy). جميع الحقوق محفوظة.</p>
        </div>
      </div>
    </footer>
  );
}
