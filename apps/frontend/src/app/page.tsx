import Link from "next/link";

export default function SaaSLandingPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-950">
      {/* Premium Background Glows & Mesh */}
      <div className="absolute top-[-10%] start-[-10%] w-96 h-96 bg-indigo-600/40 rounded-full blur-[120px] mix-blend-screen animate-pulse"></div>
      <div className="absolute bottom-[-10%] end-[-10%] w-[30rem] h-[30rem] bg-violet-600/30 rounded-full blur-[150px] mix-blend-screen animate-pulse animation-delay-2000"></div>

      <div className="z-10 w-full max-w-6xl px-6 flex flex-col items-center justify-center gap-10">
        
        {/* Floating Glass Badge */}
        <div className="group inline-flex items-center justify-center px-6 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-xl shadow-2xl transition-all duration-300 hover:bg-white/10 hover:border-white/20 cursor-pointer">
          <span className="text-sm font-bold bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">
            المنصة التعليمية الأولى عالمياً 🚀
          </span>
        </div>
        
        {/* Massive Typography Hero */}
        <h1 className="text-6xl md:text-8xl font-black text-white text-center leading-[1.1] tracking-tight drop-shadow-2xl">
          أكاديميتك الخاصة <br />
          <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            بلمسة من المستقبل
          </span>
        </h1>
        
        {/* High-Contrast Muted Description */}
        <p className="text-xl md:text-2xl text-slate-300 text-center max-w-3xl font-medium leading-relaxed drop-shadow-md">
          نظام سحابي متكامل يمنحك الاستقلالية التامة مع نطاقك الخاص وهوية بصرية تخطف الأنظار. صُمم للنخب التعليمية.
        </p>
        
        {/* Micro-interactive CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-6 mt-8 w-full sm:w-auto">
          <Link href="/pricing" className="text-center px-10 py-5 bg-white text-slate-900 rounded-2xl font-black text-lg hover:bg-indigo-50 hover:scale-105 hover:shadow-[0_0_40px_-10px_rgba(255,255,255,0.4)] transition-all duration-300">
            ابدأ رحلتك مجاناً
          </Link>
          <Link href="/login" className="text-center px-10 py-5 bg-white/5 text-white border border-white/10 rounded-2xl font-bold text-lg backdrop-blur-xl hover:bg-white/10 hover:border-white/20 hover:scale-105 transition-all duration-300">
            تسجيل الدخول
          </Link>
        </div>

      </div>
    </main>
  );
}
