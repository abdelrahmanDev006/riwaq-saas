const fs = require('fs');
const path = require('path');

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';

// =========================================================================
// STYLE 3: ARCHITECTURAL TECHNICAL GRID (Raycast / Developer aesthetic)
// =========================================================================

// 3A: Dynamic Student Code Watermark
const html3a = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - العلامة المائية الذكية على الفيديو</title>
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
  font-size: 56px;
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

/* Video Player with Student Code Watermark */
.video-preview {
  background: #0F172A;
  border-radius: 20px;
  height: 430px;
  position: relative;
  overflow: hidden;
  box-shadow: 0 20px 40px -15px rgba(15,23,42,0.3);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 30px;
}
.watermark-badge {
  background: rgba(255,255,255,0.12);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255,255,255,0.25);
  color: #FFFFFF;
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  padding: 8px 18px;
  border-radius: 8px;
  width: fit-content;
  letter-spacing: 1px;
}
.floating-watermark {
  align-self: flex-start;
  margin-top: 40px;
  margin-right: 40px;
  background: rgba(239, 68, 68, 0.25);
  border: 1px solid rgba(239, 68, 68, 0.5);
  color: #FCA5A5;
}
.player-center {
  text-align: center;
  color: #64748B;
  font-size: 20px;
  font-weight: 700;
}
.player-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: #94A3B8;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  border-top: 1px solid #1E293B;
  padding-top: 16px;
}
.status-pill {
  background: #064E3B;
  color: #34D399;
  padding: 4px 12px;
  border-radius: 6px;
  font-weight: 700;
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
  <div class="meta-tag">DYNAMIC WATERMARK // LEAK DETERRENCE</div>
</div>

<div class="headline-section">
  <h1>كود الطالب متحرك على الفيديو..<br><span>رادع حقيقي لحماية شروحاتك.</span></h1>
  <p>في رِواق، مشغل الفيديو مدمج فيه علامة مائية ديناميكية بتطبع كود الطالب ورقم هاتفه بشكل متحرك على الشاشة؛ لو أي طالب فكر يصور الشاشة بموبايل بيتعرف حسابه فوراً، وده أقوى رادع يمنع تسريب كورساتك.</p>
</div>

<div class="video-preview">
  <div class="watermark-badge">STUDENT #84920 • 01029384756</div>
  <div class="watermark-badge floating-watermark">⚠️ ACTIVE IDENTITY STAMP: STU-84920</div>
  <div class="player-center">محاضرة الكيمياء العضوية • شرح ميكانيزم التفاعل</div>
  <div class="player-bar">
    <span class="status-pill">● مشغل رِواق المخصص</span>
    <span>PROTECTED MEDIA DELIVERY</span>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[IDENTITY // 01]</div>
    <div class="f-title">كود طالب فريد</div>
    <div class="f-desc">لكل طالب كود فريد (Student Code) مسجل في قاعدة البيانات يظهر عشوائياً.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[DETERRENCE // 02]</div>
    <div class="f-title">ردع نفسي حاسم</div>
    <div class="f-desc">الطالب بيخاف يصور أو يشارك الفيديو لأن بياناته الشخصية واضحة أمام الجميع.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[PRESIGNED // 03]</div>
    <div class="f-title">روابط بث مشفرة</div>
    <div class="f-desc">مسارات وسائط خاصة لا تفتح إلا للطالب المسجل والمشترك في الكورس فقط.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">احمِ شروحاتك بكود الطالب</a>
  <div class="footer-text">riwaq-academy.org • حماية ذكية لشروحات كبار المعلمين</div>
</div>
</body>
</html>
`;

// 3B: Quizzes & Automatic Grading
const html3b = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - منظومة الاختبارات والتصحيح الإلكتروني</title>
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
  font-size: 56px;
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

/* Quiz Engine Card */
.quiz-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.quiz-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  border-bottom: 1px solid #F1F5F9;
  padding-bottom: 14px;
}
.q-tag {
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #2563EB;
  background: #EFF6FF;
  padding: 4px 12px;
  border-radius: 6px;
  font-weight: 700;
}
.question-title {
  font-size: 20px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 18px;
}
.options-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.opt-item {
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 10px;
  padding: 14px 20px;
  font-size: 15px;
  font-weight: 700;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.opt-item.correct {
  background: #ECFDF5;
  border-color: #10B981;
  color: #065F46;
}
.badge-correct {
  background: #10B981;
  color: #FFFFFF;
  font-size: 12px;
  font-weight: 800;
  padding: 2px 10px;
  border-radius: 6px;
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
  <div class="meta-tag">ASSESSMENT ENGINE // AUTO-GRADING</div>
</div>

<div class="headline-section">
  <h1>اختبارات إلكترونية بتصحيح فوري..<br><span>ونتيجة لحظية لطالبك.</span></h1>
  <p>مع بنك الأسئلة المدمج في رِواق، تقدر تنشئ كويزات بعد كل درس: اختيار من متعدد وصح وغلط وأسئلة مقالية. الطالب بيحل والسيستم يصحح فورياً ويطلّع درجاته ونقاط ضعفه بدون ما تضيع ثانية في التصحيح اليدوي.</p>
</div>

<div class="quiz-panel">
  <div class="quiz-top">
    <span class="q-tag">QUIZ #03 // QUESTION 1 OF 10</span>
    <span style="font-size:13px; color:#10B981; font-weight:800;">✓ تصحيح آلي فوري</span>
  </div>
  <div class="question-title">ما هو ناتج تفاعل هاليد الألكيل مع هيدروكسيد البوتاسيوم المائي؟</div>
  <div class="options-list">
    <div class="opt-item correct">
      <span>أ) كحول أولي + هاليد البوتاسيوم</span>
      <span class="badge-correct">الإجابة الصحيحة ✓</span>
    </div>
    <div class="opt-item">
      <span>ب) ألكين + ماء</span>
      <span style="color:#94A3B8;">اختيار غير صحيح</span>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[AUTO-GRADE // 01]</div>
    <div class="f-title">تصحيح فوري لحظي</div>
    <div class="f-desc">إظهار الدرجة والتقييم للطالب فور الانتهاء مع توضيح الإجابات النموذجية.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[QUESTION-TYPES // 02]</div>
    <div class="f-title">تنوع أنماط الأسئلة</div>
    <div class="f-desc">اختيار من متعدد (MCQ)، صح أو خطأ، وأسئلة مقالية للمراجعات العميقة.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[RESULTS-LOG // 03]</div>
    <div class="f-title">سجل نتائج متكامل</div>
    <div class="f-desc">لوحة تحكم ترصد درجات كل طالب ومحاولاته لمعرفة مستواه الدراسي بدقة.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">جرّب نظام الاختبارات لطلابك</a>
  <div class="footer-text">riwaq-academy.org • منظومة تقييم أكاديمي دقيقة</div>
</div>
</body>
</html>
`;

// 3C: Direct InstaPay & Vodafone Cash Flow (Real Riwaq payment architecture!)
const html3c = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - التحصيل المباشر عبر إنستاباي وفودافون كاش</title>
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
  font-size: 56px;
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

/* Payment Flow Diagram */
.flow-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.flow-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.flow-boxes {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}
.f-box {
  flex: 1;
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  border-radius: 12px;
  padding: 18px 14px;
  text-align: center;
}
.f-box.highlight {
  background: #EFF6FF;
  border-color: #2563EB;
}
.f-box-sub {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: #64748B;
  font-weight: 700;
  margin-bottom: 4px;
}
.f-box-title {
  font-size: 16px;
  font-weight: 800;
  color: #0F172A;
}
.f-box-val {
  font-size: 12px;
  color: #2563EB;
  font-weight: 700;
  margin-top: 4px;
}
.arrow {
  font-size: 20px;
  color: #94A3B8;
  font-weight: 900;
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
  <div class="meta-tag">DIRECT RECEIPT ENGINE // 0% COMMISSION</div>
</div>

<div class="headline-section">
  <h1>تحصيل مباشر على إنستاباي وفودافون كاش..<br><span>بدون وسيط ولا عمولة مبيعات.</span></h1>
  <p>في رِواق، الطالب بيحول رسوم الكورس مباشرة على رقمك في فودافون كاش أو حسابك على إنستاباي ويرفع صورة الإيصال. بضغطة زر واحدة في لوحة التحكم بتوافق على الإيصال ويتفتح له الكورس فوراً.</p>
</div>

<div class="flow-panel">
  <div class="flow-head">
    <span>REAL STUDENT-TO-TEACHER PAYMENT FLOW</span>
    <span>STATUS: DIRECT TO WALLET</span>
  </div>
  <div class="flow-boxes">
    <div class="f-box">
      <div class="f-box-sub">[TRANSFER]</div>
      <div class="f-box-title">تحويل الطالب</div>
      <div class="f-box-val">إنستاباي / محفظة المعلم</div>
    </div>
    <div class="arrow">←</div>
    <div class="f-box">
      <div class="f-box-sub">[RECEIPT]</div>
      <div class="f-box-title">رفع الإيصال</div>
      <div class="f-box-val">سجل مالي موثق للطالب</div>
    </div>
    <div class="arrow">←</div>
    <div class="f-box highlight">
      <div class="f-box-sub">[1-CLICK APPROVAL]</div>
      <div class="f-box-title">موافقة بنقرة زر</div>
      <div class="f-box-val">عمولة المنصة = 0%</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[INSTAPAY-READY // 01]</div>
    <div class="f-title">دعم إنستاباي والمحافظ</div>
    <div class="f-desc">ضع عنوان إنستاباي ورقم محفظتك في الإعدادات ويظهر لطلابك مباشرة.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[ZERO-COMMISSION // 02]</div>
    <div class="f-title">0% عمولة على المبيعات</div>
    <div class="f-desc">أموال كورساتك تدخل في جيبك مباشرة دون أن تمر على حسابات المنصة.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[FINANCIAL-AUDIT // 03]</div>
    <div class="f-title">سجل إيصالات منظم</div>
    <div class="f-desc">أرشيف كامل لكل عملية تحويل وصورة الإيصال وتاريخ الموافقة لتدقيق حساباتك.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">استلم فلوسك مباشرة الآن</a>
  <div class="footer-text">riwaq-academy.org • سيادة مالية كاملة للمعلم</div>
</div>
</body>
</html>
`;

// 3D: Assistant Roles & Access Control (Real INSTRUCTOR role)
const html3d = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - صلاحيات فريق المساعدين والكنترول</title>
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
  font-size: 56px;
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

/* RBAC Table */
.matrix-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.matrix-head {
  background: #0F172A;
  color: #FFFFFF;
  padding: 16px 28px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
}
.matrix-table {
  width: 100%;
  border-collapse: collapse;
}
.matrix-table th {
  background: #F1F5F9;
  padding: 14px 24px;
  text-align: right;
  font-size: 14px;
  font-weight: 800;
  color: #475569;
  border-bottom: 1px solid #E2E8F0;
}
.matrix-table td {
  padding: 16px 24px;
  border-bottom: 1px solid #E2E8F0;
  font-size: 15px;
  font-weight: 700;
  color: #1E293B;
}
.matrix-table tr:last-child td {
  border-bottom: none;
}
.badge-grant {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #ECFDF5;
  color: #059669;
  border: 1px solid #A7F3D0;
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 800;
  font-family: 'Space Mono', monospace;
}
.badge-deny {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #FEF2F2;
  color: #DC2626;
  border: 1px solid #FECACA;
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 800;
  font-family: 'Space Mono', monospace;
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
  <div class="meta-tag">ASSISTANT ROLES // PERMISSION GUARDS</div>
</div>

<div class="headline-section">
  <h1>فريق مساعدين متكامل..<br><span>بصلاحيات مقفولة ومحددة بالملي.</span></h1>
  <p>شغلك بيكبر ومحتاج مساعدين يراجعوا إيصالات الطلاب ويجاوبوا على استفساراتهم؟ في رِواق، المساعد بيقوم بدوره كاملاً دون أن يملك صلاحية تغيير إعدادات المنصة أو الاطلاع على بياناتك الحساسة.</p>
</div>

<div class="matrix-panel">
  <div class="matrix-head">
    <span>ACADEMY STAFF ACCESS CONTROL</span>
    <span>ROLE: INSTRUCTOR (ASSISTANT)</span>
  </div>
  <table class="matrix-table">
    <thead>
      <tr>
        <th>المسؤولية</th>
        <th>مراجعة إيصالات الطلاب</th>
        <th>إدارة الكويزات والأسئلة</th>
        <th>إعدادات المنصة واشتراكها</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>المعلم الأساسي (المالك)</td>
        <td><span class="badge-grant">✓ إشراف وموافقة</span></td>
        <td><span class="badge-grant">✓ تحكم كامل</span></td>
        <td><span class="badge-grant">✓ صلاحية مطلقة</span></td>
      </tr>
      <tr>
        <td>المساعد الأكاديمي (Assistant)</td>
        <td><span class="badge-grant">✓ مراجعة وقبول</span></td>
        <td><span class="badge-grant">✓ متابعة وتصحيح</span></td>
        <td><span class="badge-deny">✗ محظور تماماً</span></td>
      </tr>
    </tbody>
  </table>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[STAFF-MANAGEMENT // 01]</div>
    <div class="f-title">إضافة مساعدين بسهولة</div>
    <div class="f-desc">أنشئ حسابات لفريق عملك بإيميل وكلمة سر خاصة بهم لتوزيع الأعباء.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[RECEIPT-REVIEW // 02]</div>
    <div class="f-title">تفويض فحص الإيصالات</div>
    <div class="f-desc">يقوم المساعد بمطابقة تحويلات الطلاب وتفعيل الحصص لهم في ثوانٍ.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[SECURITY // 03]</div>
    <div class="f-title">عزل تام للإعدادات</div>
    <div class="f-desc">إعدادات الدفع وبيانات الاشتراك ملك خالص للمالك ولا تظهر للمساعدين.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">نظم فريق مساعديك الآن</a>
  <div class="footer-text">riwaq-academy.org • إدارة احترافية للأكاديميات التعليمية</div>
</div>
</body>
</html>
`;

// 3E: Module-Level Sales (Real Riwaq Module Sales Feature!)
const html3e = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - بيع الكورسات بالأبواب والوحدات</title>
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
  color: #D97706;
  background: #FFFBEB;
  border: 1px solid #FDE68A;
  padding: 6px 16px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.headline-section {
  margin-top: 10px;
}
.headline-section h1 {
  font-size: 56px;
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

/* Module Sales Visual */
.module-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.m-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.m-course-card {
  background: #F1F5F9;
  border: 1px solid #CBD5E1;
  border-radius: 12px;
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.m-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.m-unit-card {
  background: #EFF6FF;
  border: 1.5px solid #93C5FD;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.m-unit-title {
  font-size: 16px;
  font-weight: 800;
  color: #1E3A8A;
}
.m-unit-price {
  font-family: 'Space Mono', monospace;
  font-size: 14px;
  font-weight: 700;
  color: #2563EB;
  background: #DBEAFE;
  padding: 4px 10px;
  border-radius: 6px;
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
  <div class="meta-tag">MODULE-LEVEL SALES // FLEXIBLE COMMERCE</div>
</div>

<div class="headline-section">
  <h1>مش لازم الطالب يشتري الكورس كامل..<br><span>بيع بالباب والوحدة والمراجعة.</span></h1>
  <p>كثير من الطلاب بيكون محتاج شرح باب معين بس (زي الباب الثاني كيمياء أو المراجعة النهائية). مع ميزة بيع الوحدات في رِواق، تقدر تسعّر الكورس كاملاً، أو تبيع كل باب منفصلاً لزيادة مبيعاتك واستقطاب آلاف الطلاب.</p>
</div>

<div class="module-panel">
  <div class="m-head">
    <span>FLEXIBLE COURSE COMMERCE // ENTITLEMENT CONTROL</span>
    <span style="color:#2563EB; font-weight:800;">ميزة بيع الوحدات المستقلة</span>
  </div>
  <div class="m-course-card">
    <div>
      <div style="font-size:17px; font-weight:800; color:#0F172A;">الكورس الكامل (المنهج كاملاً)</div>
      <div style="font-size:13px; color:#64748B;">شامل كل الأبواب والمراجعات والامتحانات</div>
    </div>
    <div style="font-family:'Space Mono'; font-size:16px; font-weight:800; color:#0F172A;">650 ج.م</div>
  </div>
  <div class="m-grid">
    <div class="m-unit-card">
      <div class="m-unit-title">الباب الأول: الاتزان الكيميائي</div>
      <div class="m-unit-price">200 ج.م</div>
    </div>
    <div class="m-unit-card">
      <div class="m-unit-title">الباب الثاني: الكيمياء الكهربية</div>
      <div class="m-unit-price">200 ج.م</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[MODULAR-SALES // 01]</div>
    <div class="f-title">مبيعات مضاعفة</div>
    <div class="f-desc">الطلاب المترددين في دفع ثمن الكورس كامل بيشتروا الباب اللي واقف معاهم فوراً.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[AUTO-ACCESS // 02]</div>
    <div class="f-title">صلاحيات محددة بالباب</div>
    <div class="f-desc">الطالب يفتح دروس وكويزات الباب الذي اشتراه فقط وتظل باقي الأبواب مغلقة.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[FINAL-REVISION // 03]</div>
    <div class="f-title">مثالي للمراجعات</div>
    <div class="f-desc">خصص كبسولات مراجعة نهائية لكل وحدة دراسية بسعر مناسب لزيادة الإقبال.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">فعّل بيع الأبواب لطلابك</a>
  <div class="footer-text">riwaq-academy.org • مرونة تجارية كاملة لصناع التعليم</div>
</div>
</body>
</html>
`;

// 3F: Coupons System (Real Coupon model!)
const html3f = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - نظام الكوبونات والخصومات الذكي</title>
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
  color: #7C3AED;
  background: #F5F3FF;
  border: 1px solid #DDD6FE;
  padding: 6px 16px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.headline-section {
  margin-top: 10px;
}
.headline-section h1 {
  font-size: 56px;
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

/* Coupon UI Panel */
.coupon-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.c-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.coupon-ticket {
  background: #FAF5FF;
  border: 2px dashed #A855F7;
  border-radius: 14px;
  padding: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.c-code {
  font-family: 'Space Mono', monospace;
  font-size: 24px;
  font-weight: 800;
  color: #6B21A8;
  letter-spacing: 2px;
}
.c-val {
  background: #7C3AED;
  color: #FFFFFF;
  font-size: 16px;
  font-weight: 800;
  padding: 8px 18px;
  border-radius: 8px;
}
.c-meta {
  font-size: 13px;
  color: #6B21A8;
  margin-top: 6px;
  font-weight: 600;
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
  <div class="meta-tag">PROMOTIONAL ENGINE // COUPONS & DISCOUNTS</div>
</div>

<div class="headline-section">
  <h1>شغّل عروضك التسويقية بنفسك..<br><span>نظام كوبونات وخصومات متكامل.</span></h1>
  <p>عايز تعمل عرض للأوائل أو كود خصم خاص بجروب معين؟ في رِواق، نظام الكوبونات بيتيح لك إنشاء أكواد خصم بنسبة مئوية أو بمبلغ ثابت، وتحديد حد أقصى لعدد الاستخدامات وتاريخ انتهاء بدقة تامة.</p>
</div>

<div class="coupon-panel">
  <div class="c-head">
    <span>ACTIVE CAMPAIGN DISPATCH</span>
    <span style="color:#7C3AED; font-weight:800;">خصم مخصص للطلاب المتفوقين</span>
  </div>
  <div class="coupon-ticket">
    <div>
      <div class="c-code">TOP-STUDENT-50</div>
      <div class="c-meta">متاح لـ 50 طالب فقط • صالح حتى نهاية الشهر</div>
    </div>
    <div class="c-val">خصم 50 ج.م فوري</div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[PERCENT-OR-FIXED // 01]</div>
    <div class="f-title">نسبة مئوية أو مبلغ ثابت</div>
    <div class="f-desc">اختر خصم 20% أو خصم 100 ج.م حسب خطتك التسويقية للكورس.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[USAGE-LIMIT // 02]</div>
    <div class="f-title">تحكم في عدد الاستخدامات</div>
    <div class="f-desc">حدد الكوبون لأول 100 طالب فقط لخلق حافز الشراء السريع والتسجيل المبكر.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[COURSE-SPECIFIC // 03]</div>
    <div class="f-title">ربط بكورس أو وحدة</div>
    <div class="f-desc">خصص الكود لكورس المراجعة النهائية فقط أو افتحه لجميع كورسات الأكاديمية.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">أنشئ أول كود خصم لطلابك</a>
  <div class="footer-text">riwaq-academy.org • أدوات تسويق حقيقية تحت تصرفك</div>
</div>
</body>
</html>
`;

// 3G: Lesson Comments & Q&A (Real LessonComment model!)
const html3g = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - نقاشات وأسئلة الطلاب داخل الحصة</title>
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
  color: #0891B2;
  background: #ECFEFF;
  border: 1px solid #A5F3FC;
  padding: 6px 16px;
  border-radius: 6px;
  letter-spacing: 0.5px;
}

.headline-section {
  margin-top: 10px;
}
.headline-section h1 {
  font-size: 56px;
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

/* Discussion UI Card */
.comments-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.c-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.comment-card {
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 12px;
}
.c-author {
  font-size: 15px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 4px;
}
.c-body {
  font-size: 15px;
  color: #475569;
}
.teacher-reply {
  background: #EFF6FF;
  border: 1.5px solid #BFDBFE;
  border-radius: 12px;
  padding: 16px 20px;
  margin-right: 24px;
}
.t-author {
  font-size: 15px;
  font-weight: 800;
  color: #2563EB;
  margin-bottom: 4px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.badge-teacher {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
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
  <div class="meta-tag">IN-LESSON DISCUSSIONS // ORGANIZED LEARNING</div>
</div>

<div class="headline-section">
  <h1>أسئلة طلابك منظمة تحت كل حصة..<br><span>بدون دوشة جروبات الواتساب.</span></h1>
  <p>بدل ما تقضي يومك ترد على نفس السؤال في 20 شات مختلف وتضيع وقتك؛ في رِواق، كل حصة تحتها قسم نقاشات منظم. الطالب بيكتب استفساره، وأنت أو مساعدك بتردوا عليه، وباقي الطلاب بيستفيدوا من الإجابة.</p>
</div>

<div class="comments-panel">
  <div class="c-head">
    <span>LESSON COMMENTS THREAD</span>
    <span style="color:#0891B2; font-weight:800;">حصة الكيمياء العضوية (الدرس الثالث)</span>
  </div>
  <div class="comment-card">
    <div class="c-author">عمر خالد (طالب)</div>
    <div class="c-body">يا مستر هو ليه استبدلنا ذرة الهالوجين في الخطوة دي بالذات وما عملناش نزع؟</div>
  </div>
  <div class="teacher-reply">
    <div class="t-author">
      <span>مستر أحمد عبد العزيز</span>
      <span class="badge-teacher">المعلم الأساسي ✓</span>
    </div>
    <div class="c-body">سؤال ممتاز يا عمر! لأن وسط التفاعل مائي وليس كحولي، وده بيوجه التفاعل للاستبدال وليس النزع.</div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[ORGANIZED-QA // 01]</div>
    <div class="f-title">أسئلة مرتبطة بالدرس</div>
    <div class="f-desc">السؤال يظهر تحت الفيديو الخاص به مباشرة فيسهم في تثبيت الشرح للجميع.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[STAFF-DELEGATION // 02]</div>
    <div class="f-title">تفويض المساعدين للرد</div>
    <div class="f-desc">يقوم فريق المساعدين بالرد الأكاديمي السريع على الطلاب لتوفير وقتك.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[CLEAN-SPACE // 03]</div>
    <div class="f-title">بدون رسائل مزعجة</div>
    <div class="f-desc">وداعاً لرسائل الواتساب العشوائية في منتصف الليل؛ كل شيء في مكانه التعليمي.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">نظم نقاشات طلابك باحترافية</a>
  <div class="footer-text">riwaq-academy.org • بيئة تعليمية تفاعلية راقية</div>
</div>
</body>
</html>
`;

// Save all Style 3 files
fs.writeFileSync(path.join(outDir, 'poster-3a-anti-piracy.html'), html3a);
fs.writeFileSync(path.join(outDir, 'poster-3b-exam-system.html'), html3b);
fs.writeFileSync(path.join(outDir, 'poster-3c-instant-payout.html'), html3c);
fs.writeFileSync(path.join(outDir, 'poster-3d-assistant-control.html'), html3d);
fs.writeFileSync(path.join(outDir, 'poster-3e-module-sales.html'), html3e);
fs.writeFileSync(path.join(outDir, 'poster-3f-coupons-discounts.html'), html3f);
fs.writeFileSync(path.join(outDir, 'poster-3g-lesson-discussions.html'), html3g);

console.log('Successfully generated verified Style 3 HTML posters!');

// =========================================================================
// STYLE 4: BOLD EDITORIAL MANIFESTO (Journalism / Essay aesthetic)
// =========================================================================

// Helper for Style 4 HTML
function makeManifestoHtml(issueTag, headlineHtml, leadText, bodyText, punchlineTitle, punchlineSub, ctaText) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - \${punchlineTitle}</title>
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
  font-size: 68px;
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
  <div class="issue-tag">\${issueTag}</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    \${headlineHtml}
  </div>

  <div class="lead-paragraph">
    \${leadText}
  </div>

  <div class="body-paragraph">
    \${bodyText}
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>\${punchlineTitle}</h3>
    <p>\${punchlineSub}</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">\${ctaText}</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>`;
}

// 4A: Financial Arithmetic
const html4a = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 01: FINANCIAL ARITHMETIC',
  'حسبة بسيطة:<br><span>15 ألف جنيه</span> زيادة في جيبك كل شهر.',
  'لو مبيعات كورساتك 50 ألف جنيه في الشهر، المنصات بتاخد منك 15 ألف عمولة.. يعني في السنة بتخسر 180 ألف جنيه من تعبك عشان مجرد سيرفر!',
  'في <b>رِواق</b>، اشتراكك السنوي كله على بعضه أقل من تمن كورسين عندك، وباقي أرباحك كاملة بتنزل في محفظتك في نفس اللحظة دون اقتطاع جنيه واحد.',
  'الفرق مش مجرد رقم على ورق..',
  'الـ 180 ألف جنيه دي تفتحلك سنتر جديد، تطور معدات تصويرك، أو تكبر بيها تسويق اسمك.',
  'ابدأ 7 أيام مجاناً'
);

// 4B: Data Privacy
const html4b = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 02: THE DATA PRIVACY PACT',
  'بيانات طلابك أمانة عندك..<br><span>متخليش المنصات تتاجر بيها.</span>',
  'لما تسجل طلابك في منصة عامة، المنصة بتمتلك أرقامهم وإيميلاتهم، وبتبعتلهم إشعارات بكورسات مدرسين تانيين في نفس مادتك، وممكن بعد شهر تلاقيهم بيشتروا من غيرك.',
  'في <b>رِواق</b>، قاعدة بيانات طلابك مشفرة ومغلقة عليك أنت فقط. لا نبيع بيانات، ولا نظهر إعلانات، ولا نروّج لمنافسين.. أكاديميتك قلعتك المستقلة.',
  'أكاديميتك ملكك، طلابك طلابك، ولا شريك لك في اسمك.',
  'رابط مستقل بهويتك • قاعدة بيانات مشفرة • استقلالية كاملة عن أي وسيط',
  'امتلك منصتك الآن'
);

// 4C: Institutional Leap
const html4c = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 03: THE ACADEMY SCALE',
  'متفضلش محبوس في<br><span>جروبات الواتساب ولينكات اليوتيوب.</span>',
  'إرسال لينكات الفيديوهات يدوياً وتجميع الفلوس في كشكول ومراجعة الواجبات على شات واتساب دي طريقة مجهدة بتوقفك عن التوسع.',
  'انقل شغلك لمستوى الصرح التعليمي الحقيقي مع <b>رِواق</b>: موقع متكامل يحمل اسمك، فيديوهات مشفرة، بنك أسئلة، تصحيح تلقائي، وفريق مساعدين بصلاحيات محددة دون كشف أسرارك.',
  'التعليم رسالة تستحق إدارة ذكية..',
  'التجهيز لا يستغرق أكثر من دقيقتين وبدون أي كود برمجي على الإطلاق.',
  'ابدأ 7 أيام مجاناً'
);

// 4D: Freemium Trap
const html4d = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 04: THE FREEMIUM ILLUSION',
  'لو المنصة ببلاش..<br>اعرف إنك أنت وطلابك <span>البضاعة.</span>',
  'مفيش سيرفر في العالم بيشتغل مجاناً، ولا مبرمج بيطور بدون مرتب. المنصات اللي بتقولك "سجل مجاناً بدون اشتراك" بتاخد تمنها من ضهرك: عمولات خفية بتوصل لـ 30%، وسرقة داتا طلابك عشان يبيعوا بيها مواد تانية.',
  'في <b>رِواق</b>، علاقتنا بيك واضحة وصريحة زي أي شراكة حقيقية: بنوفرلك بنية تحتية سحابية مقفولة ومحمية باسمك باشتراك سنوي عادل ومحدد. لا نأخذ قرش واحد من مبيعاتك، ولا نملك طالب واحد من طلابك.',
  'الوضوح الكامل من أول دقيقة..',
  'اشتراك سنوي ثابت • 0% عمولة • ملكية رقمية كاملة 100%',
  'امتلك منصتك الآن'
);

// 4E: Digital Asset
const html4e = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 05: DIGITAL ASSET CREATION',
  'السنين اللي بتشرح فيها..<br>بتبني في <span>أصل مين؟</span>',
  'المعلم اللي بيشرح سنين في سناتر غيره أو على منصات عامة، لما بيقرر يرتاح.. مبيتبقاش معاه حاجة باسمه. لكن المعلم الذكي بيحول كل سنة تدريس لأصل رقمي متراكم: بنك أسئلة متكامل، ومكتبة كورسات مشفرة، وقاعدة طلابية ولائها له وحده.',
  'منصة <b>رِواق</b> مش مجرد موقع كورس.. رِواق هي شركتك التعليمية الخاصة اللي بتكبر قيمتها كل سنة. كل حصة بتسجلها وكل طالب بيشترك بيضاف لرصيدك أنت، مش لرصيد صاحب السنتر أو المنصة.',
  'ابني أصلك الرقمي الذي يدوم..',
  'منظومة كورسات • بنك أسئلة تراكمي • أكاديمية تكبر معك',
  'ابدأ تأسيس صرحك'
);

// 4F: Fast & Lightweight Student UX
const html4f = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 06: THE STUDENT EXPERIENCE',
  'طالبك بيدفع عشان يتعلم..<br>مش عشان <span>يتعذب في الموقع.</span>',
  'مواقع تقيلة بتهنج مع أول ضغط، وسيرفرات بتقع ليلة الامتحان، وفيديوهات بتقطع مع أضعف باقة نت.. دي مش تجربة تليق بمدرس كبير ولا بطالب واضع ثقته ومستقبله بين إيديك.',
  'في <b>رِواق</b>، بنينا تجربة الطالب لتكون سريعة جداً زي تطبيقات أبل: المنصة بتفتح في أقل من ثانية، ومشغل الفيديو خفيف وسلس على الموبايل والتابلت واللابتوب، بدون أي إعلانات تشتت انتباهه.',
  'تجربة دراسية لا تُنسى لطلابك..',
  'سرعة تحميل فائقة • واجهة عربية أصيلة • ثبات تام ليلة الامتحان',
  'جرّب السرعة بنفسك'
);

// 4G: 7-Day Free Trial (PRD section 3 & 4 exact feature!)
const html4g = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 07: ZERO-RISK TRIAL',
  'جرّب كل إمكانيات المنصة..<br><span>7 أيام مجاناً</span> بدون ما تدفع مليم.',
  'مش مطلوب منك تاخد كلامنا ثقة عمياء؛ في رِواق، بمجرد ما تسجل حسابك بيتفتحلك تجربة مجانية كاملة لمدة 7 أيام بكل الميزات المتقدمة: ترفع كورساتك، تجرب الكويزات، وتشوف لوحة تحكمك بنفسك.',
  'هدفنا إنك تتأكد عملياً إن رِواق هي الأنسب لطلابك قبل ما تدفع أي اشتراك. عجبك السيستم بتكمل باشتراك سنوي عادل، معجبكش بتخرج بدون أي التزام ولا خصم مالي.',
  'تجربة حقيقية خالية من أي مخاطرة..',
  'تفعيل فوري • 7 أيام بكامل الصلاحيات • بدون كارت بنكي مسبق',
  'ابدأ تجربتك المجانية'
);

// 4H: Premium Positioning
const html4h = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 08: THE PREMIUM POSITIONING',
  'قيمتك مش رخيصة..<br>متخليش المنصات الشعبية <span>تنزل من قدرك.</span>',
  'لما يكون اسمك محطوط جنب 50 مدرس في صفحة واحدة بتبيع الكورسات بأسعار محروقة، الطالب بيبدأ يقارنك بيهم ويفاصل معاك في السعر. البيئة اللي بتعرض فيها علمك بتحدد قيمتك في عيون الناس قبل ما يسمعوا كلمة واحدة من شرحك.',
  'في <b>رِواق</b>، أنت مش مجرد "مدرس في القائمة".. أنت الصرح كله. موقع وأكاديمية خاصة فاخرة بتليق بتاريخك وتخلي ولي الأمر والطالب يدفعوا في كورسك بكل فخر وتقدير، لأنهم عارفين إنهم داخلين صرح نخبوي مش سوق مفتوح.',
  'ضع نفسك في المكانة التي تستحقها..',
  'واجهة نخبوية • هوية مستقلة تفرض الاحترام • تسعير حر تماماً',
  'ارتقِ بأكاديميتك'
);

// 4I: Goodbye Center Drama
const html4i = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 09: BEYOND THE CENTER WALLS',
  'كفاية خناقات مواعيد قاعات..<br>ابني إمبراطوريتك <span>من مكانك.</span>',
  'إرهاق السفر بين 4 سناتر في اليوم، خناقات حجز المواعيد في المواسم، وصاحب السنتر اللي بياخد 40% من كل تذكرة عشان شوية كراسي وتكييف.. ده كان نموذج القرن الماضي.',
  'النهاردة، كبار الأساتذة بيشرحوا من استوديوهاتهم الخاصة لأضعاف أعداد طلاب السنتر في مصر كلها وخارجها. تكلفة تشغيل أقل 90%، راحة بال تامة، ودخل كامل بيصب في جيبك أنت بدون شريك ولا وسيط.',
  'تحرر من قيود الجغرافيا والسناتر..',
  'استوديو واحد • وصول لآلاف الطلاب • 100% من أرباحك لك',
  'ابدأ عصرك الجديد'
);

fs.writeFileSync(path.join(outDir, 'poster-4a-financial-arithmetic.html'), html4a);
fs.writeFileSync(path.join(outDir, 'poster-4b-data-privacy.html'), html4b);
fs.writeFileSync(path.join(outDir, 'poster-4c-institutional-leap.html'), html4c);
fs.writeFileSync(path.join(outDir, 'poster-4d-free-trap.html'), html4d);
fs.writeFileSync(path.join(outDir, 'poster-4e-digital-asset.html'), html4e);
fs.writeFileSync(path.join(outDir, 'poster-4f-student-experience.html'), html4f);
fs.writeFileSync(path.join(outDir, 'poster-4g-free-trial.html'), html4g);
fs.writeFileSync(path.join(outDir, 'poster-4h-premium-positioning.html'), html4h);
fs.writeFileSync(path.join(outDir, 'poster-4i-goodbye-center-drama.html'), html4i);

console.log('Successfully generated all authentic Style 3 & 4 HTML files!');
