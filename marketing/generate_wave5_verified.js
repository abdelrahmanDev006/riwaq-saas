const fs = require('fs');
const path = require('path');

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';

// ==========================================
// 1. POSTER 3K: PREREQUISITE QUIZ LOCK (Style 3)
// ==========================================
const html3k = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - شرط اجتياز الكويز لفتح الحصة التالية</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Space+Mono:wght@700&display=swap" rel="stylesheet">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px;
  height: 1350px;
  background-color: #F8FAFC;
  background-image: radial-gradient(#CBD5E1 1.5px, transparent 1.5px);
  background-size: 28px 28px;
  font-family: 'Cairo', sans-serif;
  color: #0F172A;
  padding: 80px;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.cross {
  position: absolute;
  font-family: 'Space Mono', monospace;
  font-size: 14px;
  color: #94A3B8;
  font-weight: 700;
}
.cross-tl { top: 30px; right: 30px; }
.cross-tr { top: 30px; left: 30px; }
.cross-bl { bottom: 30px; right: 30px; }
.cross-br { bottom: 30px; left: 30px; }

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1.5px solid #E2E8F0;
  padding-bottom: 24px;
}
.brand {
  font-size: 32px;
  font-weight: 900;
  color: #2563EB;
}
.meta-tag {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: #DC2626;
  background: #FEF2F2;
  border: 1px solid #FECACA;
  padding: 6px 16px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.headline-section {
  margin-top: 10px;
}
.headline-section h1 {
  font-size: 54px;
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -1px;
  color: #0F172A;
  margin-bottom: 18px;
}
.headline-section h1 span {
  color: #2563EB;
}
.headline-section p {
  font-size: 21px;
  color: #475569;
  line-height: 1.6;
  max-width: 850px;
}

/* Quiz Prerequisite Lock Widget */
.lock-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.panel-head span:last-child {
  font-family: 'Cairo', sans-serif;
  font-weight: 800;
}
.lesson-flow {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.lesson-item {
  border-radius: 14px;
  padding: 18px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.lesson-passed {
  background: #ECFDF5;
  border: 1.5px solid #A7F3D0;
}
.lesson-locked {
  background: #F8FAFC;
  border: 1.5px dashed #CBD5E1;
  opacity: 0.85;
}
.flow-meta {
  display: flex;
  align-items: center;
  gap: 16px;
}
.flow-num {
  font-family: 'Space Mono', monospace;
  font-size: 14px;
  font-weight: 900;
  padding: 6px 12px;
  border-radius: 8px;
}
.num-passed { background: #059669; color: #FFFFFF; }
.num-locked { background: #64748B; color: #FFFFFF; }
.flow-title {
  font-size: 17px;
  font-weight: 800;
  color: #0F172A;
}
.flow-sub {
  font-size: 13px;
  color: #64748B;
  margin-top: 2px;
}
.badge-status {
  font-size: 13px;
  font-weight: 800;
  padding: 6px 14px;
  border-radius: 8px;
}
.badge-unlocked { background: #D1FAE5; color: #065F46; }
.badge-lock-tag { background: #FEE2E2; color: #991B1B; border: 1px solid #FECACA; }

/* Feature 3-Grid */
.features-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.f-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 16px;
  padding: 24px;
}
.f-code {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: #2563EB;
  font-weight: 700;
  margin-bottom: 8px;
}
.f-title {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 8px;
}
.f-desc {
  font-size: 13.5px;
  color: #64748B;
  line-height: 1.5;
}

.footer {
  border-top: 1.5px solid #E2E8F0;
  padding-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cta-button {
  background: #2563EB;
  color: #FFFFFF;
  padding: 16px 36px;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 800;
  text-decoration: none;
  box-shadow: 0 4px 14px rgba(37,99,235,0.25);
}
.footer-text {
  font-size: 15px;
  font-weight: 700;
  color: #64748B;
}
</style>
</head>
<body>
<span class="cross cross-tl">+</span>
<span class="cross cross-tr">+</span>
<span class="cross cross-bl">+</span>
<span class="cross cross-br">+</span>

<div class="top-bar">
  <div class="brand">رِواق</div>
  <div class="meta-tag">PREREQUISITE LOCK // GATED PROGRESSION</div>
</div>

<div class="headline-section">
  <h1>مش هيفتح الحصة الجاية..<br><span>إلا لما يحل امتحان الحصة دي!</span></h1>
  <p>وداعاً لمراكمة الفيديوهات ومسكنات المشاهدة السريعة. في رِواق، تقدر تفعل ميزة "قفل الدرس حتى اجتياز الكويز"، وتحدد درجة النجاح ووقت الامتحان بالدقيقة، ليضمن الطالب فهم كل كلمة قبل الانتقال للدرس التالي.</p>
</div>

<div class="lock-panel">
  <div class="panel-head">
    <span>LESSON PREREQUISITE ENGINE // CONDITIONAL ACCESS</span>
    <span style="color:#2563EB; font-weight:800;">انضباط أكاديمي صارم</span>
  </div>
  <div class="lesson-flow">
    <div class="lesson-item lesson-passed">
      <div class="flow-meta">
        <div class="flow-num num-passed">01</div>
        <div>
          <div class="flow-title">المحاضرة الأولى: قوانين الحركة والسرعة النسبية</div>
          <div class="flow-sub">اجتاز الكويز بنجاح: 90% (الحد الأدنى 70%)</div>
        </div>
      </div>
      <div class="badge-status badge-unlocked">✓ تم الاجتياز والفتح</div>
    </div>
    <div class="lesson-item lesson-locked">
      <div class="flow-meta">
        <div class="flow-num num-locked">02</div>
        <div>
          <div class="flow-title">المحاضرة الثانية: تطبيقات قانون نيوتن الثاني</div>
          <div class="flow-sub">مقفولة تلقائياً حتى حل كويز المحاضرة الأولى</div>
        </div>
      </div>
      <div class="badge-status badge-lock-tag">🔒 معلقة لحين اجتياز الامتحان</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[GATED-FLOW // 01]</div>
    <div class="f-title">منع التراكم الأكاديمي</div>
    <div class="f-desc">إلزام الطالب بمذاكرة كل حصة في وقتها بدلاً من مشاهدة الكورس كله قبل الامتحان بيوم.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[PASSING-SCORE // 02]</div>
    <div class="f-title">تحديد نسبة النجاح</div>
    <div class="f-desc">حدد نسبة مئوية (مثلاً 70%) لازم الطالب يحققها لفك قفل الحصة التالية تلقائياً.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[TIME-LIMIT // 03]</div>
    <div class="f-title">مؤقت زمني للكويز</div>
    <div class="f-desc">امتحانات بوقت محدد بالدقائق تدرب الطالب على الالتزام بضغط وقت الامتحان الحقيقي.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">فعّل القفل الأكاديمي لكورساتك</a>
  <div class="footer-text">riwaq-academy.org • منظومة انضباط تعليمية ذكية</div>
</div>
</body>
</html>
`;

// ==========================================
// 2. POSTER 3L: SINGLE LESSON SALES (Style 3)
// ==========================================
const html3l = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - بيع الحصص المنفردة لطلاب الغياب</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Space+Mono:wght@700&display=swap" rel="stylesheet">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px;
  height: 1350px;
  background-color: #F8FAFC;
  background-image: radial-gradient(#CBD5E1 1.5px, transparent 1.5px);
  background-size: 28px 28px;
  font-family: 'Cairo', sans-serif;
  color: #0F172A;
  padding: 80px;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.cross {
  position: absolute;
  font-family: 'Space Mono', monospace;
  font-size: 14px;
  color: #94A3B8;
  font-weight: 700;
}
.cross-tl { top: 30px; right: 30px; }
.cross-tr { top: 30px; left: 30px; }
.cross-bl { bottom: 30px; right: 30px; }
.cross-br { bottom: 30px; left: 30px; }

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1.5px solid #E2E8F0;
  padding-bottom: 24px;
}
.brand {
  font-size: 32px;
  font-weight: 900;
  color: #2563EB;
}
.meta-tag {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: #2563EB;
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  padding: 6px 16px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.headline-section {
  margin-top: 10px;
}
.headline-section h1 {
  font-size: 54px;
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -1px;
  color: #0F172A;
  margin-bottom: 18px;
}
.headline-section h1 span {
  color: #2563EB;
}
.headline-section p {
  font-size: 21px;
  color: #475569;
  line-height: 1.6;
  max-width: 850px;
}

/* Single Lesson Purchase Widget */
.single-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.panel-head span:last-child {
  font-family: 'Cairo', sans-serif;
  font-weight: 800;
}
.ticket-row {
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  border-radius: 14px;
  padding: 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.lesson-info {
  display: flex;
  align-items: center;
  gap: 16px;
}
.badge-single {
  background: #2563EB;
  color: #FFFFFF;
  font-family: 'Cairo', sans-serif;
  font-size: 13px;
  font-weight: 800;
  padding: 6px 14px;
  border-radius: 8px;
}
.lesson-name {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
}
.lesson-desc {
  font-size: 13.5px;
  color: #64748B;
  margin-top: 2px;
}
.price-action-wrap {
  display: flex;
  align-items: center;
  gap: 16px;
}
.price-tag {
  font-size: 22px;
  font-weight: 900;
  color: #059669;
  font-family: 'Cairo', sans-serif;
}
.price-tag .curr {
  font-size: 14px;
  font-weight: 700;
  color: #64748B;
}
.btn-buy-single {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 800;
  padding: 8px 18px;
  border-radius: 8px;
}

/* Feature 3-Grid */
.features-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.f-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 16px;
  padding: 24px;
}
.f-code {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: #2563EB;
  font-weight: 700;
  margin-bottom: 8px;
}
.f-title {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 8px;
}
.f-desc {
  font-size: 13.5px;
  color: #64748B;
  line-height: 1.5;
}

.footer {
  border-top: 1.5px solid #E2E8F0;
  padding-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cta-button {
  background: #2563EB;
  color: #FFFFFF;
  padding: 16px 36px;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 800;
  text-decoration: none;
  box-shadow: 0 4px 14px rgba(37,99,235,0.25);
}
.footer-text {
  font-size: 15px;
  font-weight: 700;
  color: #64748B;
}
</style>
</head>
<body>
<span class="cross cross-tl">+</span>
<span class="cross cross-tr">+</span>
<span class="cross cross-bl">+</span>
<span class="cross cross-br">+</span>

<div class="top-bar">
  <div class="brand">رِواق</div>
  <div class="meta-tag">INDIVIDUAL LESSON SALES // RECOVERY PASS</div>
</div>

<div class="headline-section">
  <h1>طالب غاب حصة في السنتر؟<br><span>يشتريها لوحدها أونلاين ويعوضها فوراً!</span></h1>
  <p>بدل ما الطالب يفقد حلقة في المنهج أو يطلب الحصة مجاناً على الواتساب؛ في رِواق تقدر تسعّر أي محاضرة كحصة منفردة مستقلة. الطالب يدفع ثمن الحصة التي فاتته، ويفتح له الفيديو والمذكرة والكويز في ثوانٍ.</p>
</div>

<div class="single-panel">
  <div class="panel-head">
    <span>STANDALONE LESSON CHECKOUT // ON-DEMAND ACCESS</span>
    <span style="color:#059669; font-weight:800;">حل عملي للغياب والتعويض</span>
  </div>
  <div class="ticket-row">
    <div class="lesson-info">
      <div class="badge-single">حصة منفصلة</div>
      <div>
        <div class="lesson-name">محاضرة المعايرة والمسائل الكيميائية المعقدة</div>
        <div class="lesson-desc">تشمل: فيديو الشرح HD + ملزمة المسائل PDF + كويز التدريب الفوري</div>
      </div>
    </div>
    <div class="price-action-wrap">
      <div class="price-tag">60 <span class="curr">ج.م فقط</span></div>
      <div class="btn-buy-single">شراء فوري ✓</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[ABSENCE-RECOVERY // 01]</div>
    <div class="f-title">تعويض حصص الغياب</div>
    <div class="f-desc">حل مثالي لطلاب السنتر الذين تمنعهم الظروف من الحضور لتعويض الحصة أونلاين.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[TARGETED-PRICING // 02]</div>
    <div class="f-title">تسعير مخصص لكل درس</div>
    <div class="f-desc">حدد سعراً مستقلاً لكل محاضرة مهمة أو ورشة عمل دون إجبار الطالب على شراء الكورس كاملاً.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[NEW-REVENUE // 03]</div>
    <div class="f-title">مصدر دخل إضافي</div>
    <div class="f-desc">تحويل الغياب والاعتذارات من خسارة إلى مبيعات أونلاين مباشرة تضاف لأرباحك.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">فعّل بيع الحصص المنفردة</a>
  <div class="footer-text">riwaq-academy.org • مرونة تسعير تخدم كل طالب</div>
</div>
</body>
</html>
`;

// ==========================================
// 3. POSTER 3M: FREE PREVIEW LESSON (Style 3)
// ==========================================
const html3m = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - الحصة التجريبية المجانية لكل كورس</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Space+Mono:wght@700&display=swap" rel="stylesheet">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px;
  height: 1350px;
  background-color: #F8FAFC;
  background-image: radial-gradient(#CBD5E1 1.5px, transparent 1.5px);
  background-size: 28px 28px;
  font-family: 'Cairo', sans-serif;
  color: #0F172A;
  padding: 80px;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.cross {
  position: absolute;
  font-family: 'Space Mono', monospace;
  font-size: 14px;
  color: #94A3B8;
  font-weight: 700;
}
.cross-tl { top: 30px; right: 30px; }
.cross-tr { top: 30px; left: 30px; }
.cross-bl { bottom: 30px; right: 30px; }
.cross-br { bottom: 30px; left: 30px; }

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1.5px solid #E2E8F0;
  padding-bottom: 24px;
}
.brand {
  font-size: 32px;
  font-weight: 900;
  color: #2563EB;
}
.meta-tag {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: #059669;
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
  padding: 6px 16px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.headline-section {
  margin-top: 10px;
}
.headline-section h1 {
  font-size: 54px;
  font-weight: 900;
  line-height: 1.2;
  letter-spacing: -1px;
  color: #0F172A;
  margin-bottom: 18px;
}
.headline-section h1 span {
  color: #2563EB;
}
.headline-section p {
  font-size: 21px;
  color: #475569;
  line-height: 1.6;
  max-width: 850px;
}

/* Free Preview Lesson Widget */
.preview-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.panel-head span:last-child {
  font-family: 'Cairo', sans-serif;
  font-weight: 800;
}
.preview-card {
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  border-radius: 14px;
  padding: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.p-info {
  display: flex;
  align-items: center;
  gap: 16px;
}
.badge-free {
  background: #059669;
  color: #FFFFFF;
  font-family: 'Cairo', sans-serif;
  font-size: 13px;
  font-weight: 800;
  padding: 6px 14px;
  border-radius: 8px;
}
.p-title {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
}
.p-sub {
  font-size: 13.5px;
  color: #64748B;
  margin-top: 2px;
}
.btn-watch-free {
  background: #EFF6FF;
  border: 1.5px solid #BFDBFE;
  color: #2563EB;
  font-size: 14px;
  font-weight: 800;
  padding: 8px 20px;
  border-radius: 8px;
}

/* Feature 3-Grid */
.features-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.f-card {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 16px;
  padding: 24px;
}
.f-code {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: #2563EB;
  font-weight: 700;
  margin-bottom: 8px;
}
.f-title {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 8px;
}
.f-desc {
  font-size: 13.5px;
  color: #64748B;
  line-height: 1.5;
}

.footer {
  border-top: 1.5px solid #E2E8F0;
  padding-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cta-button {
  background: #2563EB;
  color: #FFFFFF;
  padding: 16px 36px;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 800;
  text-decoration: none;
  box-shadow: 0 4px 14px rgba(37,99,235,0.25);
}
.footer-text {
  font-size: 15px;
  font-weight: 700;
  color: #64748B;
}
</style>
</head>
<body>
<span class="cross cross-tl">+</span>
<span class="cross cross-tr">+</span>
<span class="cross cross-bl">+</span>
<span class="cross cross-br">+</span>

<div class="top-bar">
  <div class="brand">رِواق</div>
  <div class="meta-tag">FREE PREVIEW // HIGH CONVERSION FUNNEL</div>
</div>

<div class="headline-section">
  <h1>حصة تجريبية مجانية مفتوحة..<br><span>تفرّج الطالب على أسلوبك وتبيعه الكورس!</span></h1>
  <p>أقوى طريقة إقناع لأي طالب متردد هي التجربة الفعلية؛ في رِواق، بنقرة زر واحدة تقدر تفتح أول حصة في أي كورس كـ Free Preview بدون دفع وبدون اشتراك، الطالب يدخل يشوف جودة الشرح وسرعة المنصة ويشترك فوراً وهو مطمئن.</p>
</div>

<div class="preview-panel">
  <div class="panel-head">
    <span>COURSE ONBOARDING // FREE SAMPLE GATEWAY</span>
    <span style="color:#2563EB; font-weight:800;">إقناع فوري للطلاب الجدد</span>
  </div>
  <div class="preview-card">
    <div class="p-info">
      <div class="badge-free">مجاناً للجميع</div>
      <div>
        <div class="p-title">الحصة الأولى: مقدمة المنهج وأساسيات التفوق في الفيزياء</div>
        <div class="p-sub">متاحة للمشاهدة فوراً بدون تسجيل مسبق أو دفع أي رسوم</div>
      </div>
    </div>
    <div class="btn-watch-free">مشاهدة مجانية ▶</div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[ZERO-FRICTION // 01]</div>
    <div class="f-title">دخول فوري بدون عوائق</div>
    <div class="f-desc">الطالب يضغط على الحصة ويشاهدها فوراً لاختبار جودة الشرح والمونتاج.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[BUILD-TRUST // 02]</div>
    <div class="f-title">بناء ثقة فورية</div>
    <div class="f-desc">يزيل تردد الطالب أو ولي أمره قبل اتخاذ قرار دفع اشتراك الكورس كاملاً.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[HIGH-CONVERSION // 03]</div>
    <div class="f-title">أعلى معدل تحويل</div>
    <div class="f-desc">أثبتت التجربة أن إتاحة درس مجاني يضاعف مبيعات الكورس بمعدل 3 أضعاف.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">افتح حصتك التجريبية الآن</a>
  <div class="footer-text">riwaq-academy.org • تسويق ذكي مبني على جودة شرحك</div>
</div>
</body>
</html>
`;

// Helper for Style 4 HTML
function makeManifestoHtml(issueTag, headlineHtml, leadText, bodyText, punchlineTitle, punchlineSub, ctaText) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - ${punchlineTitle}</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Space+Mono:wght@700&display=swap" rel="stylesheet">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px;
  height: 1350px;
  background-color: #F4F4F0;
  font-family: 'Cairo', sans-serif;
  color: #0F172A;
  padding: 80px 70px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.header-meta {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  border-bottom: 2px solid #0F172A;
  padding-bottom: 18px;
}
.brand-name {
  font-size: 32px;
  font-weight: 900;
  color: #0F172A;
}
.issue-tag {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #64748B;
  letter-spacing: 1px;
}

.manifesto-body {
  display: flex;
  flex-direction: column;
  gap: 32px;
}
.headline {
  font-size: 66px;
  font-weight: 900;
  line-height: 1.15;
  color: #0F172A;
  letter-spacing: -1.5px;
}
.headline span {
  color: #2563EB;
}
.lead-paragraph {
  font-size: 24px;
  font-weight: 600;
  color: #334155;
  line-height: 1.6;
  border-right: 4px solid #0F172A;
  padding-right: 24px;
}
.body-paragraph {
  font-size: 21px;
  font-weight: 600;
  color: #475569;
  line-height: 1.6;
}

.punchline-box {
  background: #0F172A;
  color: #FFFFFF;
  border-radius: 16px;
  padding: 32px 36px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.punchline-text h3 {
  font-size: 22px;
  font-weight: 800;
  color: #FBBF24;
  margin-bottom: 6px;
}
.punchline-text p {
  font-size: 15px;
  color: #94A3B8;
  font-weight: 600;
}
.punchline-btn {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 16px;
  font-weight: 800;
  padding: 14px 28px;
  border-radius: 10px;
  text-decoration: none;
  white-space: nowrap;
}

.footer-meta {
  border-top: 1.5px solid #CBD5E1;
  padding-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  color: #64748B;
  font-weight: 700;
}
.footer-meta .url {
  font-family: 'Space Mono', monospace;
  font-size: 16px;
  color: #0F172A;
}
</style>
</head>
<body>
<div class="header-meta">
  <div class="brand-name">رِواق</div>
  <div class="issue-tag">${issueTag}</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    ${headlineHtml}
  </div>

  <div class="lead-paragraph">
    ${leadText}
  </div>

  <div class="body-paragraph">
    ${bodyText}
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>${punchlineTitle}</h3>
    <p>${punchlineSub}</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">${ctaText}</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>`;
}

// 4M: Account Sharing & Leak Prevention
const html4m = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 13: ACCOUNT INTEGRITY & PROTECTION',
  'أكونت واحد لـ 5 طلاب؟<br>في رِواق كل طالب له <span>حسابه الموثق وحده.</span>',
  'في المنصات العادية، تلاقي شلة كاملة بتشترك في حساب واحد ويتفرجوا مع بعض.. وأنت تخسر 80% من مبيعاتك الحقيقية بسبب غياب الأمان.',
  'في <b>رِواق</b>، بنينا منظومة أمان متكاملة: تدوير ذكي لجلسات الدخول (Token Rotation) لمنع تشغيل الحساب على أكثر من جهاز بالتوازي، مع غلق تلقائي للحساب عند تكرار محاولات التخمين، وعلامة مائية بكود ورقم الطالب تفضح أي محاولة لمشاركة الشاشة.',
  'احمِ مبيعاتك من المشاركة العشوائية..',
  'تدوير جلسات مشفر • كود طالب فريد • رادع حقيقي للمشاركة',
  'احمِ كورساتك الآن'
);

// 4N: Refund Guarantee & Professional Trust
const html4n = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 14: INSTITUTIONAL TRUST & REFUNDS',
  'الثقة مش مجرد كلام..<br>دورة مالية موثقة <span>تبني هيبتك في السوق.</span>',
  'ولي الأمر لما يحس إن فيه نظام رسمي بيسجل إيصالاته ويضمن حقه، بيشترك في كورساتك وهو مغمض ومطمئن 100%.',
  '<b>رِواق</b> بتوفرلك دورة محاسبية كاملة وواضحة: نظام مدمج لطلبات الاسترداد، وتوثيق دقيق لكل عملية دفع بالرقم المرجعي وإيصال المحفظة، يمنع أي خلافات مالية مع أولياء الأمور ويعطي انطباعاً بمؤسسة تعليمية كبرى تدير أمورها بنظام وحرفية.',
  'الاحترافية المالية هي أساس السمعة الطيبة..',
  'دورة إيصالات معتمدة • نظام استرداد رسمي • طمأنينة كاملة لولي الأمر',
  'أسس صرحك الموثوق'
);

// 4O: True Independence & Anti-Platform Subordination
const html4o = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 15: ARCHITECTURAL SOVEREIGNTY',
  'متكونش موظف عند منصة..<br>كن صاحب الأكاديمية <span>من الألف للياء.</span>',
  'المنصات العامة بتتعامل معاك كـ "مقدم محتوى" بيملالهم الموقع؛ لو اختلفوا معاك في سياسة أو نسبة بيقفلو حسابك وتخسر كل طلابك في ثانية.',
  'في <b>رِواق</b>، أنت مش مجرد بروفايل في قائمة مدرسين؛ أنت تمتلك بنية تحتية تعليمية مستقلة ومعزولة بالكامل عن أي منافس. قاعدتك الطلابية، شروحاتك، أرباحك، وقراراتك كلها في يدك وحدك وبكامل سيادتك.',
  'استقلاليتك هي أثمن ما تملك في رحلتك التعليمية..',
  'عزل كامل للبيانات • سيادة مطلقة للمعلم • بناء كيان يدوم باسمك',
  'امتلك أكاديميتك المستقلة'
);

// Write files
fs.writeFileSync(path.join(outDir, 'poster-3k-prerequisite-quiz-lock.html'), html3k);
fs.writeFileSync(path.join(outDir, 'poster-3l-single-lesson-sales.html'), html3l);
fs.writeFileSync(path.join(outDir, 'poster-3m-free-preview-lesson.html'), html3m);
fs.writeFileSync(path.join(outDir, 'poster-4m-account-security.html'), html4m);
fs.writeFileSync(path.join(outDir, 'poster-4n-refund-guarantee.html'), html4n);
fs.writeFileSync(path.join(outDir, 'poster-4o-independent-ownership.html'), html4o);

console.log('Successfully generated Wave 5 Verified HTML posters!');
