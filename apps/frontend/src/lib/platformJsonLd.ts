export const getPlatformJsonLd = (siteUrl: string) => ({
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
        "منصة للمدرسين وصنّاع المحتوى لإنشاء أكاديمياتهم وإدارة الكورسات والطلاب والمبيعات.",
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
          url: `${siteUrl}/#pricing`,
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
          name: "كيف تتحكم رِواق في الوصول إلى فيديوهات الدروس؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "تتحقق رِواق من صلاحية مشاهدة الدرس، وتستخدم روابط مؤقتة للفيديوهات المرفوعة، وتعرض علامة مائية ببيانات الطالب.",
          },
        },
        {
          "@type": "Question",
          name: "كيف يستلم المعلم أرباح اشتراكات الطلاب؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "يحوّل الطالب للمعلم ويرفع الإيصال. يفتح المحتوى بعد اعتماد المعلم للإيصال، ومنصة رِواق لا تخصم عمولة من التحويل اليدوي.",
          },
        },
        {
          "@type": "Question",
          name: "هل تدعم المنصة بنوك الأسئلة والاختبارات التفاعلية؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "تدعم الباقة الاحترافية وألترا اختبارات بأسئلة الاختيار من متعدد بتصحيح تلقائي، وأسئلة مقالية يراجعها المعلم.",
          },
        },
        {
          "@type": "Question",
          name: "هل يحتاج المعلم إلى خبرة تقنية لإنشاء أكاديميته؟",
          acceptedAnswer: {
            "@type": "Answer",
            text: "يمكن للمعلم إنشاء الأكاديمية وإعدادها ورفع المحاضرات من لوحة التحكم من دون برمجة.",
          },
        },
      ],
    },
  ],
});
