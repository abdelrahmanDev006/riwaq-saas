import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { safeJsonLd } from "@/lib/jsonLd";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import InstallAppPrompt from "@/components/InstallAppPrompt";

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const siteUrl = `https://${(process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0]}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#F8FAFC",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "أكاديمية رِواق | منصة رِواق التعليمية الذكية (Riwaq Academy)",
    template: "%s | أكاديمية رِواق التعليمية (Riwaq Academy)",
  },
  description:
    "أكاديمية رِواق التعليمية (Riwaq Academy) - المنصة السحابية الرائدة لبناء وإدارة الأكاديميات الذكية للمعلمين والمحاضرين. حماية كاملة للمحاضرات بعلامة مائية ذكية، بنوك أسئلة واختبارات MCQ، وتحصيل 100% من أرباحك مباشرة عبر المحافظ الإلكترونية وإنستاباي دون عمولات.",
  applicationName: "أكاديمية رِواق التعليمية",
  keywords: [
    // الكلمات المفتاحية باللغة العربية بجميع الأشكال الإملائية:
    "أكاديمية رواق",
    "اكاديمية رواق",
    "أكاديميه رواق",
    "اكاديميه رواق",
    "أكاديمية رِواق",
    "اكاديمية رِواق",
    "منصة رواق",
    "منصة رِواق",
    "منصه رواق",
    "منصه رِواق",
    "رواق",
    "رِواق",
    "رواق اكاديمي",
    "رواق أكاديمي",
    "منصة رواق التعليمية",
    "أكاديمية رواق التعليمية",
    "اكاديمية رواق التعليمية",
    "موقع رواق",
    "موقع أكاديمية رواق",
    "موقع اكاديمية رواق",
    "كورسات رواق",
    "منصة تعليمية",
    "إنشاء منصة تعليمية",
    "منصة كورسات",
    "تدريس أونلاين",
    "محفظة إلكترونية",
    "إنستا باي",
    "حماية الفيديوهات التعليمية",
    "منصة للمدرسين",
    "صناع المحتوى التعليمي",
    // الكلمات المفتاحية باللغة الإنجليزية:
    "Riwaq",
    "Riwaq Academy",
    "Riwaq Platform",
    "Riwaq LMS",
    "Riwaq Education",
    "Rewaq",
    "Rewaq Academy",
    "Rwaq",
    "riwaq-academy.org",
  ],
  authors: [{ name: "أكاديمية رِواق التعليمية", url: siteUrl }],
  creator: "أكاديمية رِواق التعليمية",
  publisher: "أكاديمية رِواق التعليمية",
  alternates: {
    canonical: siteUrl,
    languages: {
      "ar": siteUrl,
      "ar-EG": siteUrl,
      "en": siteUrl,
      "x-default": siteUrl,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icon.png", type: "image/png", sizes: "48x48" },
      { url: "/icon-96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    alternateLocale: ["ar", "en_US"],
    url: siteUrl,
    siteName: "أكاديمية رِواق التعليمية | Riwaq Academy",
    title: "أكاديمية رِواق | منصة رِواق التعليمية الذكية (Riwaq Academy)",
    description:
      "أكاديمية رِواق التعليمية - أنشئ أكاديميتك الذكية المستقلة في دقائق مع حماية كاملة للفيديوهات واستقبال 100% من أرباحك مباشرة دون أي عمولات.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "أكاديمية رِواق التعليمية - Riwaq Academy",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "أكاديمية رِواق | منصة رِواق التعليمية - Riwaq Academy",
    description:
      "أكاديمية رِواق التعليمية - أنشئ أكاديميتك الذكية المستقلة في دقائق مع حماية كاملة للفيديوهات ودفع مباشر دون أي عمولات.",
    images: ["/og-image.png"],
  },
  manifest: "/manifest.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "EducationalOrganization",
      "@id": `${siteUrl}/#organization`,
      name: "أكاديمية رِواق التعليمية",
      alternateName: [
        "أكاديمية رواق",
        "اكاديمية رواق",
        "أكاديميه رواق",
        "اكاديميه رواق",
        "منصة رِواق",
        "منصة رواق",
        "رِواق",
        "رواق",
        "رواق اكاديمي",
        "رواق أكاديمي",
        "Riwaq",
        "Riwaq Academy",
        "Rewaq",
        "Rewaq Academy",
        "Rwaq"
      ],
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        "@id": `${siteUrl}/#logo`,
        url: `${siteUrl}/brand/riwaq-wordmark.svg`,
        caption: "أكاديمية رِواق التعليمية - Riwaq Academy",
        width: 500,
        height: 390,
      },
      image: `${siteUrl}/og-image.png`,
      description:
        "المنصة الرائدة في تمكين المعلمين وصناع المحتوى من بناء وإدارة أكاديمياتهم التعليمية المستقلة وحماية دوراتهم من التسريب واستقبال 100% من أرباحهم.",
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "أكاديمية رِواق التعليمية",
      alternateName: [
        "أكاديمية رواق",
        "اكاديمية رواق",
        "أكاديميه رواق",
        "اكاديميه رواق",
        "منصة رِواق",
        "منصة رواق",
        "رِواق",
        "رواق",
        "Riwaq",
        "Riwaq Academy"
      ],
      description: "صرح الأكاديميات الذكية للمحاضرين والمعلمين",
      publisher: {
        "@id": `${siteUrl}/#organization`,
      },
      inLanguage: ["ar", "en"],
    },
    {
      "@type": "ItemList",
      "@id": `${siteUrl}/#sitelinks`,
      name: "أقسام منصة رِواق الرئيسية",
      itemListElement: [
        {
          "@type": "SiteNavigationElement",
          position: 1,
          name: "باقات الأسعار والاشتراك",
          description: "تعرف على باقات منصة رِواق والخدمات المشمولة لإنشاء أكاديميتك",
          url: `${siteUrl}/pricing`,
        },
        {
          "@type": "SiteNavigationElement",
          position: 2,
          name: "إنشاء حساب جديد",
          description: "ابدأ رحلتك كصانع محتوى وأنشئ أكاديميتك التعليمية الخاصة",
          url: `${siteUrl}/register`,
        },
        {
          "@type": "SiteNavigationElement",
          position: 3,
          name: "تسجيل الدخول",
          description: "سجل الدخول إلى حسابك في منصة رِواق",
          url: `${siteUrl}/login`,
        },
        {
          "@type": "SiteNavigationElement",
          position: 4,
          name: "استعادة كلمة المرور",
          description: "استعادة كلمة المرور لحسابك في منصة رِواق",
          url: `${siteUrl}/forgot-password`,
        },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${siteUrl}/#faq`,
      mainEntity: [
        {
          "@type": "Question",
          name: "ما هي منصة رِواق التعليمية؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "منصة رِواق هي صرح تعليمي ذكي يمكنك من إنشاء وإدارة أكاديميتك المستقلة بالكامل باسمك ونطاقك الخاص، وتقديم كورسات ومحاضرات واختبارات تفاعلية أونلاين.",
          },
        },
        {
          "@type": "Question",
          name: "كيف تحمي منصة رِواق فيديوهات المحاضرات من التسريب والقرصنة؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "تعتمد رِواق على أقوى درع أمان يشمل العلامة المائية الديناميكية المتحركة ببيانات الطالب، وتقييد المتصفحات وتشفير البث الرقمي لمنع برامج تسجيل الشاشة والتحميل.",
          },
        },
        {
          "@type": "Question",
          name: "كيف يستلم المعلم أرباح اشتراكات الطلاب؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "يستلم المعلم 100% من أرباحه مباشرة عبر المحفظة الإلكترونية أو إنستاباي أو الحساب البنكي دون أي عمولات أو خصومات من المنصة.",
          },
        },
        {
          "@type": "Question",
          name: "هل تدعم المنصة بنوك الأسئلة والاختبارات التفاعلية؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "نعم، توفر المنصة نظام اختبارات MCQ متقدم وتصحيحاً تلقائياً فورياً مع متابعة دقيقة لدرجات الطلاب ومستويات تقدمهم.",
          },
        },
        {
          "@type": "Question",
          name: "هل يحتاج المعلم إلى خبرة تقنية لإنشاء أكاديميته؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "إطلاقاً، يمكنك إطلاق أكاديميتك المستقلة والبدء في رفع المحاضرات واستقبال الطلاب في أقل من دقيقة واحدة وبخطوات بسيطة جداً.",
          },
        },
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="icon" type="image/png" sizes="48x48" href="/icon.png" />
        <link rel="icon" type="image/png" sizes="96x96" href="/icon-96.png" />
        <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
        <link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("riwaq_theme");if(t==="dark"){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}`,
          }}
        />
      </head>
      <body className={`${ibmPlexSansArabic.variable} antialiased min-h-screen flex flex-col`}>
        <ThemeProvider defaultTheme="light">
          <ServiceWorkerRegister />
          {children}
          <InstallAppPrompt />
        </ThemeProvider>
      </body>
    </html>
  );
}
