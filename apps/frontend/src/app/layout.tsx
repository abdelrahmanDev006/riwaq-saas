import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { safeJsonLd } from "@/lib/jsonLd";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import InstallAppPrompt from "@/components/InstallAppPrompt";

const cairo = Cairo({
  subsets: ["arabic"],
  variable: "--font-cairo",
  display: "swap",
});

const siteUrl = "https://riwaq-academy.org";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f19" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "منصة رِواق التعليمية | صرح الأكاديميات الذكية للمحاضرين والمعلمين",
    template: "%s | منصة رِواق التعليمية",
  },
  description:
    "أنشئ أكاديميتك التعليمية المستقلة في دقائق. احمِ فيديوهاتك بأقوى درع أمان ضد التسريب وعلامة مائية ذكية، واستقبل 100% من أرباحك مباشرة عبر فودافون كاش وإنستاباي دون أي عمولات.",
  applicationName: "منصة رِواق التعليمية",
  keywords: [
    "منصة رِواق",
    "رِواق",
    "منصة تعليمية",
    "إنشاء منصة تعليمية",
    "منصة كورسات",
    "تدريس أونلاين",
    "فودافون كاش",
    "إنستا باي",
    "حماية الفيديوهات التعليمية",
    "منصة للمدرسين",
    "Riwaq",
    "Riwaq Academy",
  ],
  authors: [{ name: "منصة رِواق", url: siteUrl }],
  creator: "منصة رِواق التعليمية",
  publisher: "منصة رِواق التعليمية",
  alternates: {
    canonical: siteUrl,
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
    url: siteUrl,
    siteName: "منصة رِواق التعليمية",
    title: "منصة رِواق التعليمية | صرح الأكاديميات الذكية للمحاضرين والمعلمين",
    description:
      "أنشئ أكاديميتك التعليمية المستقلة في دقائق مع حماية كاملة للفيديوهات، واستقبل أرباحك مباشرة عبر فودافون كاش وإنستاباي دون عمولات.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "منصة رِواق التعليمية - صرح الأكاديميات الذكية",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "منصة رِواق التعليمية | صرح الأكاديميات الذكية",
    description:
      "أنشئ أكاديميتك التعليمية المستقلة في دقائق مع حماية كاملة للفيديوهات ودفع مباشر دون أي عمولات.",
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
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "منصة رِواق التعليمية",
      alternateName: ["رِواق", "Riwaq", "Riwaq Academy"],
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        "@id": `${siteUrl}/#logo`,
        url: `${siteUrl}/logo.png`,
        caption: "منصة رِواق التعليمية",
        width: 512,
        height: 512,
      },
      image: `${siteUrl}/og-image.png`,
      description:
        "المنصة الرائدة في تمكين المعلمين وصناع المحتوى من بناء وإدارة أكاديمياتهم التعليمية المستقلة وحماية دوراتهم من التسريب واستقبال 100% من أرباحهم.",
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      url: siteUrl,
      name: "منصة رِواق التعليمية",
      alternateName: ["رِواق", "Riwaq", "Riwaq Academy"],
      description: "صرح الأكاديميات الذكية للمحاضرين والمعلمين",
      publisher: {
        "@id": `${siteUrl}/#organization`,
      },
      inLanguage: "ar",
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
            text: "يستلم المعلم 100% من أرباحه مباشرة عبر فودافون كاش أو إنستاباي أو الحساب البنكي دون أي عمولات أو خصومات من المنصة.",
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
      </head>
      <body className={`${cairo.variable} antialiased min-h-screen flex flex-col`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <ServiceWorkerRegister />
          {children}
          <InstallAppPrompt />
        </ThemeProvider>
      </body>
    </html>
  );
}
