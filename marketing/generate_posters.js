const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const wordmarkSvgInverse = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="60" viewBox="0 0 500 390" role="img" aria-label="رِواق"><g fill="#FFFFFF" transform="translate(36.669921875 208.96309988839283) scale(0.107421875 -0.107421875)"><path d="M1163 1009Q1125 964 1101 936Q1077 908 1063 892Q1049 876 1042.5 869.5Q1036 863 1033 862Q1016 871 995.5 887.5Q975 904 956 919Q937 934 922 944Q907 954 901 952Q896 951 887 941.5Q878 932 867.5 919Q857 906 846 890Q835 874 826 861Q817 848 810.5 838.5Q804 829 803 828L650 937Q650 949 665.5 971Q681 993 700.5 1015.5Q720 1038 737 1055Q754 1072 757 1074Q761 1083 776.5 1073Q792 1063 812.5 1045.5Q833 1028 855 1008.5Q877 989 894 979L919 1004Q932 1018 946 1037Q960 1056 973.5 1073.5Q987 1091 999 1104.5Q1011 1118 1020 1121ZM1377 -14Q1379 -115 1346.5 -203Q1314 -291 1256 -364Q1198 -437 1119.5 -494Q1041 -551 951 -590.5Q861 -630 764 -650.5Q667 -671 573 -671Q459 -671 360 -640Q261 -609 188 -552Q115 -495 73 -415.5Q31 -336 31 -238Q31 -199 45.5 -141Q60 -83 86 -20Q112 43 147.5 103.5Q183 164 225 208Q240 197 230.5 170.5Q221 144 205.5 96.5Q190 49 176.5 -23Q163 -95 169 -198Q209 -325 314 -392.5Q419 -460 595 -460Q651 -460 723 -448.5Q795 -437 870 -415Q945 -393 1016.5 -360Q1088 -327 1144 -284Q1200 -241 1234.5 -188Q1269 -135 1269 -72Q1269 -33 1256 3.5Q1243 40 1212 78Q1185 49 1152.5 27.5Q1120 6 1087 -7.5Q1054 -21 1024 -25.5Q994 -30 972 -25Q960 -23 944.5 -17.5Q929 -12 912.5 -2Q896 8 879.5 21.5Q863 35 850 52Q824 86 808.5 133Q793 180 793 237Q810 348 833.5 428Q857 508 884 559.5Q911 611 940 635Q969 659 998 659Q1043 659 1083.5 635.5Q1124 612 1163.5 558.5Q1203 505 1242 418.5Q1281 332 1323 205Q1351 118 1363 64Q1375 10 1377 -14ZM1102 265Q1102 286 1090.5 306Q1079 326 1061.5 344.5Q1044 363 1024 379Q1004 395 988 406Q961 387 942 358.5Q923 330 919 307Q919 296 922.5 281.5Q926 267 935 253.5Q944 240 959.5 230.5Q975 221 998 220Q1015 218 1032 221Q1049 224 1067 229Q1102 241 1102 265Z" transform="translate(0 0)"/><path d="M244 1339Q238 1204 241 1084.5Q244 965 247 849.5Q250 734 248 616Q246 498 230 365Q223 310 214 256Q205 202 194 142Q183 119 172 95Q161 71 150.5 51.5Q140 32 130.5 19Q121 6 114 5Q113 6 113 16L113 27L113 49L113 94L113 178L113 344Q113 469 112 591Q111 713 108.5 838Q106 963 102 1095Q98 1227 92 1373Q105 1394 118 1422.5Q131 1451 144.5 1479.5Q158 1508 173.5 1533Q189 1558 207 1572Q224 1577 232 1554Q240 1531 242.5 1495Q245 1459 244.5 1416.5Q244 1374 244 1339Z" transform="translate(1382 0)"/><path d="M860 312Q860 226 840 128.5Q820 31 782 -65.5Q744 -162 690 -250.5Q636 -339 568 -407Q500 -475 420 -515.5Q340 -556 250 -556Q204 -556 109 -543.5Q14 -531 -146 -499Q-168 -496 -171 -481Q-174 -466 -160 -451Q-60 -442 13 -436Q86 -430 142 -422.5Q198 -415 241 -404.5Q284 -394 323 -377Q362 -360 401 -334Q440 -308 488 -269Q646 -142 754 116Q756 121 756 131L756 144Q756 165 750 184Q744 203 734 238Q716 189 702 157Q688 125 672 106.5Q656 88 637 80.5Q618 73 590 73Q530 73 492 96Q454 119 434 157Q414 195 410 243.5Q406 292 415 344.5Q424 397 443 448.5Q462 500 489 542.5Q516 585 548 615.5Q580 646 614 656Q656 656 699 622Q742 588 778 536.5Q814 485 837 424.5Q860 364 860 312ZM650 342Q638 373 620 381.5Q602 390 566 390L542 342Q542 326 576 313L608 305Q618 305 630 316Z" transform="translate(1694 0)"/><path d="M1002 -676Q1002 -763 957 -788L563 -1011Q564 -983 568 -964.5Q572 -946 581.5 -932Q591 -918 607 -906.5Q623 -895 649 -880Z" transform="translate(2935 -293)"/><path d="M922 239Q922 173 910.5 98.5Q899 24 877 -51.5Q855 -127 824 -199.5Q793 -272 754 -334.5Q715 -397 668 -445Q621 -493 569 -519Q548 -531 512.5 -538Q477 -545 417 -543.5Q357 -542 266 -530.5Q175 -519 43 -493Q34 -490 24 -480Q14 -470 3 -439L218 -428Q272 -427 334 -407.5Q396 -388 459 -353.5Q522 -319 582.5 -272.5Q643 -226 693 -170.5Q743 -115 780 -53Q817 9 833 74Q776 180 743 245Q710 310 693.5 347.5Q677 385 672.5 401Q668 417 668 426Q668 430 676.5 451.5Q685 473 696 497.5Q707 522 719 543Q731 564 737 568Q749 568 767.5 549.5Q786 531 806.5 501Q827 471 847.5 434Q868 397 884.5 360.5Q901 324 911.5 291.5Q922 259 922 239Z" transform="translate(2557 0)"/></g></svg>`;

const wordmarkSvgBlue = wordmarkSvgInverse.replace(/#FFFFFF/g, '#2563EB');

const poster1Html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1080px;
  background: #090E1A;
  color: #FFFFFF;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 70px 80px;
}
/* Subtle modern mesh gradient backdrop */
.bg-glow {
  position: absolute;
  top: -150px; right: -100px;
  width: 600px; height: 600px;
  background: radial-gradient(circle, rgba(37,99,235,0.35) 0%, rgba(9,14,26,0) 70%);
  pointer-events: none;
}
.bg-glow-2 {
  position: absolute;
  bottom: -150px; left: -100px;
  width: 500px; height: 500px;
  background: radial-gradient(circle, rgba(16,185,129,0.18) 0%, rgba(9,14,26,0) 70%);
  pointer-events: none;
}
.grid-overlay {
  position: absolute; inset: 0;
  background-image: linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 60px 60px;
  pointer-events: none;
}

/* Header */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
}
.tag {
  background: rgba(37, 99, 235, 0.15);
  border: 1px solid rgba(37, 99, 235, 0.4);
  color: #60A5FA;
  font-size: 20px;
  font-weight: 700;
  padding: 10px 24px;
  border-radius: 9999px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.tag-dot { width: 10px; height: 10px; background: #3B82F6; border-radius: 50%; box-shadow: 0 0 10px #3B82F6; }

/* Main Content */
.content {
  position: relative;
  z-index: 2;
  margin-top: 10px;
}
.huge-badge-container {
  display: flex;
  align-items: baseline;
  gap: 20px;
  margin-bottom: 20px;
}
.huge-number {
  font-size: 140px;
  font-weight: 900;
  line-height: 0.9;
  letter-spacing: -2px;
  color: #38BDF8;
  text-shadow: 0 0 40px rgba(56,189,248,0.3);
}
.huge-title {
  font-size: 56px;
  font-weight: 900;
  color: #FFFFFF;
  line-height: 1.15;
}
.headline {
  font-size: 42px;
  font-weight: 800;
  color: #F1F5F9;
  line-height: 1.35;
  margin-bottom: 18px;
}
.highlight {
  color: #FBBF24;
}
.subtext {
  font-size: 24px;
  color: #94A3B8;
  font-weight: 500;
  line-height: 1.6;
  max-width: 860px;
  margin-bottom: 36px;
}

/* Feature Grid */
.features {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-bottom: 20px;
}
.feature-card {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 24px 20px;
  border-radius: 18px;
  backdrop-filter: blur(10px);
}
.feature-icon {
  font-size: 28px;
  margin-bottom: 10px;
}
.feature-title {
  font-size: 20px;
  font-weight: 800;
  color: #FFFFFF;
  margin-bottom: 6px;
}
.feature-desc {
  font-size: 15px;
  color: #94A3B8;
  line-height: 1.45;
}

/* Footer CTA */
.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid rgba(255,255,255,0.1);
  padding-top: 30px;
  position: relative;
  z-index: 2;
}
.cta-box {
  display: flex;
  align-items: center;
  gap: 16px;
}
.cta-btn {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 22px;
  font-weight: 800;
  padding: 14px 34px;
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(37,99,235,0.4);
}
.cta-hint {
  font-size: 16px;
  color: #94A3B8;
  font-weight: 600;
}
.site-url {
  font-size: 26px;
  font-weight: 800;
  color: #38BDF8;
  letter-spacing: 0.5px;
  direction: ltr;
}
</style>
</head>
<body>
<div class="bg-glow"></div>
<div class="bg-glow-2"></div>
<div class="grid-overlay"></div>

<div class="header">
  <div class="tag"><span class="tag-dot"></span> لمنشئي المحتوى والمعلمين في مصر والوطن العربي</div>
  <div>${wordmarkSvgInverse}</div>
</div>

<div class="content">
  <div class="huge-badge-container">
    <div class="huge-number">0%</div>
    <div class="huge-title">عمولة على المبيعات.<br><span style="color:#60A5FA;">أرباحك 100% لك.</span></div>
  </div>

  <div class="headline">كل جنيه طالب يدفعه.. <span class="highlight">يوصل محفظتك بالكامل.</span></div>
  <div class="subtext">
    ليه تدفع للمنصات 20% و30% من تعبك وتستنى أسابيع عشان تسحب فلوسك؟<br>
    في <b>رِواق</b>، اشتراكك شهري ثابت ومبيعات كورساتك بتتحول مباشرة لحسابك الشخصي.
  </div>

  <div class="features">
    <div class="feature-card">
      <div class="feature-icon">⚡</div>
      <div class="feature-title">كاش فوري بحسابك</div>
      <div class="feature-desc">استقبل على فودافون كاش وإنستاباي والفيزا لحظياً بدون وسيط يجمّد أرباحك.</div>
    </div>
    <div class="feature-card">
      <div class="feature-icon">🛡️</div>
      <div class="feature-title">حماية محتواك وفيديوهاتك</div>
      <div class="feature-desc">بث فيديو آمن مشفّر يمنع التحميل والتسريب ويوفر تجربة سريعة للطلاب.</div>
    </div>
    <div class="feature-card">
      <div class="feature-icon">👑</div>
      <div class="feature-title">منصة باسمك وهوّيتك</div>
      <div class="feature-desc">رابط خاص بك يحمل اسمك وشعارك، وطلابك مسجلين في أكاديميتك أنت فقط.</div>
    </div>
  </div>
</div>

<div class="footer">
  <div class="cta-box">
    <div class="cta-btn">ابدأ تجربة مجانية 7 أيام ✨</div>
    <div class="cta-hint">بدون فيزا • تجهيز خلال دقيقتين</div>
  </div>
  <div class="site-url">riwaq-academy.org</div>
</div>
</body>
</html>`;

const poster2Html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1080px;
  background: #1E3A8A;
  background: linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 50%, #2563EB 100%);
  color: #FFFFFF;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 70px 80px;
}
.decor-circle {
  position: absolute; width: 600px; height: 600px;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.12);
  top: -200px; left: -200px;
}
.decor-circle-2 {
  position: absolute; width: 800px; height: 800px;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.06);
  top: -300px; left: -300px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
}
.badge-white {
  background: rgba(255, 255, 255, 0.15);
  border: 1px solid rgba(255, 255, 255, 0.3);
  backdrop-filter: blur(8px);
  color: #FFFFFF;
  font-size: 20px;
  font-weight: 700;
  padding: 10px 24px;
  border-radius: 9999px;
}

.content {
  position: relative;
  z-index: 2;
  margin-top: 10px;
}
.pretitle {
  font-size: 26px;
  font-weight: 700;
  color: #93C5FD;
  margin-bottom: 12px;
}
.main-title {
  font-size: 58px;
  font-weight: 900;
  line-height: 1.2;
  margin-bottom: 24px;
}
.yellow-text {
  color: #FDE047;
}

/* Domain Mockup Box */
.domain-mockup {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 20px;
  padding: 24px 30px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 36px;
  backdrop-filter: blur(12px);
  box-shadow: 0 20px 40px rgba(0,0,0,0.25);
}
.domain-label {
  font-size: 18px;
  color: #94A3B8;
  font-weight: 600;
}
.domain-text {
  font-size: 30px;
  font-weight: 900;
  color: #FFFFFF;
  direction: ltr;
  font-family: monospace;
}
.domain-badge {
  background: #10B981;
  color: #FFFFFF;
  font-size: 16px;
  font-weight: 800;
  padding: 6px 16px;
  border-radius: 999px;
}

/* Benefits Grid */
.benefits-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 20px;
}
.benefit-item {
  display: flex;
  gap: 16px;
  align-items: flex-start;
  background: rgba(255,255,255,0.08);
  padding: 20px;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.12);
}
.benefit-icon {
  background: #FFFFFF;
  color: #1D4ED8;
  width: 44px; height: 44px;
  border-radius: 12px;
  display: flex; align-items: center; justify-content: center;
  font-size: 22px;
  font-weight: 900;
  flex-shrink: 0;
}
.benefit-text h4 {
  font-size: 20px;
  font-weight: 800;
  margin-bottom: 4px;
}
.benefit-text p {
  font-size: 15px;
  color: #DBEAFE;
  line-height: 1.4;
}

.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid rgba(255,255,255,0.2);
  padding-top: 30px;
  position: relative;
  z-index: 2;
}
.cta-pill {
  background: #FFFFFF;
  color: #1E3A8A;
  font-size: 22px;
  font-weight: 900;
  padding: 14px 34px;
  border-radius: 12px;
  box-shadow: 0 10px 25px rgba(0,0,0,0.2);
}
.footer-text {
  font-size: 20px;
  font-weight: 700;
  color: #DBEAFE;
}
</style>
</head>
<body>
<div class="decor-circle"></div>
<div class="decor-circle-2"></div>

<div class="header">
  <div class="badge-white">استقل بأكاديميتك الرقمية</div>
  <div>${wordmarkSvgInverse}</div>
</div>

<div class="content">
  <div class="pretitle">ليه تنشر كورساتك وسط منافسينك في منصة عامة؟</div>
  <div class="main-title">
    ابني <span class="yellow-text">براندك التعليمي الخاص</span><br>
    واحتفظ بطلابك لنفسك مدى الحياة.
  </div>

  <div class="domain-mockup">
    <div>
      <div class="domain-label">رابط أكاديميتك المستقل:</div>
      <div class="domain-text"><span style="color:#60A5FA;">your-academy</span>.riwaq-academy.org</div>
    </div>
    <div class="domain-badge">جاهز فوراً ✓</div>
  </div>

  <div class="benefits-grid">
    <div class="benefit-item">
      <div class="benefit-icon">★</div>
      <div class="benefit-text">
        <h4>هويتك وشعارك وألوانك</h4>
        <p>موقع احترافي كامل مصمم بأعلى معايير الـ UX يظهر قيمتك الحقيقية لطلابك وأولياء الأمور.</p>
      </div>
    </div>
    <div class="benefit-item">
      <div class="benefit-icon">🔒</div>
      <div class="benefit-text">
        <h4>قاعدة بيانات طلابك ملكك 100%</h4>
        <p>أرقام هواتف، إيميلات، وتقارير متابعة لا يشاركك فيها أحد ولا يتم استهدافهم بكورسات أخرى.</p>
      </div>
    </div>
  </div>
</div>

<div class="footer">
  <div class="cta-pill">انشئ أكاديميتك الآن مجاناً 🚀</div>
  <div class="footer-text">ريادة التعليم تبدأ بهويتك المستقلة • <b>riwaq-academy.org</b></div>
</div>
</body>
</html>`;

const poster3Html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1080px;
  background: #0B1120;
  color: #FFFFFF;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 70px 80px;
}
.accent-glow {
  position: absolute;
  top: 50%; right: -150px;
  transform: translateY(-50%);
  width: 500px; height: 500px;
  background: radial-gradient(circle, rgba(16,185,129,0.2) 0%, rgba(11,17,32,0) 70%);
  pointer-events: none;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cash-badge {
  background: rgba(16, 185, 129, 0.15);
  border: 1px solid rgba(16, 185, 129, 0.4);
  color: #34D399;
  font-size: 20px;
  font-weight: 800;
  padding: 10px 24px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.content { margin-top: 10px; }
.main-heading {
  font-size: 56px;
  font-weight: 900;
  line-height: 1.2;
  margin-bottom: 20px;
}
.green-highlight { color: #10B981; }
.desc {
  font-size: 24px;
  color: #94A3B8;
  font-weight: 500;
  line-height: 1.5;
  margin-bottom: 36px;
}

/* Interactive Receipt UI Simulation */
.receipt-sim {
  background: #1E293B;
  border: 1px solid #334155;
  border-radius: 20px;
  padding: 28px 32px;
  box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5);
  margin-bottom: 30px;
}
.receipt-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #334155;
  padding-bottom: 16px;
  margin-bottom: 20px;
}
.receipt-title { font-size: 22px; font-weight: 800; color: #F8FAFC; }
.receipt-status {
  background: #065F46;
  color: #6EE7B7;
  font-size: 16px;
  font-weight: 800;
  padding: 6px 18px;
  border-radius: 999px;
}
.receipt-body {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.receipt-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.info-row { font-size: 18px; color: #CBD5E1; }
.info-bold { font-weight: 800; color: #FFFFFF; }
.receipt-amount {
  text-align: left;
}
.amount-num { font-size: 48px; font-weight: 900; color: #10B981; line-height: 1; }
.amount-curr { font-size: 18px; color: #94A3B8; font-weight: 700; }

.methods-row {
  display: flex;
  gap: 16px;
}
.method-pill {
  flex: 1;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  padding: 16px;
  border-radius: 14px;
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  color: #E2E8F0;
}

.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid rgba(255,255,255,0.1);
  padding-top: 30px;
}
.footer-cta {
  background: #10B981;
  color: #064E3B;
  font-size: 22px;
  font-weight: 900;
  padding: 14px 34px;
  border-radius: 12px;
}
.footer-brand {
  font-size: 24px;
  font-weight: 800;
  color: #64748B;
  direction: ltr;
}
</style>
</head>
<body>
<div class="accent-glow"></div>

<div class="header">
  <div class="cash-badge">💰 تحصيل فوري ومباشر 100%</div>
  <div>${wordmarkSvgInverse}</div>
</div>

<div class="content">
  <div class="main-heading">
    أرباحك مش مستنية نهاية الشهر!<br>
    استقبل الكاش <span class="green-highlight">على محفظتك فوراً.</span>
  </div>
  <div class="desc">
    الطالب يحول المبلغ، يرفع الإيصال بضغطة زر، وتوافق عليه وتتفتح الحصة في ثوانٍ.
    بدون أي تأخير، وبدون نسبة اقتطاع واحدة.
  </div>

  <div class="receipt-sim">
    <div class="receipt-header">
      <div class="receipt-title">إشعار دفع جديد: كورس المراجعة النهائية 🎓</div>
      <div class="receipt-status">تم التحويل بنجاح ✓</div>
    </div>
    <div class="receipt-body">
      <div class="receipt-info">
        <div class="info-row">اسم الطالب: <span class="info-bold">أحمد محمود فتحي</span></div>
        <div class="info-row">طريقة الدفع: <span class="info-bold" style="color:#F59E0B;">InstaPay (إنستاباي)</span></div>
        <div class="info-row">رقم العملية: <span class="info-bold">#IP-849204</span></div>
      </div>
      <div class="receipt-amount">
        <div class="amount-num">650</div>
        <div class="amount-curr">جنيه مصري صافي لك</div>
      </div>
    </div>
  </div>

  <div class="methods-row">
    <div class="method-pill">⚡ إنستاباي (InstaPay)</div>
    <div class="method-pill">📱 فودافون كاش ومحافظ الهاتف</div>
    <div class="method-pill">💳 الدفع بالبطاقات البنكية</div>
  </div>
</div>

<div class="footer">
  <div class="footer-cta">ابدأ باستقبال أرباحك الآن 💵</div>
  <div class="footer-brand">riwaq-academy.org</div>
</div>
</body>
</html>`;

const poster4Html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1080px;
  background: #F8FAFC;
  color: #0F172A;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 70px 80px;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.suite-tag {
  background: #EFF6FF;
  border: 1px solid #BFDBFE;
  color: #1D4ED8;
  font-size: 20px;
  font-weight: 800;
  padding: 10px 24px;
  border-radius: 999px;
}

.content { margin-top: 10px; }
.big-title {
  font-size: 54px;
  font-weight: 900;
  line-height: 1.25;
  color: #0F172A;
  margin-bottom: 16px;
}
.blue-word { color: #2563EB; }
.lead {
  font-size: 24px;
  color: #475569;
  font-weight: 600;
  line-height: 1.5;
  margin-bottom: 36px;
}

/* Feature 4-Grid Bento */
.bento-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 20px;
}
.bento-item {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 20px;
  padding: 26px 24px;
  box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
}
.bento-icon-bar {
  font-size: 32px;
  margin-bottom: 12px;
}
.bento-title {
  font-size: 22px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 6px;
}
.bento-desc {
  font-size: 16px;
  color: #64748B;
  font-weight: 500;
  line-height: 1.5;
}

.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1.5px solid #E2E8F0;
  padding-top: 30px;
}
.btn-primary {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 22px;
  font-weight: 800;
  padding: 14px 34px;
  border-radius: 12px;
  box-shadow: 0 10px 20px rgba(37,99,235,0.25);
}
.footer-info {
  text-align: left;
}
.footer-info-site {
  font-size: 24px;
  font-weight: 900;
  color: #2563EB;
  direction: ltr;
}
.footer-info-sub {
  font-size: 15px;
  color: #64748B;
  font-weight: 700;
}
</style>
</head>
<body>
<div class="header">
  <div class="suite-tag">🎯 منظومة إدارة تعليمية شاملة</div>
  <div>${wordmarkSvgBlue}</div>
</div>

<div class="content">
  <div class="big-title">
    كل أدوات التدريس وإدارة الأكاديمية<br>
    في <span class="blue-word">لوحة تحكم واحدة بسيطة.</span>
  </div>
  <div class="lead">
    وفر وقت المتابعة اليدوية وركز في شرحك.. رِواق هيدير كل التفاصيل التقنية بدقة.
  </div>

  <div class="bento-grid">
    <div class="bento-item">
      <div class="bento-icon-bar">🛡️ 🎥</div>
      <div class="bento-title">حماية قصوى للفيديوهات</div>
      <div class="bento-desc">روابط تشغيل مشفرة خاصة بالمنصة تمنع التحميل والتسريب وتدعم يوتيوب وسيرفرات رِواق.</div>
    </div>
    <div class="bento-item">
      <div class="bento-icon-bar">📝 ⏱️</div>
      <div class="bento-title">اختبارات إلكترونية وبنوك أسئلة</div>
      <div class="bento-desc">اختبارات بعد كل درس أو وحدة مع تصحيح تلقائي وإمكانية اشتراط النجاح لفتح الدرس القادم.</div>
    </div>
    <div class="bento-item">
      <div class="bento-icon-bar">👥 🔑</div>
      <div class="bento-title">فريق عمل ومساعدين بصلاحيات</div>
      <div class="bento-desc">أضف مساعدين بأذونات محددة (تصحيح الاختبارات، مراجعة الإيصالات، أو رفع المحتوى) دون كشف أسرارك.</div>
    </div>
    <div class="bento-item">
      <div class="bento-icon-bar">📊 📈</div>
      <div class="bento-title">إحصائيات وتقارير تفصيلية</div>
      <div class="bento-desc">تابع تقدم كل طالب، نسبة مشاهدة الدروس، وأرباح كل كورس بدقة ووضوح لحظة بلحظة.</div>
    </div>
  </div>
</div>

<div class="footer">
  <div class="btn-primary">انضم لنخبة معلمي رِواق اليوم 🎓</div>
  <div class="footer-info">
    <div class="footer-info-site">riwaq-academy.org</div>
    <div class="footer-info-sub">التجربة مجانية وبدون أي التزام</div>
  </div>
</div>
</body>
</html>`;

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';
fs.writeFileSync(path.join(outDir, 'poster-1-zero-commission.html'), poster1Html);
fs.writeFileSync(path.join(outDir, 'poster-2-your-brand.html'), poster2Html);
fs.writeFileSync(path.join(outDir, 'poster-3-instant-cash.html'), poster3Html);
fs.writeFileSync(path.join(outDir, 'poster-4-all-in-one.html'), poster4Html);

console.log('HTML posters generated successfully!');
