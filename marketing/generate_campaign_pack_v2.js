const fs = require('fs');
const path = require('path');

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';

// ==========================================
// 1. POSTER 3C: INSTANT PAYOUT PIPELINE (Style 3)
// ==========================================
const html3c = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - محرك التحصيل الفوري</title>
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
  display: flex;
  align-items: center;
  gap: 8px;
}
.meta-tag::before {
  content: "";
  display: inline-block;
  width: 8px;
  height: 8px;
  background: #DC2626;
  border-radius: 50%;
}

.headline-section {
  margin-top: 10px;
}
.headline-section h1 {
  font-size: 58px;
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

/* Payment Pipeline Diagram */
.pipeline-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 36px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.panel-title {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #059669;
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
  padding: 4px 14px;
  border-radius: 6px;
}
.panel-sub {
  font-size: 14px;
  color: #64748B;
  font-weight: 600;
}
.pipeline-flow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.step-node {
  flex: 1;
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  border-radius: 14px;
  padding: 20px;
  text-align: center;
}
.step-node.active {
  background: #EFF6FF;
  border-color: #2563EB;
}
.step-label {
  font-family: 'Space Mono', monospace;
  font-size: 11px;
  color: #64748B;
  font-weight: 700;
  margin-bottom: 6px;
}
.step-name {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
}
.step-val {
  font-size: 13px;
  color: #2563EB;
  font-weight: 700;
  margin-top: 4px;
}
.arrow-sep {
  font-size: 22px;
  color: #94A3B8;
  font-weight: 900;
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
  <div class="meta-tag">FINANCIAL ENGINE // ZERO-LATENCY</div>
</div>

<div class="headline-section">
  <h1>فلوسك في محفظتك لحظياً..<br><span>مش مستني نهاية الشهر.</span></h1>
  <p>في المنصات التانية، فلوسك بتتحجز وتتجمع وتستنى أسبوع أو شهر عشان تتحول. في رِواق، كل اشتراك بيتحول فوراً لمحفظتك أو حسابك البنكي دون أي تأخير وبدون عمولة مقتطعة.</p>
</div>

<div class="pipeline-panel">
  <div class="panel-head">
    <div class="panel-title">TRANSACTION PIPELINE // 0 SECONDS DELAY</div>
    <div class="panel-sub">إنستاباي • فودافون كاش • المحافظ الذكية • بطاقات البنوك</div>
  </div>
  <div class="pipeline-flow">
    <div class="step-node">
      <div class="step-label">[STUDENT // CHECKOUT]</div>
      <div class="step-name">دفع الطالب</div>
      <div class="step-val">شراء الكورس 350 ج.م</div>
    </div>
    <div class="arrow-sep">←</div>
    <div class="step-node active">
      <div class="step-label">[RIWAQ // DIRECT ROUTE]</div>
      <div class="step-name">مسار فوري 100%</div>
      <div class="step-val">عمولة رِواق = 0.00 ج.م</div>
    </div>
    <div class="arrow-sep">←</div>
    <div class="step-node">
      <div class="step-label">[TEACHER // INSTAPAY]</div>
      <div class="step-name">محفظة المعلم</div>
      <div class="step-val">استلام فوري 350 ج.م</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[DIRECT-PAY // 01]</div>
    <div class="f-title">تحصيل تلقائي مباشر</div>
    <div class="f-desc">ربط الحسابات مع بوابات الدفع الرسمية والمحافظ دون وسيط يتحكم في إيراداتك.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[ZERO-COMMISSION // 02]</div>
    <div class="f-title">0% عمولة مبيعات</div>
    <div class="f-desc">لا نأخذ أي نسبة من أي كورس. كل مليم يدفعه طلابك هو ملك خالص لك.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[AUTO-ACTIVATION // 03]</div>
    <div class="f-title">تفعيل تلقائي وفوري</div>
    <div class="f-desc">الدورة تفتح للطالب في نفس الثانية تلقائياً دون الحاجة لمراجعة إيصالات أو شات.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">امتلك منصتك واستلم أرباحك الآن</a>
  <div class="footer-text">riwaq-academy.org • أمان مالي واستقلالية تامة</div>
</div>
</body>
</html>
`;

// ==========================================
// 2. POSTER 3D: ASSISTANT & STAFF ACCESS CONTROL (Style 3)
// ==========================================
const html3d = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - منظومة صلاحيات المساعدين والكنترول</title>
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

/* IAM Matrix Table */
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
  <div class="meta-tag">ROLE-BASED ACCESS CONTROL // RBAC v2</div>
</div>

<div class="headline-section">
  <h1>فريق مساعدين متكامل..<br><span>بدون ما تكشف أسرارك المالية.</span></h1>
  <p>شغلك بيكبر ومحتاج فريق يتابع الطلاب ويصحح الواجبات ويرد على الأسئلة؟ في رِواق، بتحدد لكل مساعد ومصحح صلاحياته بالملي، بدون ما يشوف أرباحك أو يتحكم في فيديوهاتك الأصلية.</p>
</div>

<div class="matrix-panel">
  <div class="matrix-head">
    <span>STAFF ROLES & PERMISSION MATRIX</span>
    <span>STATUS: ENFORCED</span>
  </div>
  <table class="matrix-table">
    <thead>
      <tr>
        <th>الدور والمسؤولية</th>
        <th>متابعة الطلاب وتصحيح الواجبات</th>
        <th>حذف أو تعديل الفيديوهات</th>
        <th>رؤية الأرباح والحساب البنكي</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>المعلم الأساسي (المالك)</td>
        <td><span class="badge-grant">✓ مصرح بالكامل</span></td>
        <td><span class="badge-grant">✓ تحكم مطلق</span></td>
        <td><span class="badge-grant">✓ إشراف كامل</span></td>
      </tr>
      <tr>
        <td>المساعد الأكاديمي (Assistant)</td>
        <td><span class="badge-grant">✓ تصحيح ومتابعة</span></td>
        <td><span class="badge-deny">✗ محظور</span></td>
        <td><span class="badge-deny">✗ محظور تماماً</span></td>
      </tr>
      <tr>
        <td>مسؤول الدعم الفني (Support)</td>
        <td><span class="badge-grant">✓ حل مشاكل الدخول</span></td>
        <td><span class="badge-deny">✗ محظور</span></td>
        <td><span class="badge-deny">✗ محظور تماماً</span></td>
      </tr>
    </tbody>
  </table>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[AUDIT-LOGS // 01]</div>
    <div class="f-title">سجل عمليات دقيق</div>
    <div class="f-desc">تعرف بالضبط أي مساعد أضاف طالب أو صحح كويز وتوقيت كل خطوة بالثانية.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[ISOLATION // 02]</div>
    <div class="f-title">حماية الخصوصية المالية</div>
    <div class="f-desc">مبيعاتك وأرقام تحويلاتك سرية ولا تظهر إلا للمالك الأساسي فقط.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[COLLABORATION // 03]</div>
    <div class="f-title">توزيع أحمال العمل</div>
    <div class="f-desc">فرز الطلاب وتوزيع مجموعات المراجعة على المساعدين لتوفير وقتك للشرح.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">نظم فريق عملك بأمان الآن</a>
  <div class="footer-text">riwaq-academy.org • بنية مؤسسية ذكية لكبار المعلمين</div>
</div>
</body>
</html>
`;

// ==========================================
// 3. POSTER 3E: CUSTOM DOMAIN & WHITE-LABEL (Style 3)
// ==========================================
const html3e = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - الدومين الخاص والهوية الكاملة</title>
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

/* DNS Architecture Mockup */
.dns-panel {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px;
  box-shadow: 0 10px 30px -10px rgba(0,0,0,0.04);
}
.browser-bar {
  background: #F1F5F9;
  border: 1px solid #CBD5E1;
  border-radius: 12px;
  padding: 12px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}
.dot-group {
  display: flex;
  gap: 6px;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #CBD5E1;
}
.browser-url {
  font-family: 'Space Mono', monospace;
  font-size: 16px;
  font-weight: 700;
  color: #0F172A;
  direction: ltr;
  display: flex;
  align-items: center;
  gap: 8px;
}
.ssl-lock {
  color: #059669;
}
.dns-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.dns-item {
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 10px;
  padding: 16px;
  font-family: 'Space Mono', monospace;
}
.dns-type {
  font-size: 11px;
  color: #2563EB;
  font-weight: 700;
  margin-bottom: 4px;
}
.dns-host {
  font-size: 14px;
  color: #0F172A;
  font-weight: 700;
  direction: ltr;
  text-align: left;
}
.dns-target {
  font-size: 12px;
  color: #64748B;
  direction: ltr;
  text-align: left;
  margin-top: 4px;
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
  <div class="meta-tag">WHITE-LABEL ARCHITECTURE // 100% BRAND OWNERSHIP</div>
</div>

<div class="headline-section">
  <h1>دومينك باسمك، هويتك بالكامل..<br><span>اسمك هو البراند مش المنصة.</span></h1>
  <p>في المنصات التانية، الطالب بيدخل على رابط المنصة وتحت شعارها، وبتعمل إعلانات باسمك عشان تكبر هي. في رِواق، الأكاديمية بالكامل على نطاقك الخاص (academy.yourname.com) بدون أي ذكر لرِواق.</p>
</div>

<div class="dns-panel">
  <div class="browser-bar">
    <div class="dot-group">
      <div class="dot"></div><div class="dot"></div><div class="dot"></div>
    </div>
    <div class="browser-url">
      <span class="ssl-lock">🔒 https://</span>
      <span>academy.mr-hassan.com</span>
      <span style="font-size:12px; color:#059669; background:#ECFDF5; padding:2px 8px; border-radius:4px; margin-right:auto;">ACTIVE SSL // WHITE LABEL</span>
    </div>
  </div>
  <div class="dns-grid">
    <div class="dns-item">
      <div class="dns-type">[CNAME RECORD]</div>
      <div class="dns-host">academy.mr-hassan.com</div>
      <div class="dns-target">→ edge.riwaq-cloud.net (Encrypted)</div>
    </div>
    <div class="dns-item">
      <div class="dns-type">[BRAND IDENTITY]</div>
      <div class="dns-host">100% White-Label Engine</div>
      <div class="dns-target">لوجو المعلم • ألوانه الخاصة • إيميلات باسمه</div>
    </div>
  </div>
</div>

<div class="features-grid">
  <div class="f-card">
    <div class="f-code">[CUSTOM-DOMAIN // 01]</div>
    <div class="f-title">دومين مخصص مجاناً</div>
    <div class="f-desc">اربط موقعك الخاص بنقرة زر واحدة مع شهادة أمان SSL عالمية تلقائياً.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[WHITE-LABEL // 02]</div>
    <div class="f-title">بدون لوجو المنصة</div>
    <div class="f-desc">المنصة مختفية تماماً في الخلفية، والطالب لا يرى سوى شعارك وهويتك.</div>
  </div>
  <div class="f-card">
    <div class="f-code">[BRAND-EQUITY // 03]</div>
    <div class="f-title">بناء قيمة لاسمك</div>
    <div class="f-desc">كل إعلان تدفعه وكل طالب يدخل يسجل يصب في رصيد وقوة علامتك الشخصية.</div>
  </div>
</div>

<div class="footer">
  <a class="cta-button" href="https://riwaq-academy.org">اربط دومينك وأطلق أكاديميتك</a>
  <div class="footer-text">riwaq-academy.org • البنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>
`;

// ==========================================
// 4. POSTER 4D: THE "FREE PLATFORM" TRAP (Style 4)
// ==========================================
const html4d = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - مانيفستو فخ المنصات المجانية</title>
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
  <div class="issue-tag">RIWAQ ESSAYS // ISSUE 04: THE FREEMIUM ILLUSION</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    لو المنصة ببلاش..<br>
    اعرف إنك أنت وطلابك <span>البضاعة.</span>
  </div>

  <div class="lead-paragraph">
    مفيش سيرفر في العالم بيشتغل مجاناً، ولا مبرمج بيطور بدون مرتب. المنصات اللي بتقولك "سجل مجاناً بدون اشتراك" بتاخد تمنها من ضهرك: عمولات خفية بتوصل لـ 30%، وسرقة داتا طلابك عشان يبيعوا بيها مواد تانية.
  </div>

  <div class="body-paragraph">
    في <b>رِواق</b>، علاقتنا بيك واضحة وصريحة زي أي شراكة حقيقية: بنوفرلك بنية تحتية سحابية مقفولة ومحمية باسمك باشتراك سنوي عادل ومحدد. لا نأخذ قرش واحد من مبيعاتك، ولا نملك طالب واحد من طلابك.
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>الوضوح الكامل من أول دقيقة..</h3>
    <p>اشتراك سنوي ثابت • 0% عمولة • ملكية رقمية كاملة 100%</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">امتلك منصتك الآن</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>
`;

// ==========================================
// 5. POSTER 4E: THE TEACHER'S DIGITAL ASSET (Style 4)
// ==========================================
const html4e = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - مانيفستو الأصل الرقمي للمعلم</title>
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
  <div class="issue-tag">RIWAQ ESSAYS // ISSUE 05: DIGITAL ASSET CREATION</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    السنين اللي بتشرح فيها..<br>
    بتبني في <span>أصل مين؟</span>
  </div>

  <div class="lead-paragraph">
    المعلم اللي بيشرح سنين في سناتر غيره أو على منصات عامة، لما بيقرر يرتاح.. مبيتبقاش معاه حاجة باسمه. لكن المعلم الذكي بيحول كل سنة تدريس لأصل رقمي متراكم: بنك أسئلة متكامل، ومكتبة كورسات مشفرة، وقاعدة طلابية ولائها له وحده.
  </div>

  <div class="body-paragraph">
    منصة <b>رِواق</b> مش مجرد موقع كورس.. رِواق هي شركتك التعليمية الخاصة اللي بتكبر قيمتها كل سنة. كل حصة بتسجلها وكل طالب بيشترك بيضاف لرصيدك أنت، مش لرصيد صاحب السنتر أو المنصة.
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>ابني أصلك الرقمي الذي يدوم..</h3>
    <p>منظومة كورسات • بنك أسئلة تراكمي • أكاديمية تكبر معك</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">ابدأ تأسيس صرحك</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>
`;

// ==========================================
// 6. POSTER 4F: THE STUDENT PREMIUM UX (Style 4)
// ==========================================
const html4f = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رِواق - مانيفستو تجربة الطالب</title>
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
  <div class="issue-tag">RIWAQ ESSAYS // ISSUE 06: THE STUDENT EXPERIENCE</div>
</div>

<div class="manifesto-body">
  <div class="headline">
    طالبك بيدفع عشان يتعلم..<br>
    مش عشان <span>يتعذب في الموقع.</span>
  </div>

  <div class="lead-paragraph">
    مواقع تقيلة بتهنج مع أول ضغط، سيرفرات بتقع ليلة الامتحان، وفيديوهات بتقطع مع أضعف باقة نت.. دي مش تجربة تليق بمدرس كبير ولا بطالب واضع ثقته ومستقبله بين إيديك.
  </div>

  <div class="body-paragraph">
    في <b>رِواق</b>، بنينا تجربة الطالب لتكون سريعة جداً زي تطبيقات أبل: المنصة بتفتح في أقل من ثانية، مشغل الفيديو بيتكيف تلقائياً مع سرعة الباقة حتى لو ضعيفة، وامتحانات تفاعلية مريحة للعين على الموبايل والتابلت واللابتوب.
  </div>
</div>

<div class="punchline-box">
  <div class="punchline-text">
    <h3>تجربة دراسية لا تُنسى لطلابك..</h3>
    <p>سرعة تحميل فائقة • تشغيل متكيف مع الباقة • استقرار 99.9%</p>
  </div>
  <a class="punchline-btn" href="https://riwaq-academy.org">جرّب السرعة بنفسك</a>
</div>

<div class="footer-meta">
  <div class="url">riwaq-academy.org</div>
  <div>منصة رِواق للبنية التحتية التعليمية المستقلة</div>
</div>
</body>
</html>
`;

fs.writeFileSync(path.join(outDir, 'poster-3c-instant-payout.html'), html3c);
fs.writeFileSync(path.join(outDir, 'poster-3d-assistant-control.html'), html3d);
fs.writeFileSync(path.join(outDir, 'poster-3e-custom-domain.html'), html3e);
fs.writeFileSync(path.join(outDir, 'poster-4d-free-trap.html'), html4d);
fs.writeFileSync(path.join(outDir, 'poster-4e-digital-asset.html'), html4e);
fs.writeFileSync(path.join(outDir, 'poster-4f-student-experience.html'), html4f);

console.log('Successfully generated 6 new HTML posters in marketing/ directory!');
