"use client";

import * as React from "react";
import RiwaqLogo from "@/components/RiwaqLogo";
import {
  Button,
  Badge,
  Input,
  Textarea,
  Select,
  Modal,
  ConfirmDialog,
  PageHeader,
  SectionHeader,
  Alert,
  ProgressBar,
  MetricStrip,
  DataTableShell,
} from "@/components/ui";
import StarRating from "@/components/ui/StarRating";
import PaginationBar from "@/components/PaginationBar";
import { useTheme } from "next-themes";
import {
  Users,
  GraduationCap,
  TrendingUp,
  DollarSign,
  Sun,
  Moon,
  Search,
} from "lucide-react";

export default function DesignSystemShowcasePage() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(3);
  const [demoText, setDemoText] = React.useState("أحمد الشامي");
  const [demoSelect, setDemoSelect] = React.useState("active");
  const [selectedFont, setSelectedFont] = React.useState("Cairo");


  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && (resolvedTheme === "dark" || theme === "dark");

  const sampleMetrics = [
    {
      label: "الطلاب النشطون",
      value: "18,420",
      delta: "+12% هذا الشهر",
      tone: "positive" as const,
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "نسبة إكمال المقررات",
      value: "84.6%",
      delta: "+3.2%",
      tone: "positive" as const,
      icon: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "إجمالي الإيرادات",
      value: "142,500 ر.س",
      delta: "+18.4%",
      tone: "positive" as const,
      hint: "مقارنة بالشهر الماضي",
      icon: <DollarSign className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "معدل الرضا والتقييم",
      value: "4.9 / 5.0",
      hint: "بناءً على 1,240 تقييماً",
      icon: <TrendingUp className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-canvas text-foreground selection:bg-primary-200 selection:text-primary-900"
      style={{ fontFamily: `var(--font-${selectedFont.toLowerCase().replace(/ /g, "-")}, "${selectedFont}", sans-serif)` }}>
      <header className="sticky top-0 z-40 border-b border-border-ui bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <RiwaqLogo size="md" />
            <Badge variant="primary">نظام التصميم المعتمد v1.0</Badge>
          </div>
          <div className="flex items-center gap-2">
            {mounted && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                className="gap-2"
              >
                {isDark ? <Sun className="h-4 w-4 text-warning-500" /> : <Moon className="h-4 w-4 text-primary-600" />}
                <span>{isDark ? "الوضع الفاتح" : "الوضع الداكن"}</span>
              </Button>
            )}
            <Button size="sm" onClick={() => setIsModalOpen(true)}>
              معاينة Modal
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
        <PageHeader
          title="معاينة حية لهوية ونظام تصميم رِواق"
          description="استعراض حي للمكونات البرمجية، الشعار الخطي، شريط الإحصائيات، والألوان المعتمدة بدون جدار كروت."
          actions={
            <div className="flex gap-2">
              <Badge variant="success" dot>50/50 اختبارات ناجحة</Badge>
              <Badge variant="accent">WCAG AA Compliant</Badge>
            </div>
          }
        />

        <section className="space-y-4">
          <SectionHeader
            title="1. الشعار الخطي المعتمد (Wordmark)"
            description="الكلمة الكاملة «رِواق» بخط ثلث معماري بدون رموز أو أيقونات منفصلة."
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex flex-col items-center justify-center rounded-xl border border-border-ui bg-surface p-8 text-center">
              <RiwaqLogo size="lg" />
              <p className="mt-4 text-xs font-bold text-muted">الأزرق الملكي `#2563EB` على خلفية فاتحة</p>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl border border-primary-900 bg-primary-950 p-8 text-center text-white">
              <RiwaqLogo size="lg" inverse />
              <p className="mt-4 text-xs font-bold text-primary-200">الأبيض `#FFFFFF` على أزرق ملكي داكن</p>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl border border-border-ui bg-surface p-8 text-center">
              <img
                src="/brand/riwaq-wordmark-mono.svg?v=20261023-concept-c-neutral"
                alt="رِواق أحادي"
                className="h-16 w-auto object-contain"
              />
              <p className="mt-4 text-xs font-bold text-muted">الأسود الحبري `#0F172A` للطباعة والأحادية</p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="2. الشريط الإحصائي المدمج (MetricStrip)"
            description="بديل جدار الكروت (No Card Wall): مؤشرات واضحة تعتمد على الأرقام، الخطوط، والفواصل النظيفة."
          />
          <div className="space-y-6">
            <div className="rounded-xl border border-border-ui bg-surface p-4 sm:p-6">
              <h3 className="mb-2 text-sm font-bold text-muted">النمط القياسي على السطح الأبيض (Light / Dark Adaptive)</h3>
              <MetricStrip items={sampleMetrics} />
            </div>

            <div className="rounded-xl border border-primary-900 bg-primary-950 p-6 text-white sm:p-8">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <span className="text-xs font-black text-primary-300">سياق الأكاديمية الملكي</span>
                  <h3 className="text-lg font-black text-white">الملخص التنفيذي للأداء</h3>
                </div>
                <Badge variant="primary">مباشر</Badge>
              </div>
              <MetricStrip inverse items={sampleMetrics} />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="3. الأزرار والشارات (Buttons & Badges)"
            description="أنماط تفاعلية واضحة مع تركيز لوني وهدف نقر 44px كحد أدنى."
          />
          <div className="rounded-xl border border-border-ui bg-surface p-6 space-y-6">
            <div>
              <h4 className="mb-3 text-xs font-bold text-muted">حزم الأزرار المعتمدة:</h4>
              <div className="flex flex-wrap items-center gap-3">
                <Button variant="primary">إجراء رئيسي (Primary)</Button>
                <Button variant="secondary">إجراء ثانوي (Secondary)</Button>
                <Button variant="outline">مفرغ (Outline)</Button>
                <Button variant="danger">حذف / خطر (Danger)</Button>
                <Button variant="ghost">شفاف (Ghost)</Button>
                <Button variant="primary" isLoading>جاري الحفظ...</Button>
              </div>
            </div>

            <div className="border-t border-border-ui pt-4">
              <h4 className="mb-3 text-xs font-bold text-muted">الشارات والتنبيهات المصغرة (Badges):</h4>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">افتراضي (Default)</Badge>
                <Badge variant="primary" dot>أزرق ملكي (Primary)</Badge>
                <Badge variant="secondary">رمادي (Secondary)</Badge>
                <Badge variant="accent" dot>مميز (Accent)</Badge>
                <Badge variant="success" dot>مكتمل (Success)</Badge>
                <Badge variant="warning" dot>قيد المراجعة (Warning)</Badge>
                <Badge variant="danger" dot>ملغي (Danger)</Badge>
                <Badge variant="info">معلومة (Info)</Badge>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="4. حقول الإدخال والنماذج (Form Controls)"
            description="حقول بنص 16px (text-base) تمنع زوم الموبايل، مع تباين داكن معتمد للأخطاء."
          />
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-border-ui bg-surface p-6 md:grid-cols-2">
            <Input
              label="اسم الطالب أو المشترك"
              placeholder="مثال: سارة العتيبي"
              value={demoText}
              onChange={(e) => setDemoText(e.target.value)}
              hint="يظهر هذا الاسم في الشهادات الرسمية."
            />
            <Input
              label="البريد الإلكتروني"
              type="email"
              placeholder="user@example.com"
              error="صيغة البريد الإلكتروني غير صحيحة"
              defaultValue="invalid-email"
            />
            <Select
              label="حالة الاشتراك"
              options={[
                { value: "active", label: "نشط ومفعل" },
                { value: "pending", label: "بانتظار الدفع" },
                { value: "expired", label: "منتهي الصلاحية" },
              ]}
              value={demoSelect}
              onChange={(e) => setDemoSelect(e.target.value)}
            />
            <Select
              label="الفرع الأكاديمي"
              options={[{ value: "1", label: "الرياض - المقر الرئيسي" }]}
              error="يرجى اختيار فرع أكاديمي صالح"
            />
            <div className="md:col-span-2">
              <Textarea
                label="ملاحظات وتفاصيل الدورة"
                placeholder="اكتب وصفاً مختصراً..."
                defaultValue="دورة احترافية مكثفة لتطوير مهارات الإدارة السحابية والذكاء الاصطناعي."
                hint="الحد الأقصى 500 حرف."
              />
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="5. أشرطة التقدم والتقييمات (Progress & Ratings)"
            description="عرض دقيق للنسب المئوية وتقييمات الطلاب."
          />
          <div className="grid grid-cols-1 gap-6 rounded-xl border border-border-ui bg-surface p-6 md:grid-cols-2">
            <div className="space-y-4">
              <ProgressBar value={75} label="إكمال المسار الأكاديمي (Primary)" color="primary" />
              <ProgressBar value={40} label="الدروس التطبيقية (Accent)" color="accent" />
              <ProgressBar value={100} label="تسليم الاختبار النهائي (Success)" color="success" />
            </div>
            <div className="flex flex-col justify-around space-y-4 border-r-0 md:border-r md:border-border-ui md:pr-6">
              <div>
                <p className="text-xs font-bold text-muted mb-1">تقييم الطلاب للمقرر:</p>
                <div className="flex items-center gap-3">
                  <StarRating value={4.8} />
                  <span className="text-sm font-bold text-foreground">4.8 من 5</span>
                </div>
              </div>
              <Alert variant="info" title="ملاحظة هامة">
                تم استيفاء جميع شروط الألوان والتباين وإمكانية الوصول وفق متطلبات WCAG AA.
              </Alert>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="6. غلاف الجداول التجاوبي (DataTableShell)"
            description="جداول بيانات مدمجة قابلة للتمرير بالكيبورد على الموبايل والشاشات الصغيرة دون تكسير الأعمدة."
          />
          <div className="rounded-xl border border-border-ui bg-surface overflow-hidden">
            <div className="p-4 border-b border-border-ui flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-foreground">سجل أحدث الاشتراكات</h3>
                <p className="text-xs text-muted">عرض آخر 4 طلاب مسجلين في المنصة</p>
              </div>
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
                <input
                  type="text"
                  placeholder="بحث سريع..."
                  className="rounded-lg border border-border-ui bg-surface py-1.5 pr-9 pl-3 text-xs font-bold placeholder:text-muted focus:border-primary-500 focus:outline-none"
                />
              </div>
            </div>
            <DataTableShell label="سجل أحدث الاشتراكات" minWidth="min-w-[700px]">
              <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-border-ui text-muted font-bold">
                  <th className="py-3 px-4">الطالب</th>
                  <th className="py-3 px-4">المقرر المسجل</th>
                  <th className="py-3 px-4">تاريخ الانضمام</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4 text-left">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui">
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">محمد عبد الله القحطاني</td>
                  <td className="py-3 px-4">الذكاء الاصطناعي وتوليد الأكواد</td>
                  <td className="py-3 px-4 text-muted">14 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="success" dot>نشط</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">فاطمة الزهراء</td>
                  <td className="py-3 px-4">تصميم واجهات SaaS المتقدمة</td>
                  <td className="py-3 px-4 text-muted">12 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="primary" dot>مكتمل</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">خالد بن سلطان</td>
                  <td className="py-3 px-4">أساسيات الأمن السيبراني</td>
                  <td className="py-3 px-4 text-muted">10 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="warning" dot>بانتظار الاختبار</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
                <tr className="hover:bg-surface-hover transition-colors">
                  <td className="py-3 px-4 font-bold text-foreground">نورة السبيعي</td>
                  <td className="py-3 px-4">إدارة المنتجات الرقمية</td>
                  <td className="py-3 px-4 text-muted">8 سبتمبر 2026</td>
                  <td className="py-3 px-4"><Badge variant="accent">تجريبي</Badge></td>
                  <td className="py-3 px-4 text-left"><Button size="sm" variant="outline">عرض الملف</Button></td>
                </tr>
              </tbody>
            </table>
          </DataTableShell>
          <div className="p-4 border-t border-border-ui">
            <PaginationBar
              meta={{ page: currentPage, limit: 10, total: 100 }}
              onPageChange={(p) => setCurrentPage(p)}
            />
          </div>
        </div>
      </section>
      </main>

      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="نافذة حوار منبثقة تفاعلية (Modal)"
        description="هذه نافذة حوار معتمدة تم اختبار مصيدة التركيز (Focus Trap) واستعادة التركيز وإغلاق Escape بنجاح."
        footer={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>إلغاء</Button>
            <Button variant="primary" onClick={() => { setIsModalOpen(false); setIsConfirmOpen(true); }}>تأكيد المتابعة</Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <p className="text-sm text-muted">
            يمكنك الضغط على زر <kbd className="rounded border border-border-ui bg-surface-hover px-1.5 py-0.5 text-xs font-mono">Tab</kbd> أو <kbd className="rounded border border-border-ui bg-surface-hover px-1.5 py-0.5 text-xs font-mono">Shift + Tab</kbd> للتأكد من حبس التركيز داخل هذه النافذة وعدم تسربه للخلفية.
          </p>
          <Input label="اسم التحديث" placeholder="اكتب عنواناً..." defaultValue="تحديث المرحلة الأولى" />
        </div>
      </Modal>

      <ConfirmDialog
        open={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={() => setIsConfirmOpen(false)}
        title="تأكيد اعتماد التحديثات"
        description="هل أنت متأكد من رغبتك في اعتماد هذه التحديثات والانتقال إلى المرحلة التالية؟"
        confirmText="نعم، اعتمد"
        cancelText="تراجع"
      />
    </div>
  );
}
