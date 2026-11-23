import { ClipboardCheck, Globe, ShieldCheck, Wallet } from "lucide-react";

const features = [
  {
    id: "identity",
    icon: Globe,
    title: "أكاديمية باسمك",
    description: "طلابك يدخلوا من لينك خاص بيك، ويشوفوا اسمك وشعارك وألوانك على الصفحة.",
  },
  {
    id: "security",
    icon: ShieldCheck,
    title: "إنت تختار مين يشوف دروسك",
    description: "اعرض درس مجاني للتجربة وخلّي باقي الدروس للمشتركين. اسم الطالب بيظهر على الفيديو وهو بيتفرج.",
  },
  {
    id: "revenue",
    icon: Wallet,
    title: "فلوس الكورسات بتوصلك مباشرة",
    description: "إنت بتحدد سعر الكورس، والطلاب بيدفعوا على حسابك أو محفظتك.",
  },
  {
    id: "learning",
    icon: ClipboardCheck,
    title: "اختبر طلابك وتابع تقدّمهم",
    description: "اعمل اختبار بأسئلة اختيار من متعدد تتصحّح تلقائيًا، واعرف مين اتفرّج ومين خلّص الدرس.",
  },
];

export function FeatureRows() {
  return (
    <section
      id="features"
      aria-labelledby="marketing-features-title"
      className="scroll-mt-20 border-b border-border-ui bg-background py-14 sm:py-20"
    >
      <div className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-14">
        <header className="self-start border-s-2 border-primary-600 ps-5 dark:border-primary-400">
          <h2 id="marketing-features-title" className="max-w-[13ch] text-balance text-3xl leading-tight font-extrabold text-foreground sm:text-4xl lg:text-5xl">
            كل اللي تحتاجه عشان تدير أكاديميتك
          </h2>
        </header>

        <ul className="divide-y divide-border-ui border-y border-border-ui">
          {features.map(({ id, icon: Icon, title, description }) => (
            <li key={id} className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-x-4 gap-y-1.5 py-5 sm:grid-cols-[1.5rem_minmax(8.5rem,0.85fr)_minmax(0,1.5fr)] sm:gap-x-5 sm:py-6">
              <Icon aria-hidden="true" className="col-start-1 row-start-1 mt-0.5 size-5 text-primary-600 dark:text-primary-400" />
              <h3 className="col-start-2 row-start-1 text-base leading-relaxed font-extrabold text-foreground sm:text-lg">
                {title}
              </h3>
              <p className="col-start-2 text-base leading-relaxed text-muted sm:col-start-3 sm:row-start-1">
                {description}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
