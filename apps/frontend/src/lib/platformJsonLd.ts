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
});
