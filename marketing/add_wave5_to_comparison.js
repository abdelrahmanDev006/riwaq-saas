const fs = require('fs');
const path = require('path');

const filePath = '/home/abdelarhman/Desktop/RIWAQ/marketing/comparison.html';
let html = fs.readFileSync(filePath, 'utf8');

// 1. Update Header counts (24 -> 30, 11 -> 14, 13 -> 16)
html = html.replace('معرض بوسترات رِواق المعتمدة 🚀 (24 بوستراً حقيقياً 100%)', 'معرض بوسترات رِواق المعتمدة 🚀 (30 بوستراً حقيقياً 100%)');
html = html.replace('<span class="stat-num">24</span>', '<span class="stat-num">30</span>');
html = html.replace('عرض الكل (24)', 'عرض الكل (30)');
html = html.replace('📐 النمط الشبكي (11)', '📐 النمط الشبكي (14)');
html = html.replace('📰 المانيفستو (13)', '📰 المانيفستو (16)');
html = html.replace('11 VERIFIED TECHNICAL POSTERS', '14 VERIFIED TECHNICAL POSTERS');
html = html.replace('13 VERIFIED EDITORIAL POSTERS', '16 VERIFIED EDITORIAL POSTERS');
html = html.replace('const total = 24;', 'const total = 30;');

// Helper to generate Card HTML with Tracker and Ad Copy
function makeCardHtml(id, imgName, styleClass, badgeText, title, desc, adCopy, htmlFile) {
  return `
      <!-- ${id.toUpperCase()} -->
      <div class="card" data-poster-id="${id}">
        <div class="card-img-wrap">
          <div class="published-badge-ribbon">✓ تم النشر</div>
          <img src="${imgName}">
        </div>
        <div class="card-body">
          <div>
            <div class="card-top-row">
              <span class="style-badge ${styleClass}">${badgeText}</span>
              <button class="btn-publish-toggle" onclick="togglePublish('${id}')">
                <span class="checkbox-icon">✓</span>
                <span class="publish-label">تحديد كـ تم النشر</span>
              </button>
            </div>
            <div class="card-title">${title}</div>
            <div class="card-desc">${desc}</div>
          </div>
          <!-- Media Buyer Ad Copy -->
          <div class="ad-copy-box">
            <div class="ad-copy-header">
              <span class="ad-copy-tag">🎯 كابشن إعلاني سريع (Media Buyer Ready)</span>
              <button class="btn-copy" onclick="copyAdText(this)">📋 نسخ الكابشن</button>
            </div>
            <div class="ad-copy-text">${adCopy}</div>
          </div>

          <div class="actions">
            <a class="btn-dl" href="${imgName}" download>تحميل البوستر HD</a>
            <a class="btn-code" href="${htmlFile}" target="_blank">معاينة الـ HTML</a>
          </div>
        </div>
      </div>
`;
}

// 2. Generate Style 3 Cards (3K, 3L, 3M)
const card3k = makeCardHtml(
  'p-3k',
  'poster-3k-prerequisite-quiz-lock.png',
  'tag-grid',
  'STYLE 03K // PREREQUISITE QUIZ LOCK',
  'مش هيفتح الحصة الجاية.. إلا لما يحل امتحان الحصة دي!',
  'ميزة القفل الأكاديمي المشروط: منع الانتقال للدرس التالي إلا بعد اجتياز كويز الدرس الحالي بنسبة نجاح محددة ووقت زمني بالدقيقة.',
  `مش هيفتح الحصة الجاية إلا لما يحل امتحان الحصة دي! 🔒
في رِواق، تقدر تقفل الدرس القادم بشرط اجتياز كويز الدرس الحالي وتحدد درجة النجاح ووقت الامتحان بالدقيقة.
اضبط انضباط دفعتك وابدأ تجربتك المجانية:
🔗 riwaq-academy.org`,
  'poster-3k-prerequisite-quiz-lock.html'
);

const card3l = makeCardHtml(
  'p-3l',
  'poster-3l-single-lesson-sales.png',
  'tag-grid',
  'STYLE 03L // INDIVIDUAL LESSON SALES',
  'طالب غاب حصة في السنتر؟ يشتريها لوحدها أونلاين ويعوضها فوراً!',
  'ميزة بيع الحصص المنفردة: تسعير المحاضرات بشكل مستقل لتمكين طلاب الغياب من تعويض ما فاتهم دون إجبارهم على شراء الكورس كاملاً.',
  `طالب غاب حصة في السنتر؟ يشتريها لوحدها أونلاين فوراً! 🎫
ميزة بيع الحصص المنفردة: الطالب يدفع ثمن الحصة اللي فاتته بس، ويفتحله الفيديو والمذكرة والكويز بدون إجبار على الكورس كامل.
حوّل الغياب لأرباح وفعّل الميزة:
🔗 riwaq-academy.org`,
  'poster-3l-single-lesson-sales.html'
);

const card3m = makeCardHtml(
  'p-3m',
  'poster-3m-free-preview-lesson.png',
  'tag-grid',
  'STYLE 03M // FREE PREVIEW LESSON',
  'حصة تجريبية مجانية مفتوحة.. تفرّج الطالب على أسلوبك وتبيعه الكورس!',
  'ميزة المعاينة المجانية (Free Preview): إتاحة أول حصة في أي كورس للمشاهدة الفورية بدون تسجيل أو دفع لبناء ثقة ومضاعفة المبيعات.',
  `حصة تجريبية مجانية مفتوحة تفرّج الطالب على أسلوبك وتبيعه الكورس! 🎁
افتح أول محاضرة في أي كورس كـ Free Preview بدون دفع وبدون تسجيل مسبق، ترفع مبيعاتك 3 أضعاف.
جرّب إمكانيات رِواق 7 أيام مجاناً:
🔗 riwaq-academy.org`,
  'poster-3m-free-preview-lesson.html'
);

// Insert 3K, 3L, 3M before p-3-found (Style 3 Original)
const style3FoundAnchor = '<!-- P-3-FOUND -->';
const style3FoundFallback = '<div class="card" data-poster-id="p-3-found">';

if (html.includes(style3FoundAnchor)) {
  html = html.replace(style3FoundAnchor, `${card3k}\n${card3l}\n${card3m}\n${style3FoundAnchor}`);
} else if (html.includes(style3FoundFallback)) {
  html = html.replace(style3FoundFallback, `${card3k}\n${card3l}\n${card3m}\n${style3FoundFallback}`);
} else {
  console.warn('Could not locate Style 3 foundation card anchor');
}

// 3. Generate Style 4 Cards (4M, 4N, 4O)
const card4m = makeCardHtml(
  'p-4m',
  'poster-4m-account-security.png',
  'tag-manifesto',
  'STYLE 04M // ACCOUNT INTEGRITY',
  'أكونت واحد لـ 5 طلاب؟ في رِواق كل طالب له حسابه الموثق وحده',
  'حماية الأصول ومنع المشاركة العشوائية: تدوير مشفر لجلسات الدخول وغلق فوري عند التخمين، مع علامة مائية ذكية بكود الطالب تفضح تصوير الشاشة.',
  `أكونت واحد لـ 5 طلاب يتفرجوا سوا؟ مش في رِواق! 🚫
تدوير جلسات مشفر يمنع فتح الحساب على جهازين في نفس الوقت، مع علامة مائية بكود ورقم الطالب تفضح أي محاولة تصوير.
احمِ مبيعات كورساتك من المشاركة:
🔗 riwaq-academy.org`,
  'poster-4m-account-security.html'
);

const card4n = makeCardHtml(
  'p-4n',
  'poster-4n-refund-guarantee.png',
  'tag-manifesto',
  'STYLE 04N // INSTITUTIONAL TRUST & REFUNDS',
  'الثقة مش مجرد كلام.. دورة مالية موثقة تبني هيبتك في السوق',
  'نظام استرداد وتوثيق رسمي للإيصالات: أمان مالي كامل وشفافية محاسبية تمنع النزاعات وتعطي انطباعاً بمؤسسة تعليمية رصينة وموثوقة.',
  `الثقة مش كلام.. دورة مالية ونظام استرداد رسمي يبني هيبتك 🛡️
توثيق دقيق لكل عملية دفع بإيصال المحفظة والرقم المرجعي، مع نظام مدمج لطلبات الاسترداد يعطي طمأنينة كاملة لولي الأمر.
أدر أكاديميتك باحترافية كبرى المؤسسات:
🔗 riwaq-academy.org`,
  'poster-4n-refund-guarantee.html'
);

const card4o = makeCardHtml(
  'p-4o',
  'poster-4o-independent-ownership.png',
  'tag-manifesto',
  'STYLE 04O // ARCHITECTURAL SOVEREIGNTY',
  'متكونش موظف عند منصة.. كن صاحب الأكاديمية من الألف للياء',
  'استقلالية المعلم الرقمية: التحرر من التبعية للمنصات العامة وامتلاك بنية تحتية تعليمية معزولة بالكامل تحفظ تعبك واسمك وأرباحك للأبد.',
  `متكونش موظف عند منصة.. كن صاحب الأكاديمية من الألف للياء 🏛️
في رِواق، أنت مش مجرد اسم في قائمة؛ أنت تمتلك بنية تحتية تعليمية مستقلة، بقاعدتك الطلابية وسيادتك وأرباحك كاملة 100%.
امتلك صرحك المستقل اليوم:
🔗 riwaq-academy.org`,
  'poster-4o-independent-ownership.html'
);

// Insert 4M, 4N, 4O before p-4-found (Style 4 Original)
const style4FoundAnchor = '<!-- P-4-FOUND -->';
const style4FoundFallback = '<div class="card" data-poster-id="p-4-found">';

if (html.includes(style4FoundAnchor)) {
  html = html.replace(style4FoundAnchor, `${card4m}\n${card4n}\n${card4o}\n${style4FoundAnchor}`);
} else if (html.includes(style4FoundFallback)) {
  html = html.replace(style4FoundFallback, `${card4m}\n${card4n}\n${card4o}\n${style4FoundFallback}`);
} else {
  console.warn('Could not locate Style 4 foundation card anchor');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('Successfully added Wave 5 cards to comparison.html!');
