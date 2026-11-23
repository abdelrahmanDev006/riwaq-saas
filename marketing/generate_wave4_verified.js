const fs = require('fs');
const path = require('path');

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';

// ==========================================
// 1. POSTER 3H: LESSON ATTACHMENTS & PDFS (Style 3)
// ==========================================
const html3h = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - ملازم الشرح والواجبات PDF</title>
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

/* Attachment Panel Widget */
.attach-panel {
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
.attach-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.attach-item {
  background: #F8FAFC;
  border: 1.5px solid #E2E8F0;
  border-radius: 12px;
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.file-meta-wrap {
  display: flex;
  align-items: center;
  gap: 14px;
}
.pdf-icon {
  background: #DC2626;
  color: #FFFFFF;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  padding: 8px 12px;
  border-radius: 8px;
}
.file-name {
  font-size: 16px;
  font-weight: 800;
  color: #0F172A;
}
.file-size {
  font-size: 12px;
  color: #64748B;
  font-family: 'Space Mono', monospace;
  margin-top: 2px;
}
.btn-auth {
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  color: #2563EB;
  font-size: 13px;
  font-weight: 800;
  padding: 6px 16px;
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
  <div class="meta-tag">LESSON ATTACHMENTS // SECURE PDF REPOSITORY</div>
</div>

<div class="headline-section">
  <h1>ملازم الشرح والواجبات PDF..<br><span>مربوطة بالدرس مش تايهة على تليجرام.</span></h1>
  <p>بدل ما تبعت لينكات جوجل درايف بتقع أو ملفات بتضيع في شات الواتساب؛ في رِواق، كل حصة ومحاضرة تقدر ترفع تحتها مذكرات الشرح وشيتات الواجب بصيغة PDF محمية، ولا تفتح إلا للطالب المشترك فقط.</p>
</div>

<div class="attach-panel">
  <div class="panel-head">
    <span>ATTACHED LESSON MEDIA // SECURE STORAGE</span>
    <span style="color:#059669; font-weight:800;">✓ متاح حصراً للمشتركين</span>
  </div>
  <div class="attach-list">
    <div class="attach-item">
      <div class="file-meta-wrap">
        <div class="pdf-icon">PDF</div>
        <div>
          <div class="file-name">مذكرة الشرح التأسيسي • الباب الثاني (كيمياء ثانوية عامة)</div>
          <div class="file-size">SIZE: 14.2 MB • ATTACHMENT #01</div>
        </div>
      </div>
      <div class="btn-auth">تحميل مصرح به ✓</div>
    </div>
    <div class="attach-item">
      <div class="file-meta-wrap">
        <div class="pdf-icon">PDF</div>
        <div>
          <div class="file-name">شيت تدريبات الواجب ونماذج الامتحانات السابقة</div>
          <div class="file-size">SIZE: 6.8 MB • ATTACHMENT #02</div>
        </div>
      </div>
      <div class="btn-auth">تحميل مصرح به ✓</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[ORGANIZED-FILES // 01]</div>
    <div class="f-title">ملف لكل حصة</div>
    <div class="f-desc">الملزمة موجودة تحت الفيديو مباشرة حتى لا يتشتت الطالب في البحث.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[ACCESS-GATED // 02]</div>
    <div class="f-title">حماية التحميل</div>
    <div class="f-desc">مسارات التخزين السحابي مؤمنة بروابط مؤقتة لا تعمل مع غير المشتركين.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[ZERO-DRIVE // 03]</div>
    <div class="f-title">بدون روابط درايف</div>
    <div class="f-desc">وداعاً لسقوط روابط جوجل درايف أو امتلاء مساحات حسابك الشخصي.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">ارفع ملازمك بحماية كاملة</a>
  <div class="footer-text">riwaq-academy.org • منصة متكاملة للشروحات والملازم</div>
</div>
</body>
</html>
`;

// ==========================================
// 2. POSTER 3I: STUDENT PROGRESS TRACKING (Style 3)
// ==========================================
const html3i = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - متابعة نسبة إنجاز الطالب</title>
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

/* Progress Tracker Widget */
.prog-panel {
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
  margin-bottom: 24px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #64748B;
}
.prog-card {
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  border-radius: 14px;
  padding: 24px;
}
.prog-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
}
.student-name {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
}
.prog-pct {
  font-family: 'Space Mono', monospace;
  font-size: 20px;
  font-weight: 900;
  color: #2563EB;
}
.prog-bar-track {
  height: 12px;
  background: #E2E8F0;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 16px;
}
.prog-bar-fill {
  width: 85%;
  height: 100%;
  background: #2563EB;
  border-radius: 6px;
}
.prog-stats {
  display: flex;
  gap: 24px;
  font-size: 14px;
  color: #475569;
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
  <div class="meta-tag">PROGRESS ENGINE // REAL-TIME TRACKING</div>
</div>

<div class="headline-section">
  <h1>عارف بالظبط مين من طلابك بيذاكر..<br><span>ومين متأخر ومراكم الحصص.</span></h1>
  <p>في رِواق، نظام متابعة التقدم الأكاديمي بيحسب نسبة إنجاز كل طالب بالملي: تعرف الحصص اللي شاهدها، والكويزات اللي حلها، ووقت آخر حضور. بيانات حقيقية تمكنك أنت ومساعديك من تحفيز المقصرين وتكريم المتفوقين.</p>
</div>

<div class="prog-panel">
  <div class="panel-head">
    <span>STUDENT COMPLETION METRICS</span>
    <span style="color:#2563EB; font-weight:800;">سجل متابعة الدفعة</span>
  </div>
  <div class="prog-card">
    <div class="prog-title-row">
      <div class="student-name">الطالب: أحمد حسام الدين (كود #41029)</div>
      <div class="prog-pct">85% تم الإنجاز</div>
    </div>
    <div class="prog-bar-track">
      <div class="prog-bar-fill"></div>
    </div>
    <div class="prog-stats">
      <span>✓ أنهى 17 من أصل 20 حصة</span>
      <span>✓ اجتاز 6 اختبارات</span>
      <span>● آخر نشاط: اليوم 11:15 ص</span>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[INDIVIDUAL-TRACK // 01]</div>
    <div class="f-title">متابعة فردية دقيقة</div>
    <div class="f-desc">لوحة تحكم ترصد سجل إنجاز كل طالب وتاريخ إتمام كل درس.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[PARENT-PROOF // 02]</div>
    <div class="f-title">إثبات لولي الأمر</div>
    <div class="f-desc">عند سؤال ولي الأمر عن ابنه، لديك سجل رسمي يثبت هل شاهد الحصص أم قصر.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[COURSE-COMPLETION // 03]</div>
    <div class="f-title">تحفيز على الإكمال</div>
    <div class="f-desc">نسبة مئوية واضحة للطالب تشجعه على متابعة المنهج أولاً بأول حتى 100%.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">تابع تقدم طلابك الآن</a>
  <div class="footer-text">riwaq-academy.org • منظومة متابعة أكاديمية ذكية</div>
</div>
</body>
</html>
`;

// ==========================================
// 3. POSTER 3J: INTEGRATED SUPPORT TICKETS (Style 3)
// ==========================================
const html3j = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - نظام تذاكر الدعم الفني المدمج</title>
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

/* Support Ticket UI Panel */
.ticket-panel {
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
.ticket-card {
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  border-radius: 14px;
  padding: 20px 24px;
}
.ticket-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.badge-cat {
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  color: #1D4ED8;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 6px;
  font-weight: 700;
}
.badge-resolved {
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
  color: #059669;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 6px;
  font-weight: 700;
}
.ticket-subject {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 8px;
}
.ticket-snippet {
  font-size: 14px;
  color: #475569;
  line-height: 1.5;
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
  <div class="meta-tag">HELP DESK // IN-APP TICKETING SYSTEM</div>
</div>

<div class="headline-section">
  <h1>مشاكل طلابك بتتحل بنظام تذاكر محترف..<br><span>من غير ما شاتك الخاص ينفجر رسائل.</span></h1>
  <p>أي مشكلة تقنية أو استفسار مالي يقدمه الطالب كتذكرة دعم رسمية مصنفة داخل لوحة تحكم أكاديميتك. فريق المساعدين يتولى الرد وحل التذاكر بأولويات واضحة، ورقم تليفونك الشخصي يفضل هادئ ومحمي.</p>
</div>

<div class="ticket-panel">
  <div class="panel-head">
    <span>ACADEMY TICKET DISPATCH // PRIORITY ROUTING</span>
    <span style="color:#059669; font-weight:800;">إدارة منظمة للاستفسارات</span>
  </div>
  <div class="ticket-card">
    <div class="ticket-meta-row">
      <span class="badge-cat">[CATEGORY: TECHNICAL // مشكلة تشغيل]</span>
      <span class="badge-resolved">✓ تم الحل والرد بواسطة الدعم</span>
    </div>
    <div class="ticket-subject">تذكرة #1042: الفيديو يفتح شاشة سوداء على متصفح سفاري</div>
    <div class="ticket-snippet">
      رد الدعم الأكاديمي: مرحباً عمر، تم فحص الإعدادات وتحديث الجلسة بنجاح، يمكنك الآن إعادة تحميل الصفحة وستعمل المحاضرة بسلاسة.
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[TICKET-CATEGORIES // 01]</div>
    <div class="f-title">تصنيف الاستفسارات</div>
    <div class="f-desc">تذاكر أكاديمية، مشاكل دفع، أو استفسارات تقنية لفرز المشكلات فوراً.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[STAFF-RESOLUTION // 02]</div>
    <div class="f-title">تفويض المساعدين</div>
    <div class="f-desc">يتولى فريق العمل حل المشاكل دون الحاجة لتدخلك في كل تفصيلة صغيرة.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[PRIVACY-FIRST // 03]</div>
    <div class="f-title">حماية وقتك الخاص</div>
    <div class="f-desc">لا داعي لمشاركة رقمك الشخصي مع آلاف الطلاب؛ الدعم يتم داخل المنصة.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">فعّل نظام التذاكر لأكاديميتك</a>
  <div class="footer-text">riwaq-academy.org • إدارة احترافية لاستفسارات الطلاب</div>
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

// 4J: Google Search SEO
const html4j = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 10: GOOGLE SEARCH VISIBILITY',
  'لما الطالب يبحث عن اسمك في جوجل..<br>أكاديميتك تظهرله <span>في أول نتيجة.</span>',
  'مش محتاج الطالب يسأل في جروبات الفيس "أجيب حصص مستر فلان منين؟". مع رِواق، أكاديميتك مهيأة لمحركات البحث باسمك وشعارك، بمجرد ما يكتب اسمك بيوصل لدروسك وكورساتك مباشرة وبدون وسيط.',
  'في <b>رِواق</b>، بنوفرلك تخصيص SEO كامل لعنوان ووصف موقعك في جوجل. محركات البحث بتتعامل مع أكاديميتك كصرح رسمي مستقل، وده بيجيبلك طلاب جدد بيبحثوا عن شرحك كل يوم وبدون ما تصرف جنيه واحد في الإعلانات الممولة.',
  'اسمك هو الكلمة الأكثر بحثاً عند طلابك..',
  'تهيئة SEO ذكية • ظهور في أول النتائج • وصول مباشر بدون وسيط',
  'امتلك أكاديميتك وتصدر جوجل'
);

// 4K: Real Student Reviews & Ratings
const html4k = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 11: SOCIAL PROOF & REVIEWS',
  'تقييمات طلابك الـ 5 نجوم..<br>هي أقوى تسويق <span>يبيع كورساتك القادمة.</span>',
  'الطالب الجديد مش بيصدق كلام البوستات الممولة، بيصدق زمايله اللي سبقوه وذاكروا معاك وجابوا درجات نهائية في مادتك.',
  'في <b>رِواق</b>، الطلاب المشتركون فقط هم من يملكون حق تقييم الكورس وكتابة آرائهم الحقيقية بـ 5 نجوم. تقييمات موثقة تظهر في واجهة صفحة الكورس، وتبني ثقة فورية مع كل طالب وولي أمر يزور موقعك.',
  'ثقة الدفعات السابقة هي رصيدك الأكبر..',
  'نظام مراجعات موثق • تقييم 5 نجوم للمشتركين • بناء ثقة فورية',
  'أطلق أكاديميتك واجمع تقييماتك'
);

// 4L: 100% EGP Pricing Stability
const html4l = makeManifestoHtml(
  'RIWAQ ESSAYS // ISSUE 12: EGP PRICING STABILITY',
  'اشتراكك السنوي بالجنيه المصري..<br>ثابت ومفيش <span>مفاجآت دولار ولا سعر صرف.</span>',
  'المنصات الأجنبية كل شهر بسعر مختلف حسب تقلبات الدولار والكريدت كارد ومصاريف تدبير العملة، وده بيخلي تكاليفك السنوية غير متوقعة وبتزيد كل موسم.',
  '<b>رِواق</b> منصة عربية صممت للواقع المصري: اشتراك سنوي واضح ومحدد بالجنيه، مع شهرين مجاناً في الاشتراك السنوي، وصفر عمولة على مبيعات كورساتك نهائياً. كل مليم تكسبه عارف هو كام ورايح لمحفظتك مباشرة.',
  'أمان مالي وتكلفة تشغيل ثابتة ومعروفة..',
  'تسعير بالجنيه المصري • شهرين مجاناً سنوياً • 0% عمولة',
  'ابدأ تجربتك المجانية'
);

// Write files
fs.writeFileSync(path.join(outDir, 'poster-3h-lesson-attachments.html'), html3h);
fs.writeFileSync(path.join(outDir, 'poster-3i-student-progress.html'), html3i);
fs.writeFileSync(path.join(outDir, 'poster-3j-support-tickets.html'), html3j);
fs.writeFileSync(path.join(outDir, 'poster-4j-google-seo.html'), html4j);
fs.writeFileSync(path.join(outDir, 'poster-4k-student-reviews.html'), html4k);
fs.writeFileSync(path.join(outDir, 'poster-4l-egp-pricing.html'), html4l);

console.log('Successfully generated Wave 4 Verified HTML posters!');
