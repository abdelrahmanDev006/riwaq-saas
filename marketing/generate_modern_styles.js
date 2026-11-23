const fs = require('fs');
const path = require('path');

const wordmarkSvgBlue = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="50" viewBox="0 0 500 390" role="img" aria-label="رِواق"><g fill="#2563EB" transform="translate(36.669921875 208.96309988839283) scale(0.107421875 -0.107421875)"><path d="M1163 1009Q1125 964 1101 936Q1077 908 1063 892Q1049 876 1042.5 869.5Q1036 863 1033 862Q1016 871 995.5 887.5Q975 904 956 919Q937 934 922 944Q907 954 901 952Q896 951 887 941.5Q878 932 867.5 919Q857 906 846 890Q835 874 826 861Q817 848 810.5 838.5Q804 829 803 828L650 937Q650 949 665.5 971Q681 993 700.5 1015.5Q720 1038 737 1055Q754 1072 757 1074Q761 1083 776.5 1073Q792 1063 812.5 1045.5Q833 1028 855 1008.5Q877 989 894 979L919 1004Q932 1018 946 1037Q960 1056 973.5 1073.5Q987 1091 999 1104.5Q1011 1118 1020 1121ZM1377 -14Q1379 -115 1346.5 -203Q1314 -291 1256 -364Q1198 -437 1119.5 -494Q1041 -551 951 -590.5Q861 -630 764 -650.5Q667 -671 573 -671Q459 -671 360 -640Q261 -609 188 -552Q115 -495 73 -415.5Q31 -336 31 -238Q31 -199 45.5 -141Q60 -83 86 -20Q112 43 147.5 103.5Q183 164 225 208Q240 197 230.5 170.5Q221 144 205.5 96.5Q190 49 176.5 -23Q163 -95 169 -198Q209 -325 314 -392.5Q419 -460 595 -460Q651 -460 723 -448.5Q795 -437 870 -415Q945 -393 1016.5 -360Q1088 -327 1144 -284Q1200 -241 1234.5 -188Q1269 -135 1269 -72Q1269 -33 1256 3.5Q1243 40 1212 78Q1185 49 1152.5 27.5Q1120 6 1087 -7.5Q1054 -21 1024 -25.5Q994 -30 972 -25Q960 -23 944.5 -17.5Q929 -12 912.5 -2Q896 8 879.5 21.5Q863 35 850 52Q824 86 808.5 133Q793 180 793 237Q810 348 833.5 428Q857 508 884 559.5Q911 611 940 635Q969 659 998 659Q1043 659 1083.5 635.5Q1124 612 1163.5 558.5Q1203 505 1242 418.5Q1281 332 1323 205Q1351 118 1363 64Q1375 10 1377 -14ZM1102 265Q1102 286 1090.5 306Q1079 326 1061.5 344.5Q1044 363 1024 379Q1004 395 988 406Q961 387 942 358.5Q923 330 919 307Q919 296 922.5 281.5Q926 267 935 253.5Q944 240 959.5 230.5Q975 221 998 220Q1015 218 1032 221Q1049 224 1067 229Q1102 241 1102 265Z" transform="translate(0 0)"/><path d="M244 1339Q238 1204 241 1084.5Q244 965 247 849.5Q250 734 248 616Q246 498 230 365Q223 310 214 256Q205 202 194 142Q183 119 172 95Q161 71 150.5 51.5Q140 32 130.5 19Q121 6 114 5Q113 6 113 16L113 27L113 49L113 94L113 178L113 344Q113 469 112 591Q111 713 108.5 838Q106 963 102 1095Q98 1227 92 1373Q105 1394 118 1422.5Q131 1451 144.5 1479.5Q158 1508 173.5 1533Q189 1558 207 1572Q224 1577 232 1554Q240 1531 242.5 1495Q245 1459 244.5 1416.5Q244 1374 244 1339Z" transform="translate(1382 0)"/><path d="M860 312Q860 226 840 128.5Q820 31 782 -65.5Q744 -162 690 -250.5Q636 -339 568 -407Q500 -475 420 -515.5Q340 -556 250 -556Q204 -556 109 -543.5Q14 -531 -146 -499Q-168 -496 -171 -481Q-174 -466 -160 -451Q-60 -442 13 -436Q86 -430 142 -422.5Q198 -415 241 -404.5Q284 -394 323 -377Q362 -360 401 -334Q440 -308 488 -269Q646 -142 754 116Q756 121 756 131L756 144Q756 165 750 184Q744 203 734 238Q716 189 702 157Q688 125 672 106.5Q656 88 637 80.5Q618 73 590 73Q530 73 492 96Q454 119 434 157Q414 195 410 243.5Q406 292 415 344.5Q424 397 443 448.5Q462 500 489 542.5Q516 585 548 615.5Q580 646 614 656Q656 656 699 622Q742 588 778 536.5Q814 485 837 424.5Q860 364 860 312ZM650 342Q638 373 620 381.5Q602 390 566 390L542 342Q542 326 576 313L608 305Q618 305 630 316Z" transform="translate(1694 0)"/><path d="M1002 -676Q1002 -763 957 -788L563 -1011Q564 -983 568 -964.5Q572 -946 581.5 -932Q591 -918 607 -906.5Q623 -895 649 -880Z" transform="translate(2935 -293)"/><path d="M922 239Q922 173 910.5 98.5Q899 24 877 -51.5Q855 -127 824 -199.5Q793 -272 754 -334.5Q715 -397 668 -445Q621 -493 569 -519Q548 -531 512.5 -538Q477 -545 417 -543.5Q357 -542 266 -530.5Q175 -519 43 -493Q34 -490 24 -480Q14 -470 3 -439L218 -428Q272 -427 334 -407.5Q396 -388 459 -353.5Q522 -319 582.5 -272.5Q643 -226 693 -170.5Q743 -115 780 -53Q817 9 833 74Q776 180 743 245Q710 310 693.5 347.5Q677 385 672.5 401Q668 417 668 426Q668 430 676.5 451.5Q685 473 696 497.5Q707 522 719 543Q731 564 737 568Q749 568 767.5 549.5Q786 531 806.5 501Q827 471 847.5 434Q868 397 884.5 360.5Q901 324 911.5 291.5Q922 259 922 239Z" transform="translate(2557 0)"/></g></svg>`;

const wordmarkSvgBlack = wordmarkSvgBlue.replace(/#2563EB/g, '#0F172A');

// STYLE A: SWISS MINIMALIST MONOLITH (Pure Architectural Clarity, Monospaced Accents, High Contrast)
const styleA_SwissMonolith = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Space+Mono:wght@700&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #FCFCF9;
  color: #111827;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 84px 90px;
}

/* Subtle architectural hairline border frame */
.outer-frame {
  position: absolute; inset: 40px;
  border: 1px solid #E5E7EB;
  pointer-events: none;
}

/* Top Meta */
.top-meta {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 2px solid #111827;
  padding-bottom: 24px;
}
.meta-id {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #6B7280;
  letter-spacing: 2px;
  text-transform: uppercase;
}
.meta-tag {
  font-size: 16px;
  font-weight: 800;
  color: #111827;
  margin-top: 4px;
}

/* Giant Number Drama */
.hero-block {
  margin-top: 30px;
  margin-bottom: 20px;
}
.giant-number-wrap {
  display: flex;
  align-items: baseline;
  gap: 24px;
  margin-bottom: 10px;
}
.giant-number {
  font-family: 'Space Mono', monospace;
  font-size: 170px;
  font-weight: 700;
  line-height: 0.8;
  color: #111827;
  letter-spacing: -6px;
}
.giant-unit {
  font-size: 42px;
  font-weight: 900;
  color: #2563EB;
  line-height: 1.1;
}
.hero-statement {
  font-size: 52px;
  font-weight: 900;
  line-height: 1.25;
  color: #111827;
  margin-top: 20px;
  letter-spacing: -0.5px;
}
.hero-statement span {
  color: #2563EB;
  text-decoration: underline;
  text-decoration-thickness: 4px;
  text-underline-offset: 8px;
}

/* The Swiss Audit Table */
.audit-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 20px;
  margin-bottom: 30px;
}
.audit-table th {
  text-align: right;
  font-size: 15px;
  font-weight: 800;
  color: #6B7280;
  text-transform: uppercase;
  letter-spacing: 1px;
  padding-bottom: 14px;
  border-bottom: 2px solid #111827;
}
.audit-table td {
  padding: 20px 0;
  font-size: 20px;
  border-bottom: 1px solid #E5E7EB;
  vertical-align: middle;
}
.audit-table tr:last-child td {
  border-bottom: 2px solid #111827;
}
.td-item { font-weight: 800; color: #111827; width: 34%; }
.td-old { color: #DC2626; font-weight: 700; font-family: 'Space Mono', monospace; font-size: 18px; width: 33%; }
.td-riwaq { color: #059669; font-weight: 900; font-size: 22px; width: 33%; }

/* Bottom Action Bar */
.bottom-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  border-top: 1px solid #E5E7EB;
  padding-top: 28px;
}
.footnote {
  font-size: 16px;
  color: #6B7280;
  font-weight: 600;
  line-height: 1.5;
  max-width: 600px;
}
.footnote b { color: #111827; }
.url-tag {
  font-family: 'Space Mono', monospace;
  font-size: 26px;
  font-weight: 700;
  color: #111827;
  direction: ltr;
}
</style>
</head>
<body>
<div class="outer-frame"></div>

<div class="top-meta">
  <div>
    <div class="meta-id">FINANCIAL AUDIT // EG-2026</div>
    <div class="meta-tag">تقرير الشفافية المالية لمعلمي الأونلاين</div>
  </div>
  <div>${wordmarkSvgBlack}</div>
</div>

<div class="hero-block">
  <div class="giant-number-wrap">
    <div class="giant-number">0.0%</div>
    <div class="giant-unit">عمولة اقتطاع.<br>كامل أرباحك لك.</div>
  </div>
  <div class="hero-statement">
    ليه المنصات تشاركك في <span>30% من جهدك</span>، وفلوسك تتجمد شهر؟
  </div>
</div>

<table class="audit-table">
  <thead>
    <tr>
      <th>المعيار</th>
      <th>المنصات العامة التقليدية</th>
      <th>أكاديميتك المستقلة على رِواق</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td class="td-item">الاستقطاع من مبيعاتك</td>
      <td class="td-old">خصم 20% إلى 35%</td>
      <td class="td-riwaq">0% (صفر عمولة دائماً)</td>
    </tr>
    <tr>
      <td class="td-item">سرعة وصول أموالك</td>
      <td class="td-old">بعد 30 إلى 45 يوم</td>
      <td class="td-riwaq">لحظياً على محفظتك</td>
    </tr>
    <tr>
      <td class="td-item">ملكية بيانات الطلاب</td>
      <td class="td-old">ملك للمنصة ومنافسيك</td>
      <td class="td-riwaq">ملكك 100% ومشفرة</td>
    </tr>
  </tbody>
</table>

<div class="bottom-bar">
  <div class="footnote">
    استقل بأكاديميتك الآن باشتراك شهري ثابت يبدأ من سعر كورس واحد عندك.<br>
    <b>ابدأ تجربتك المجانية لمدة 7 أيام بدون أي فيزا أو التزام.</b>
  </div>
  <div class="url-tag">RIWAQ-ACADEMY.ORG</div>
</div>
</body>
</html>`;

// STYLE B: LINEAR / APPLE SOFT-TECH (Frosted Layers, Micro-Hardware Aesthetics, Haptic Floating Card)
const styleB_LinearSoftTech = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=JetBrains+Mono:wght@600;800&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #FFFFFF;
  color: #0F172A;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 84px 90px;
}

/* Subtle radial glow */
.ambient-soft {
  position: absolute;
  top: -150px; left: 50%;
  transform: translateX(-50%);
  width: 800px; height: 500px;
  background: radial-gradient(circle, rgba(37,99,235,0.07) 0%, rgba(255,255,255,0) 70%);
  pointer-events: none;
}

/* Top Island */
.top-island {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
}
.pill-badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: #F1F5F9;
  border: 1px solid #E2E8F0;
  padding: 8px 22px;
  border-radius: 9999px;
  font-size: 15px;
  font-weight: 800;
  color: #334155;
}
.pill-dot { width: 8px; height: 8px; background: #2563EB; border-radius: 50%; }

/* Core Typography */
.core-content {
  position: relative;
  z-index: 2;
  margin-top: 20px;
}
.kicker {
  font-size: 20px;
  font-weight: 800;
  color: #2563EB;
  margin-bottom: 12px;
  letter-spacing: 0.5px;
}
.title-bold {
  font-size: 56px;
  font-weight: 900;
  line-height: 1.25;
  color: #0F172A;
  margin-bottom: 18px;
  letter-spacing: -0.5px;
}
.desc-text {
  font-size: 22px;
  color: #64748B;
  font-weight: 600;
  line-height: 1.55;
  max-width: 860px;
  margin-bottom: 36px;
}

/* Floating Precision Card (Hardware Double-Bezel) */
.floating-terminal {
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 28px;
  padding: 12px;
  box-shadow: 0 30px 60px -20px rgba(15,23,42,0.08), 0 10px 20px -10px rgba(15,23,42,0.04);
  margin-bottom: 36px;
}
.terminal-inner {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 20px;
  padding: 32px 36px;
}
.tx-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #F1F5F9;
  padding-bottom: 20px;
  margin-bottom: 24px;
}
.tx-status-pill {
  background: #ECFDF5;
  border: 1px solid #A7F3D0;
  color: #065F46;
  font-size: 14px;
  font-weight: 800;
  padding: 6px 16px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.tx-amount-big {
  font-family: 'JetBrains Mono', monospace;
  font-size: 44px;
  font-weight: 800;
  color: #059669;
  line-height: 1;
}
.tx-amount-sub {
  font-size: 14px;
  font-weight: 700;
  color: #64748B;
  margin-top: 4px;
}

.tx-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.tx-col {
  background: #F8FAFC;
  border: 1px solid #F1F5F9;
  padding: 16px;
  border-radius: 14px;
}
.tx-label {
  font-size: 13px;
  color: #64748B;
  font-weight: 700;
  margin-bottom: 4px;
}
.tx-val {
  font-size: 18px;
  font-weight: 800;
  color: #0F172A;
}

/* Bottom Bar */
.bottom-dock {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid #F1F5F9;
  padding-top: 24px;
  position: relative;
  z-index: 2;
}
.cta-button {
  background: #0F172A;
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 800;
  padding: 16px 36px;
  border-radius: 9999px;
  box-shadow: 0 10px 20px rgba(15,23,42,0.15);
}
.url-clean {
  font-family: 'JetBrains Mono', monospace;
  font-size: 22px;
  font-weight: 800;
  color: #2563EB;
  direction: ltr;
}
</style>
</head>
<body>
<div class="ambient-soft"></div>

<div class="top-island">
  <div class="pill-badge"><span class="pill-dot"></span> البنية التحتية للمعلمين المستقلين</div>
  <div>${wordmarkSvgBlue}</div>
</div>

<div class="core-content">
  <div class="kicker">التحصيل اللحظي المباشر // 0% عمولة</div>
  <div class="title-bold">
    أرباح مبيعاتك في محفظتك..<br>
    في نفس الثانية اللي الطالب بيدفع فيها.
  </div>
  <div class="desc-text">
    ليه تستنى 30 يوماً لحد ما المنصات توافق تحولك فلوسك بعد خصم ربعها؟<br>
    في رِواق، الطالب بيحول مباشرة على محفظتك (إنستاباي أو فودافون كاش) والكاش في جيبك لحظياً.
  </div>

  <div class="floating-terminal">
    <div class="terminal-inner">
      <div class="tx-header">
        <div>
          <div class="tx-amount-big">+850.00 EGP</div>
          <div class="tx-amount-sub">صافي محوّل لحسابك فوراً بدون أي استقطاع</div>
        </div>
        <div class="tx-status-pill">● تم التحصيل والتفعيل بنجاح</div>
      </div>
      <div class="tx-grid">
        <div class="tx-col">
          <div class="tx-label">طريقة الدفع</div>
          <div class="tx-val" style="color:#2563EB;">InstaPay فوري</div>
        </div>
        <div class="tx-col">
          <div class="tx-label">عمولة رِواق</div>
          <div class="tx-val" style="color:#059669;">0.00 EGP (0%)</div>
        </div>
        <div class="tx-col">
          <div class="tx-label">صلاحية وصول الطالب</div>
          <div class="tx-val">تفعيل آلي لحظي</div>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="bottom-dock">
  <div class="cta-button">ابدأ تجربتك المجانية 7 أيام</div>
  <div class="url-clean">riwaq-academy.org</div>
</div>
</body>
</html>`;

// STYLE C: ARCHITECTURAL TECHNICAL GRID (Raycast / Tech Hardware / Pure Precision)
const styleC_ArchitecturalGrid = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Space+Mono:wght@700&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #F8FAFC;
  color: #0F172A;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 80px 84px;
}

/* Technical grid & crosshairs */
.grid-bg {
  position: absolute; inset: 0;
  background-image: radial-gradient(#CBD5E1 1px, transparent 1px);
  background-size: 40px 40px;
  pointer-events: none;
}
.corner-tick {
  position: absolute; width: 14px; height: 14px;
  font-family: 'Space Mono', monospace; font-size: 16px; color: #94A3B8;
  line-height: 1; pointer-events: none;
}
.c-tl { top: 30px; left: 30px; }
.c-tr { top: 30px; right: 30px; }
.c-bl { bottom: 30px; left: 30px; }
.c-br { bottom: 30px; right: 30px; }

/* Top Header */
.top-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1.5px solid #CBD5E1;
  padding-bottom: 24px;
  position: relative;
  z-index: 2;
}
.sys-label {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: #2563EB;
  letter-spacing: 1.5px;
  font-weight: 700;
}
.sys-title {
  font-size: 18px;
  font-weight: 900;
  color: #0F172A;
}

/* Hero Content */
.main-stage {
  position: relative;
  z-index: 2;
  margin-top: 10px;
}
.stage-headline {
  font-size: 58px;
  font-weight: 900;
  line-height: 1.25;
  color: #0F172A;
  margin-bottom: 16px;
  letter-spacing: -0.5px;
}
.stage-headline span {
  color: #2563EB;
}
.stage-sub {
  font-size: 22px;
  color: #475569;
  font-weight: 600;
  line-height: 1.5;
  margin-bottom: 34px;
}

/* Chrome Address Mockup */
.browser-chrome {
  background: #FFFFFF;
  border: 2px solid #2563EB;
  border-radius: 20px;
  padding: 18px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 15px 35px -10px rgba(37,99,235,0.15);
  margin-bottom: 24px;
}
.url-domain {
  font-family: 'Space Mono', monospace;
  font-size: 24px;
  font-weight: 700;
  direction: ltr;
  color: #0F172A;
}
.url-domain span {
  color: #2563EB;
  background: #EFF6FF;
  padding: 4px 8px;
  border-radius: 6px;
}
.chrome-tag {
  background: #10B981;
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 800;
  padding: 6px 14px;
  border-radius: 8px;
}

/* 3-Pillar Architectural Specs */
.specs-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 28px;
}
.spec-card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 16px;
  padding: 22px 20px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.02);
}
.spec-index {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #2563EB;
  margin-bottom: 8px;
}
.spec-head {
  font-size: 19px;
  font-weight: 800;
  color: #0F172A;
  margin-bottom: 6px;
}
.spec-body {
  font-size: 14px;
  color: #64748B;
  line-height: 1.5;
}

/* Footer Section */
.footer-stage {
  border-top: 1.5px solid #CBD5E1;
  padding-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
}
.footer-claim {
  font-size: 17px;
  font-weight: 700;
  color: #475569;
}
.footer-claim b { color: #0F172A; }
.footer-btn {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 17px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(37,99,235,0.25);
}
</style>
</head>
<body>
<div class="grid-bg"></div>
<div class="corner-tick c-tl">+</div>
<div class="corner-tick c-tr">+</div>
<div class="corner-tick c-bl">+</div>
<div class="corner-tick c-br">+</div>

<div class="top-header">
  <div>
    <div class="sys-label">INFRASTRUCTURE // SYSTEM SPEC</div>
    <div class="sys-title">استقلالية وهوية المعلم الرقمية</div>
  </div>
  <div>${wordmarkSvgBlue}</div>
</div>

<div class="main-stage">
  <div class="stage-headline">
    ابني براندك التعليمي الخاص..<br>
    <span>مش براند المنصة.</span>
  </div>
  <div class="stage-sub">
    الطلاب جايين لاسمك إنت وشرحك إنت. امتلك أكاديميتك برابط خاص، واحفظ بيانات طلابك لنفسك دون أن يظهر لهم أي مدرس منافس.
  </div>

  <div class="browser-chrome">
    <div class="url-domain">https://<span>your-name</span>.riwaq-academy.org</div>
    <div class="chrome-tag">أكاديميتك المستقلة 100%</div>
  </div>

  <div class="specs-row">
    <div class="spec-card">
      <div class="spec-index">[01 // SOVEREIGNTY]</div>
      <div class="spec-head">ملكية البيانات</div>
      <div class="spec-body">أرقام وإيميلات طلابك ملكك أنت فقط ولا تستخدم المنصة بياناتهم للتسويق لأي مدرس آخر.</div>
    </div>
    <div class="spec-card">
      <div class="spec-index">[02 // ZERO-RIVALS]</div>
      <div class="spec-head">صفر منافسة</div>
      <div class="spec-body">أكاديميتك مغلقة بالكامل على كورساتك وشرحك، ولا يظهر للطالب أي كورس لمدرس بديل.</div>
    </div>
    <div class="spec-card">
      <div class="spec-index">[03 // ANTI-PIRACY]</div>
      <div class="spec-head">حماية المحتوى</div>
      <div class="spec-body">علامة مائية ذكية ديناميكية برقم كود الطالب تتحرك على الشاشة لمنع التصوير والتسريب.</div>
    </div>
  </div>
</div>

<div class="footer-stage">
  <div class="footer-claim">
    التجهيز لا يستغرق أكثر من دقيقتين • <b>ابدأ 7 أيام تجربة مجانية</b>
  </div>
  <div class="footer-btn">انشئ أكاديميتك الآن</div>
</div>
</body>
</html>`;

// STYLE D: BOLD EDITORIAL STATEMENT (Newspaper / Large Magazine Spread / Pure Typographic Contrast)
const styleD_EditorialManifesto = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Playfair+Display:ital,wght@1,700&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #F5F3EF;
  color: #18181B;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 84px 90px;
}

.top-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 2px solid #18181B;
  padding-bottom: 24px;
}
.masthead-tag {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 2px;
  color: #71717A;
  text-transform: uppercase;
}

/* The Monster Typographic Hook */
.manifesto-block {
  margin-top: 30px;
}
.manifesto-quote {
  font-size: 72px;
  font-weight: 900;
  line-height: 1.15;
  color: #18181B;
  letter-spacing: -1px;
  margin-bottom: 28px;
}
.manifesto-quote span.highlight {
  color: #2563EB;
}

.manifesto-body {
  font-size: 26px;
  color: #3F3F46;
  font-weight: 600;
  line-height: 1.6;
  max-width: 900px;
  border-right: 4px solid #18181B;
  padding-right: 24px;
  margin-bottom: 40px;
}

/* Contrast Manifesto Box */
.manifesto-box {
  background: #18181B;
  color: #F4F4F0;
  border-radius: 20px;
  padding: 32px 36px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.box-col h4 {
  font-size: 22px;
  font-weight: 900;
  color: #F4F4F0;
  margin-bottom: 6px;
}
.box-col p {
  font-size: 16px;
  color: #A1A1AA;
}
.box-badge {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 12px;
  white-space: nowrap;
}

/* Bottom Bar */
.bottom-rule {
  border-top: 2px solid #18181B;
  padding-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.bottom-issue {
  font-size: 16px;
  font-weight: 800;
  color: #71717A;
}
.bottom-url {
  font-size: 26px;
  font-weight: 900;
  color: #18181B;
  direction: ltr;
  letter-spacing: 0.5px;
}
</style>
</head>
<body>

<div class="top-bar">
  <div class="masthead-tag">RIWAQ ESSAYS // ISSUE 01</div>
  <div>${wordmarkSvgBlack}</div>
</div>

<div class="manifesto-block">
  <div class="manifesto-quote">
    الطلاب بيشتروا كورس المستر..<br>
    <span class="highlight">مش كورس المنصة.</span>
  </div>
  <div class="manifesto-body">
    المعلم بيبني سمعته واسمه بتعب سنين في السنتر والقاعات.<br>
    المنصات العامة بتاخد تعبك ده وتكبّر بيه علامتها هي، وتستهدف طلابك بكورسات مدرسين غيرك وبتاخد ربع أرباحك.<br><br>
    <b>رِواق بتديك البنية التحتية الكاملة عشان تمتلك أكاديميتك المستقلة، بأرباحك كاملة دون أي عمولة.</b>
  </div>
</div>

<div class="manifesto-box">
  <div class="box-col">
    <h4>أكاديميتك، سيادتك، وأرباحك كاملة 100%.</h4>
    <p>رابط خاص بك • تحصيل لحظي على محفظتك • حماية فيديوهاتك من التسريب</p>
  </div>
  <div class="box-badge">ابدأ 7 أيام مجاناً</div>
</div>

<div class="bottom-rule">
  <div class="bottom-issue">منصة رِواق للبنية التحتية التعليمية المستقلة</div>
  <div class="bottom-url">riwaq-academy.org</div>
</div>
</body>
</html>`;

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';
fs.writeFileSync(path.join(outDir, 'style-1-swiss-monolith.html'), styleA_SwissMonolith);
fs.writeFileSync(path.join(outDir, 'style-2-linear-soft-tech.html'), styleB_LinearSoftTech);
fs.writeFileSync(path.join(outDir, 'style-3-architectural-grid.html'), styleC_ArchitecturalGrid);
fs.writeFileSync(path.join(outDir, 'style-4-editorial-manifesto.html'), styleD_EditorialManifesto);

console.log('4 Distinct ultra-modern styles generated successfully!');
