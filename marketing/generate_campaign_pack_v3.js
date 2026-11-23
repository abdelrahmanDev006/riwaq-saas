const fs = require('fs');
const path = require('path');

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';

// ==========================================
// 1. POSTER 3F: WHATSAPP PARENT BOT (Style 3)
// ==========================================
const html3f = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - إشعارات واتساب الآلية لولي الأمر</title>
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

/* WhatsApp Automation Widget */
.wa-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.wa-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  border-bottom: 1px solid #F1F5F9;
  padding-bottom: 14px;
}
.wa-badge {
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #059669;
  background: #ECFDF5;
  padding: 4px 12px;
  border-radius: 6px;
}
.wa-card {
  background: #F0FDF4;
  border: 1.5px solid #BBF7D0;
  border-radius: 14px;
  padding: 20px 24px;
  display: flex;
  align-items: flex-start;
  gap: 16px;
}
.wa-icon {
  background: #22C55E;
  color: #FFFFFF;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: 900;
  flex-shrink: 0;
}
.wa-msg {
  flex-grow: 1;
}
.wa-sender {
  font-size: 14px;
  font-weight: 800;
  color: #166534;
  margin-bottom: 4px;
}
.wa-text {
  font-size: 16px;
  font-weight: 700;
  color: #14532D;
  line-height: 1.5;
}
.wa-time {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: #15803D;
  margin-top: 6px;
  direction: ltr;
  text-align: left;
}

/* 3 Feature Cards */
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
  <div class="meta-tag">PARENT BOT // AUTOMATED WHATSAPP DISPATCH</div>
</div>

<div class="headline-section">
  <h1>ولي الأمر بيعرف درجة ابنه..<br><span>أول ما يخلص الكويز على واتساب.</span></h1>
  <p>السر الحقيقي لنجاح أي مدرس كبير هو رضا ومتابعة أولياء الأمور. في رِواق، مش هتحتاج سكرتارية تتصل ولا رسائل SMS مكلفة؛ روبوت واتساب ذكي بيبعت تقرير الأداء فوراً لرقم الأب أو الأم.</p>
</div>

<div class="wa-panel">
  <div class="wa-head">
    <span class="wa-badge">WEBHOOK DISPATCH // INSTANT TRIGGER</span>
    <span style="font-size:13px; color:#64748B; font-weight:700;">تسليم مباشر على تطبيق واتساب الرسمي</span>
  </div>
  <div class="wa-card">
    <div class="wa-icon">✓</div>
    <div class="wa-msg">
      <div class="wa-sender">أكاديمية مستر أحمد التعليمية (إشعار تلقائي)</div>
      <div class="wa-text">
        مرحباً أ/ محمد، نود إحاطتكم بأن نجلكم (عمر) قد أتم اختبار حصة "الفيزياء الحديثة" بنجاح، وحصل على <b>19 من 20 (95%)</b> في زمن 14 دقيقة.
      </div>
      <div class="wa-time">DELIVERED VIA RIWAQ-BOT • 10:42 PM</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[AUTO-ALERT // 01]</div>
    <div class="f-title">إشعار الغياب والحضور</div>
    <div class="f-desc">تنبيه فوري لولي الأمر إذا تخلف الطالب عن مشاهدة الحصة في موعدها المحدد.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[GRADE-REPORT // 02]</div>
    <div class="f-title">تقرير درجات تفصيلي</div>
    <div class="f-desc">إرسال رابط مشفر لولي الأمر يوضح الأسئلة التي أخطأ فيها الطالب ونقاط ضعفه.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[ZERO-EFFORT // 03]</div>
    <div class="f-title">تلقائي بنسبة 100%</div>
    <div class="f-desc">يعمل في الخلفية تلقائياً دون أي تدخل يدوي من المعلم أو فريق المساعدين.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">فعّل بوت المتابعة لطلابك</a>
  <div class="footer-text">riwaq-academy.org • منظومة متابعة أكاديمية متكاملة</div>
</div>
</body>
</html>
`;

// ==========================================
// 2. POSTER 3G: HYBRID CENTER & QR ATTENDANCE (Style 3)
// ==========================================
const html3g = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - حضور السنتر والـ QR Code الذكي</title>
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

/* Hybrid QR Terminal UI */
.terminal-panel {
  background: #0F172A;
  border-radius: 20px;
  padding: 32px;
  color: #FFFFFF;
  box-shadow: 0 16px 36px -12px rgba(15,23,42,0.3);
}
.terminal-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #94A3B8;
  border-bottom: 1px solid #334155;
  padding-bottom: 14px;
  margin-bottom: 20px;
}
.terminal-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}
.qr-scanner-box {
  background: #1E293B;
  border: 2px dashed #3B82F6;
  border-radius: 14px;
  padding: 20px;
  text-align: center;
  width: 260px;
}
.qr-code-art {
  font-family: 'Space Mono', monospace;
  font-size: 14px;
  line-height: 1.2;
  letter-spacing: 3px;
  color: #60A5FA;
  margin-bottom: 10px;
}
.qr-tag {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: #93C5FD;
}
.scan-status-info {
  flex-grow: 1;
}
.status-pill {
  display: inline-block;
  background: #064E3B;
  color: #34D399;
  border: 1px solid #059669;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  padding: 4px 12px;
  border-radius: 6px;
  margin-bottom: 10px;
}
.student-data-title {
  font-size: 22px;
  font-weight: 900;
  color: #FFFFFF;
  margin-bottom: 6px;
}
.student-data-sub {
  font-size: 14px;
  color: #94A3B8;
  line-height: 1.5;
}

/* 3 Feature Cards */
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
  <div class="meta-tag">HYBRID CENTER SUITE // QR ATTENDANCE ENGINE</div>
</div>

<div class="headline-section">
  <h1>سنترك الفعلي والأونلاين..<br><span>في سيستم واحد بـ QR Code.</span></h1>
  <p>بتشرح في السنتر وبتسجل أونلاين؟ رِواق بتدمجلك العالمين مع بعض: الطالب بيدخل قاعة السنتر بكارت QR ذكي يتسكان بكاميرا الموبايل، يتسجل حضوره تلقائياً وتتفتح له تسجيلات الحصة في حسابه الأونلاين.</p>
</div>

<div class="terminal-panel">
  <div class="terminal-bar">
    <span>SCANNER GATE // TERMINAL #04</span>
    <span>LOCATION: SENETR AL-NOUR (HALL A)</span>
  </div>
  <div class="terminal-content">
    <div class="qr-scanner-box">
      <div class="qr-code-art">
        █▀▀▀▀▀█ ▄▄ █▀▀▀▀▀█<br>
        █ ███ █ ▀█ █ ███ █<br>
        █ ▀▀▀ █ ▄▀ █ ▀▀▀ █<br>
        ▀▀▀▀▀▀▀ ▀ ▀▀▀▀▀▀▀
      </div>
      <div class="qr-tag">SCANNING: STUDENT ID #88410</div>
    </div>
    <div class="scan-status-info">
      <div class="status-pill">✓ PASS VERIFIED • تم تسجيل الحضور</div>
      <div class="student-data-title">الطالب: كريم محمود عبد الله</div>
      <div class="student-data-sub">
        المجموعة: الأحد 4:00 عصراً • المقعد: A-14<br>
        تم استلام ملزمة الواجب • تم تفعيل الفيديو التعويضي أونلاين تلقائياً.
      </div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[PRINT-CARDS // 01]</div>
    <div class="f-title">طباعة كارنيهات ذكية</div>
    <div class="f-desc">توليد وطباعة بطاقات الطلاب بباركود وQR كود مخصص لكل طالب في ثوانٍ.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[SPEED-SCAN // 02]</div>
    <div class="f-title">سرعة الدخول للقاعات</div>
    <div class="f-desc">تسجيل حضور 500 طالب في أقل من 10 دقائق بدون طوابير ولا كشوف ورقية.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[HYBRID-SYNC // 03]</div>
    <div class="f-title">ربط السنتر بالأونلاين</div>
    <div class="f-desc">لو الطالب غاب في السنتر، المنصة بتفتح له فيديو الحصة لتعويض ما فاته.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">حوّل سنترك لمنظومة ذكية</a>
  <div class="footer-text">riwaq-academy.org • الحل المتكامل للتعليم الهجين</div>
</div>
</body>
</html>
`;

// ==========================================
// 3. POSTER 3H: VIDEO RETENTION HEATMAP (Style 3)
// ==========================================
const html3h = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - تحليلات مشاهدة الفيديو والهيتماب</title>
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

/* Heatmap & Analytics Panel */
.analytics-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.panel-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.panel-tag {
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  color: #2563EB;
  background: #EFF6FF;
  padding: 4px 12px;
  border-radius: 6px;
  font-weight: 700;
}
.svg-graph {
  width: 100%;
  height: 130px;
  margin-bottom: 16px;
}
.heatmap-bar {
  height: 14px;
  border-radius: 7px;
  background: linear-gradient(to right, #22C55E 0%, #22C55E 35%, #EF4444 42%, #F59E0B 48%, #22C55E 65%, #3B82F6 100%);
  margin-bottom: 12px;
}
.legend-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 700;
  color: #64748B;
  font-family: 'Space Mono', monospace;
}

/* 3 Feature Cards */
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
  <div class="meta-tag">VIDEO RETENTION HEATMAP // ENGAGEMENT ANALYTICS</div>
</div>

<div class="headline-section">
  <h1>اعرف بالثانية: فين طلابك عادوا الشرح..<br><span>وفين سابوا الفيديو وخرجوا.</span></h1>
  <p>شرحك مش مجرد فيديو بتسيبه وتمشي؛ رِواق بتديك خريطة حرارية (Heatmap) دقيقة لكل ثانية في المحاضرة. بتعرف الجزء اللي كل الطلاب عادوه 3 مرات عشان تصوره بتفصيل أكبر، والنقط اللي حصل فيها تشتت.</p>
</div>

<div class="analytics-panel">
  <div class="panel-top">
    <span class="panel-tag">RETENTION RADAR // LECTURE #07 (ORGANIC CHEMISTRY)</span>
    <span style="font-size:13px; color:#DC2626; font-weight:800;">🔴 تكرار مشاهدة مرتفع عند الدقيقة 18:40</span>
  </div>
  
  <svg class="svg-graph" viewBox="0 0 800 130">
    <path d="M 0 30 Q 150 25, 280 35 T 340 10 T 380 90 T 520 20 T 800 40" fill="none" stroke="#2563EB" stroke-width="4" />
    <path d="M 0 30 Q 150 25, 280 35 T 340 10 T 380 90 T 520 20 T 800 40 L 800 130 L 0 130 Z" fill="rgba(37,99,235,0.08)" />
    <circle cx="340" cy="10" r="7" fill="#DC2626" />
    <text x="350" y="24" font-family="Space Mono" font-size="12" fill="#DC2626" font-weight="bold">PEAK REPLAY (3.8x)</text>
  </svg>
  
  <div class="heatmap-bar"></div>
  <div class="legend-row">
    <span>00:00 (المقدمة)</span>
    <span>18:40 (معادلة البنزين)</span>
    <span>45:00 (نهاية الحصة)</span>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[DROP-OFF // 01]</div>
    <div class="f-title">كشف نقاط التسرب</div>
    <div class="f-desc">معرفة التوقيت الدقيق الذي يمل فيه الطالب لتعديل ريتم المونتاج والشرح.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[REPLAY-PEAKS // 02]</div>
    <div class="f-title">رصد نقاط الصعوبة</div>
    <div class="f-desc">تحديد الأفكار المعقدة التي تحتاج حصة مراجعة إضافية أو بنك أسئلة مخصص.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[INDIVIDUAL-LOG // 03]</div>
    <div class="f-title">تقرير لكل طالب</div>
    <div class="f-desc">تعرف هل الطالب شاهد الحصة كاملة فعلاً أم قام بتقديم الفيديو للنهاية.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">حلل تفاعل طلابك باحترافية</a>
  <div class="footer-text">riwaq-academy.org • ذكاء تحليل المحتوى التعليمي</div>
</div>
</body>
</html>
`;

// ==========================================
// 4. POSTER 4G: THE FACEBOOK REACH TRAP (Style 4)
// ==========================================
const html4g = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - مانيفستو فخ وصول الفيسبوك</title>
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
  <div class="issue-tag">RIWAQ ESSAYS // ISSUE 07: THE ALGORITHM TRAP</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    الفيسبوك بيخبي بوستاتك..<br>
    عشان يخليك <span>تدفع إعلانات.</span>
  </div>

  <div class="lead-paragraph">
    صفحتك عليها 100 ألف متابع، ولما تنزل ميعاد الحصة المهمة بيشوفها 2000 طالب بس! خوارزميات السوشيال ميديا اتصممت عشان تبتز صانع المحتوى وتجبره يدفع فلوس في كل مرة يحب يكلم جمهوره اللي تعب سنين عشان يجمعه.
  </div>

  <div class="body-paragraph">
    في <b>رِواق</b>، قناة التواصل بينك وبين طلابك ملكك 100%: إشعار فوري (Push Notification) بيوصل لشاشات موبايلات كل طلابك في ثانية واحدة بنسبة وصول 100%، وبدون ما تدفع مليم واحد لمارك زوكربيرج.
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>استرجع وصولك المباشر لطلابك..</h3>
    <p>إشعارات مباشرة 100% وصول • لا خوارزميات • لا إعلانات ممولة إجبارية</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">تواصل بحرية مع طلابك</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>
`;

// ==========================================
// 5. POSTER 4H: PREMIUM POSITIONING (Style 4)
// ==========================================
const html4h = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - مانيفستو هيبة المعلم وقيمته</title>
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
  <div class="issue-tag">RIWAQ ESSAYS // ISSUE 08: THE PREMIUM POSITIONING</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    قيمتك مش رخيصة..<br>
    متخليش المنصات الشعبية <span>تنزل من قدرك.</span>
  </div>

  <div class="lead-paragraph">
    لما يكون اسمك محطوط جنب 50 مدرس في صفحة واحدة بتبيع الكورسات بأسعار محروقة، الطالب بيبدأ يقارنك بيهم ويفاصل معاك في السعر. البيئة اللي بتعرض فيها علمك بتحدد قيمتك في عيون الناس قبل ما يسمعوا كلمة واحدة من شرحك.
  </div>

  <div class="body-paragraph">
    في <b>رِواق</b>، أنت مش مجرد "مدرس في القائمة".. أنت الصرح كله. موقع وأكاديمية خاصة فاخرة بتليق بتاريخك وتخلي ولي الأمر والطالب يدفعوا في كورسك بكل فخر وتقدير، لأنهم عارفين إنهم داخلين صرح نخبوي مش سوق مفتوح.
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>ضع نفسك في المكانة التي تستحقها..</h3>
    <p>واجهة نخبوية • هوية مستقلة تفرض الاحترام • تسعير حر تماماً</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">ارتقِ بأكاديميتك</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>
`;

// ==========================================
// 6. POSTER 4I: GOODBYE CENTER DRAMA (Style 4)
// ==========================================
const html4i = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - مانيفستو التحرر من دراما السناتر</title>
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
  <div class="issue-tag">RIWAQ ESSAYS // ISSUE 09: BEYOND THE CENTER WALLS</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    كفاية خناقات مواعيد قاعات..<br>
    ابني إمبراطوريتك <span>من مكانك.</span>
  </div>

  <div class="lead-paragraph">
    إرهاق السفر بين 4 سناتر في اليوم، خناقات حجز المواعيد في المواسم، وصاحب السنتر اللي بياخد 40% من كل تذكرة عشان شوية كراسي وتكييف.. ده كان نموذج القرن الماضي.
  </div>

  <div class="body-paragraph">
    النهاردة، كبار الأساتذة بيشرحوا من استوديوهاتهم الخاصة لأضعاف أعداد طلاب السنتر في مصر كلها وخارجها. تكلفة تشغيل أقل 90%، راحة بال تامة، ودخل كامل بيصب في جيبك أنت بدون شريك ولا وسيط.
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>تحرر من قيود الجغرافيا والسناتر..</h3>
    <p>استوديو واحد • وصول لآلاف الطلاب • 100% من أرباحك لك</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">ابدأ عصرك الجديد</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>
`;

fs.writeFileSync(path.join(outDir, 'poster-3f-whatsapp-parent-bot.html'), html3f);
fs.writeFileSync(path.join(outDir, 'poster-3g-hybrid-qr-center.html'), html3g);
fs.writeFileSync(path.join(outDir, 'poster-3h-video-heatmap-analytics.html'), html3h);
fs.writeFileSync(path.join(outDir, 'poster-4g-facebook-reach-trap.html'), html4g);
fs.writeFileSync(path.join(outDir, 'poster-4h-premium-positioning.html'), html4h);
fs.writeFileSync(path.join(outDir, 'poster-4i-goodbye-center-drama.html'), html4i);

console.log('Successfully generated Wave 3 HTML posters in marketing/ directory!');
