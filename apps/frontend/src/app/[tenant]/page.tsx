import { notFound } from "next/navigation";
import EnrollmentCheckout from "../../components/EnrollmentCheckout";
import Link from "next/link";

export default async function TenantLandingPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const resolvedParams = await params;
  const subdomain = resolvedParams.tenant;

  // Protected namespaces
  if (subdomain === "admin" || subdomain === "api" || subdomain === "www") {
    notFound();
  }

  return (
    <main className="relative flex flex-col min-h-screen bg-slate-50 overflow-hidden">
      {/* Soft Background Gradients */}
      <div className="absolute top-0 start-1/4 w-3/4 h-96 bg-indigo-100/50 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-0 end-1/4 w-1/2 h-96 bg-blue-100/50 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Ultra-Modern Glass Header */}
      <header className="w-full bg-white/60 backdrop-blur-2xl sticky top-0 z-50 border-b border-white shadow-sm transition-all duration-300">
        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
          <h1 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 shadow-lg shadow-indigo-200"></div>
            أكاديمية {subdomain}
          </h1>
          <nav className="flex gap-4 items-center">
            <button className="text-slate-500 hover:text-indigo-600 font-bold transition-colors px-4">تسجيل الدخول</button>
            <Link href={`/dashboard`} className="px-6 py-2.5 bg-slate-900 text-white rounded-xl font-bold shadow-lg shadow-slate-900/20 hover:bg-indigo-600 hover:shadow-indigo-600/30 transition-all duration-300 inline-block">
              لوحة تحكم المعلم
            </Link>
          </nav>
        </div>
      </header>

      <section className="flex-1 w-full max-w-7xl mx-auto px-6 py-20 relative z-10">
        {/* Floating Glass Hero Card with Embedded Checkout */}
        <div className="bg-white/40 backdrop-blur-xl rounded-[2.5rem] p-10 md:p-16 w-full text-start shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white flex flex-col lg:flex-row gap-16 items-center">
          
          <div className="flex-1 space-y-8">
            <div className="inline-flex px-5 py-2 rounded-full bg-white/60 border border-white shadow-sm backdrop-blur-md">
              <span className="text-sm font-bold text-indigo-600">أحدث الدورات التدريبية 🚀</span>
            </div>
            
            <h2 className="text-5xl md:text-6xl font-black text-slate-900 leading-[1.15] tracking-tight">
              دورة البرمجة <br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-blue-600 drop-shadow-sm">
                الاحترافية الشاملة
              </span>
            </h2>
            
            <p className="text-xl text-slate-600 max-w-xl leading-relaxed font-medium">
              احترف تطوير تطبيقات الويب من الصفر وحتى الاحتراف مع هذه الدورة المتكاملة التي تغطي أحدث التقنيات في السوق بطريقة عملية مبسطة.
            </p>
            
            <div className="flex items-center gap-4 pt-4 border-t border-slate-200/50 w-max pr-8">
              <span className="text-slate-400 font-bold line-through text-xl">999 رس</span>
              <span className="text-indigo-600 font-black text-4xl tracking-tight">499 رس</span>
            </div>
          </div>
          
          {/* Real Embedded Checkout Component for Visualization */}
          <div className="flex-1 w-full max-w-2xl relative z-20">
             <EnrollmentCheckout courseId="course_cm23x" coursePrice={499} />
          </div>
          
        </div>
      </section>
    </main>
  );
}
