import Link from "next/link";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 relative overflow-hidden" dir="rtl">
      {/* Background Glows */}
      <div className="absolute top-[-10%] start-[-10%] w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] end-[-10%] w-[500px] h-[500px] bg-fuchsia-600/20 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="z-10 text-center mb-16">
        <h1 className="text-5xl font-black text-white tracking-tight mb-4">اختر الباقة المناسبة لأكاديميتك</h1>
        <p className="text-xl text-slate-400 font-medium">ابدأ مجاناً، وقم بالترقية عندما ينمو عملك</p>
      </div>

      <div className="z-10 grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl w-full">
        {/* FREE PLAN */}
        <div className="bg-white/5 border border-white/10 backdrop-blur-2xl rounded-3xl p-8 flex flex-col hover:-translate-y-2 transition-all duration-300">
          <h2 className="text-2xl font-black text-slate-200">الباقة الأساسية</h2>
          <div className="my-4">
             <span className="text-5xl font-black text-white">مجاناً</span>
          </div>
          <p className="text-slate-400 mb-8 font-medium">مثالية للمبتدئين ولتجربة المنصة</p>
          <ul className="space-y-4 mb-8 flex-1 text-slate-300">
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> أكاديمية بنطاق فرعي</li>
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> عدد طلاب غير محدود</li>
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> عمولة 10% على المبيعات</li>
          </ul>
          <Link href="/register?plan=FREE" className="w-full text-center py-4 bg-white/10 text-white hover:bg-white/20 border border-white/20 rounded-xl font-bold transition-all">
            ابدأ مجاناً
          </Link>
        </div>

        {/* PRO PLAN */}
        <div className="bg-gradient-to-b from-indigo-500/20 to-purple-500/10 border border-indigo-400/30 backdrop-blur-2xl rounded-3xl p-8 flex flex-col transform md:-translate-y-4 shadow-[0_0_50px_-12px_rgba(99,102,241,0.4)] relative">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-indigo-400 to-purple-400 text-white px-4 py-1 rounded-full text-sm font-bold shadow-lg">
            الأكثر طلباً
          </div>
          <h2 className="text-2xl font-black text-indigo-100">باقة المحترفين</h2>
          <div className="my-4">
             <span className="text-5xl font-black text-white">$29</span>
             <span className="text-slate-400 text-lg">/ شهرياً</span>
          </div>
          <p className="text-slate-300 mb-8 font-medium">للمعلمين المحترفين الراغبين في بناء بزنس حقيقي</p>
          <ul className="space-y-4 mb-8 flex-1 text-slate-200">
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> جميع مميزات الباقة الأساسية</li>
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> 0% عمولة على المبيعات</li>
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> رفع فيديوهات بحجم غير محدود</li>
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> حماية فائقة ضد القرصنة</li>
          </ul>
          <Link href="/register?plan=PRO" className="w-full text-center py-4 bg-indigo-500 text-white hover:bg-indigo-600 rounded-xl font-black shadow-lg shadow-indigo-500/30 transition-all">
            اشترك الآن
          </Link>
        </div>

        {/* ENTERPRISE PLAN */}
        <div className="bg-white/5 border border-white/10 backdrop-blur-2xl rounded-3xl p-8 flex flex-col hover:-translate-y-2 transition-all duration-300">
          <h2 className="text-2xl font-black text-slate-200">باقة المؤسسات</h2>
          <div className="my-4">
             <span className="text-5xl font-black text-white">$99</span>
             <span className="text-slate-400 text-lg">/ شهرياً</span>
          </div>
          <p className="text-slate-400 mb-8 font-medium">للمدارس والجامعات التي تتطلب بنية تحتية ضخمة</p>
          <ul className="space-y-4 mb-8 flex-1 text-slate-300">
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> جميع مميزات باقة المحترفين</li>
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> ربط نطاق خاص (Custom Domain)</li>
            <li className="flex items-center gap-3"><span className="text-indigo-400">✔</span> مدير حساب مخصص</li>
          </ul>
          <Link href="/register?plan=ENTERPRISE" className="w-full text-center py-4 bg-white/10 text-white hover:bg-white/20 border border-white/20 rounded-xl font-bold transition-all">
            اشترك الآن
          </Link>
        </div>
      </div>
    </div>
  );
}
