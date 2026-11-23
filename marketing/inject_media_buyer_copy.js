const fs = require('fs');
const path = require('path');

const filePath = '/home/abdelarhman/Desktop/RIWAQ/marketing/comparison.html';
let html = fs.readFileSync(filePath, 'utf8');

// Dictionary of Media Buyer Ad Copies
const adCopies = {
  'poster-3a-anti-piracy.png': `متسيبش شروحاتك مباحة على تليجرام 🔒
في رِواق، كود ورقم الطالب بيتحرك عشوائياً على الشاشة طول وقت الحصة.. لو حد فكر يصور بكاميرا موبايله، بياناته مفضوحة في ثوانٍ.
احمِ تعبك وابدأ تجربتك المجانية 7 أيام:
🔗 riwaq-academy.org`,

  'poster-3b-exam-system.png': `بطّل تضيع ساعات في تصحيح امتحانات الورق 📝
بنك أسئلة متكامل وتصحيح آلي فوري؛ بمجرد ما الطالب يسلّم الامتحان، درجته ونموذج الإجابة بيظهروا في ثانية واحدة وبدون أي مجهود يدوي.
وفّر وقتك وجرّب كويزاتك مجاناً:
🔗 riwaq-academy.org`,

  'poster-3c-instant-payout.png': `ليه تستنى المنصة تحولك وتخصم منك 20% عمولة؟! 💳
في رِواق: الطالب بيحول على فودافون كاش أو إنستاباي بتاعك مباشرة، وتوافق بنقرة زر.. 0% عمولة مبيعات وفلوسك في جيبك لحظياً.
استلم أرباحك كاملة 100%:
🔗 riwaq-academy.org`,

  'poster-3d-assistant-control.png': `شغّل فريق مساعدين بدون ما تكشف أرقامك المالية 👥
حسابات مخصصة لمساعديك لمتابعة الطلاب ومراجعة إيصالات الدفع، مع عزل كامل لإعدادات الأكاديمية وفواتيرك وأرباحك الحساسة.
أدر فريقك بأمان واحترافية:
🔗 riwaq-academy.org`,

  'poster-3e-module-sales.png': `متخسرش الطالب اللي محتاج باب واحد بس في المنهج! 📦
ميزة رِواق الذكية: بيع الكورس كاملاً أو بيع كل وحدة وباب ومراجعة لوحدها بسعر منفصل وبنقرة زر.
ضاعف مبيعات دفعتك وسجّل مجاناً:
🔗 riwaq-academy.org`,

  'poster-3f-coupons-discounts.png': `كافئ أوائل الدفعة وشغّل عروضك بنفسك 🎟️
أنشئ أكواد خصم بنسبة مئوية أو مبلغ ثابت، وحدد عدد مرات الاستخدام وتاريخ الانتهاء في ثوانٍ من لوحة تحكمك.
أطلق أول عرض تسويقي لأكاديميتك:
🔗 riwaq-academy.org`,

  'poster-3g-lesson-discussions.png': `اخرج من دوشة شات الواتساب ورسائل نص الليل 💬
كل حصة تحتها مساحة أسئلة منظمة؛ الطالب يسأل وأنت أو مساعدك تجاوبوا، والإجابة تفضل محفوظة لكل زمايله بدون تكرار.
نظّم طلابك ووفّر وقتك:
🔗 riwaq-academy.org`,

  'poster-3h-lesson-attachments.png': `روابط جوجل درايف بتقع والمذكرات بتضيع في الشات؟ 📁
في رِواق، ارفع ملازمك وشيتات الواجب PDF تحت الفيديو مباشرة بروابط مشفرة متفتحش إلا للطالب المشترك فقط.
نظّم مذكراتك بحماية سحابية كاملة:
🔗 riwaq-academy.org`,

  'poster-3i-student-progress.png': `عارف مين من طلابك بيذاكر ومين مراكم الحصص؟ 📊
سيستم رِواق بيرصد نسبة إنجاز كل طالب بالملي: الحصص اللي شافها، الكويزات، وآخر ظهور.. تقرير رسمي جاهز لولي الأمر.
تابع دفعتك باحترافية وتفوق:
🔗 riwaq-academy.org`,

  'poster-3j-support-tickets.png': `رقمك الشخصي مش خدمة عملاء 24 ساعة 🎫
نظام تذاكر دعم فني مدمج داخل منصتك؛ استفسارات ومشاكل الطلاب بتتحل بترتيب وأولويات عن طريق فريق مساعديك.
احمِ وقتك وفعّل نظام التذاكر:
🔗 riwaq-academy.org`,

  'style-3-architectural-grid.png': `صرحك التعليمي المستقل باسمك وعلامتك التجارية 🏛️
مش مجرد صفحة؛ منصة متكاملة على نطاقك الخاص، 0% عمولة مبيعات، وتحكم كامل في طلابك ومحتواك بدون أي وسيط.
امتلك منصتك وابدأ تجربتك 7 أيام مجاناً:
🔗 riwaq-academy.org`,

  'poster-4a-financial-arithmetic.png': `15 ألف جنيه بتضيع منك كل شهر في عمولات المنصات! 💰
لو دخلك 100 ألف، المنصات بتخصم 15% إلى 30%.. في رِواق الاشتراك سنوي ثابت، و0% عمولة مهما زادت مبيعاتك.
وفّر أرباحك واحسبها صح:
🔗 riwaq-academy.org`,

  'poster-4b-data-privacy.png': `المنصات المجانية بتبيع داتا طلابك لمنافسينك! 🔒
أرقام وبيانات طلابك بيتعمل عليها إعلانات لمدرسين تانيين.. في رِواق، بياناتك مقفولة 100% ومش بنروّج لأي منافس.
احمِ طلابك وابني منصتك الخاصة:
🔗 riwaq-academy.org`,

  'poster-4c-institutional-leap.png': `مدرس كبير.. ولسه باعت لينكات يوتيوب على الواتساب؟! 🚀
الحصص بتتسرب والبراند بتاعك بيتأثر.. خطوة واحدة تنقلك لصرح أكاديمي رسمي محمي ومشرف أمام الطلاب وأولياء الأمور.
اعمل النقلة المؤسسية دلوقتي:
🔗 riwaq-academy.org`,

  'poster-4d-free-trap.png': `لو المنصة ببلاش.. اعرف إنك أنت وطلابك البضاعة ⚠️
التسجيل المجاني وراه 30% عمولات وتأجير داتا وتدخل في أسعارك.. في رِواق اشتراك سنوي شفاف وسيادة كاملة ليك.
كن صاحب المنصة مش بضاعة:
🔗 riwaq-academy.org`,

  'poster-4e-digital-asset.png': `السنين اللي بتشرح فيها.. بتبني في أصل مين؟ 🏛️
في السناتر والمنصات العامة، أول ما توقف شرح دخلك بيقف.. في رِواق بتبني مكتبة كورسات وبنك أسئلة يفضل أصل ثابت باسمك.
ابني أصلك الرقمي اليوم:
🔗 riwaq-academy.org`,

  'poster-4f-student-experience.png': `طالبك بيدفع عشان يتعلم.. مش عشان الموقع يهنّج في وشه ⚡
منصة بتفتح في أقل من ثانية، مشغل فيديو فائق السرعة على الموبايل، وواجهة نظيفة بدون إعلانات تشتت التركيز.
فرّق في تجربة طلابك وجرّب مجاناً:
🔗 riwaq-academy.org`,

  'poster-4g-free-trial.png': `جرّب كل ميزات المنصة 7 أيام مجاناً بدون كارت بنكي 🎁
ارفع كورساتك، جرّب الكويزات والعلامة المائية بنفسك قبل ما تدفع أي مليم.. مفيش أي التزام مالي.
سجّل أكاديميتك في دقيقتين:
🔗 riwaq-academy.org`,

  'poster-4h-premium-positioning.png': `قيمتك مش رخيصة.. متخليش المنصات الشعبية تنزل من قدرك 👑
علمك وخبرتك ميتحطوش في أسواق بتحرق أسعار الكورسات.. رِواق بتديك صرح نخبوي مستقل يفرض احترام وقيمة مادتك.
ابني منصتك بالمستوى اللي تستحقه:
🔗 riwaq-academy.org`,

  'poster-4i-goodbye-center-drama.png': `كفاية تضييع صحة في السفر وخناقات قاعات السناتر 🎙️
اشرح من استوديو هادئ في بيتك، ووصل لآلاف الطلاب في كل المحافظات، واستلم 100% من دخلك بدون اقتطاع قاعات.
ابني إمبراطوريتك أونلاين:
🔗 riwaq-academy.org`,

  'poster-4j-google-seo.png': `لما الطالب يبحث عن اسمك في جوجل.. يوصلك في أول نتيجة 🔍
بنوفرلك تهيئة SEO كاملة باسمك ومادتك؛ كل يوم بيجيلك طلاب جدد بيبحثوا عن شرحك مباشرة وبدون ما تصرف مليم إعلانات.
تصدّر نتائج البحث دلوقتي:
🔗 riwaq-academy.org`,

  'poster-4k-student-reviews.png': `تقييمات طلابك الـ 5 نجوم.. أقوى تسويق يبيع كورسات الدفعة الجاية ⭐
نظام تقييمات موثق للطلاب المشتركين فقط، بيبني ثقة فورية مع كل زائر جديد وولي أمر بدون كلام إعلانات مبالغ فيه.
اجمع تقييمات طلابك الحقيقية:
🔗 riwaq-academy.org`,

  'poster-4l-egp-pricing.png': `اشتراكك السنوي بالجنيه المصري.. ثابت ومفيش مفاجآت دولار 🇪🇬
انسي تغير أسعار الصرف ورسوم تدبير العملة؛ اشتراك محدد ومعروف مع شهرين مجاناً و0% عمولة على المبيعات.
استقرار مالي وتشغيل بدون قلق:
🔗 riwaq-academy.org`,

  'style-4-editorial-manifesto.png': `منصتك مش يافطة.. منصتك هي اسمك وتعب سنينك 📜
توقف عن بناء علامات المنصات العامة.. امتلك صرحك التعليمي المستقل، واحتفظ بكامل أرباحك وسيادتك الرقمية.
انضم لنخبة المعلمين المستقلين:
🔗 riwaq-academy.org`
};

// 1. Add CSS styles for Ad Copy Box if not present
const adCopyCss = `
/* Media Buyer Ad Copy Box */
.ad-copy-box {
  background: #F8FAFC;
  border: 1.5px dashed #CBD5E1;
  border-radius: 14px;
  padding: 16px;
  margin: 18px 0 22px;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}
.ad-copy-box:hover {
  border-color: #2563EB;
  background: #F1F5F9;
}
.ad-copy-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.ad-copy-tag {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  font-weight: 700;
  color: #1E40AF;
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  padding: 4px 10px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}
.btn-copy {
  background: #0F172A;
  color: #FFFFFF;
  border: none;
  font-family: 'Cairo', sans-serif;
  font-size: 12.5px;
  font-weight: 800;
  padding: 6px 14px;
  border-radius: 8px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s ease;
}
.btn-copy:hover {
  background: #2563EB;
  transform: scale(1.02);
}
.ad-copy-text {
  font-size: 14px;
  line-height: 1.7;
  color: #1E293B;
  white-space: pre-line;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  padding: 14px;
  border-radius: 10px;
  font-weight: 600;
}
`;

if (!html.includes('.ad-copy-box')) {
  html = html.replace('</style>', `${adCopyCss}\n</style>`);
}

// 2. Add copyAdText JS function if not present
const copyScript = `
function copyAdText(btn) {
  const box = btn.closest('.ad-copy-box');
  const text = box.querySelector('.ad-copy-text').innerText;
  navigator.clipboard.writeText(text).then(() => {
    const orig = btn.innerHTML;
    btn.innerHTML = '✓ تم النسخ للحافظة!';
    btn.style.background = '#059669';
    setTimeout(() => {
      btn.innerHTML = orig;
      btn.style.background = '#0F172A';
    }, 2500);
  }).catch(err => {
    alert('فشل النسخ التلقائي، يرجى التحديد والنسخ يدوياً');
  });
}
`;

if (!html.includes('function copyAdText')) {
  html = html.replace('function filterGallery', `${copyScript}\nfunction filterGallery`);
}

// 3. Inject Ad Copy box into each card
for (const [imgName, copy] of Object.entries(adCopies)) {
  // Find card block containing imgName
  const regex = new RegExp(`(<img[^>]*src=["']${imgName}["'][^>]*>[\\s\\S]*?<div class=["']card-desc["'][\\s\\S]*?<\\/div>\\s*<\\/div>)(\\s*<div class=["']actions["'])`, 'i');
  
  const match = html.match(regex);
  if (match) {
    // Check if ad-copy-box already injected
    if (!match[0].includes('ad-copy-box')) {
      const adBoxHtml = `
          <!-- Media Buyer Ad Copy -->
          <div class="ad-copy-box">
            <div class="ad-copy-header">
              <span class="ad-copy-tag">🎯 كابشن إعلاني سريع (Media Buyer Ready)</span>
              <button class="btn-copy" onclick="copyAdText(this)">📋 نسخ الكابشن</button>
            </div>
            <div class="ad-copy-text">${copy}</div>
          </div>
`;
      html = html.replace(regex, `$1${adBoxHtml}$2`);
      console.log(`Injected copy for: ${imgName}`);
    } else {
      console.log(`Already has copy: ${imgName}`);
    }
  } else {
    console.warn(`Card not matched for: ${imgName}`);
  }
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('Successfully updated comparison.html with media buyer ad copies!');
