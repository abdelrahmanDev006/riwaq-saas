const fs = require('fs');
const path = require('path');

const wordmarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="50" viewBox="0 0 500 390" role="img" aria-label="رِواق"><g fill="#FFFFFF" transform="translate(36.669921875 208.96309988839283) scale(0.107421875 -0.107421875)"><path d="M1163 1009Q1125 964 1101 936Q1077 908 1063 892Q1049 876 1042.5 869.5Q1036 863 1033 862Q1016 871 995.5 887.5Q975 904 956 919Q937 934 922 944Q907 954 901 952Q896 951 887 941.5Q878 932 867.5 919Q857 906 846 890Q835 874 826 861Q817 848 810.5 838.5Q804 829 803 828L650 937Q650 949 665.5 971Q681 993 700.5 1015.5Q720 1038 737 1055Q754 1072 757 1074Q761 1083 776.5 1073Q792 1063 812.5 1045.5Q833 1028 855 1008.5Q877 989 894 979L919 1004Q932 1018 946 1037Q960 1056 973.5 1073.5Q987 1091 999 1104.5Q1011 1118 1020 1121ZM1377 -14Q1379 -115 1346.5 -203Q1314 -291 1256 -364Q1198 -437 1119.5 -494Q1041 -551 951 -590.5Q861 -630 764 -650.5Q667 -671 573 -671Q459 -671 360 -640Q261 -609 188 -552Q115 -495 73 -415.5Q31 -336 31 -238Q31 -199 45.5 -141Q60 -83 86 -20Q112 43 147.5 103.5Q183 164 225 208Q240 197 230.5 170.5Q221 144 205.5 96.5Q190 49 176.5 -23Q163 -95 169 -198Q209 -325 314 -392.5Q419 -460 595 -460Q651 -460 723 -448.5Q795 -437 870 -415Q945 -393 1016.5 -360Q1088 -327 1144 -284Q1200 -241 1234.5 -188Q1269 -135 1269 -72Q1269 -33 1256 3.5Q1243 40 1212 78Q1185 49 1152.5 27.5Q1120 6 1087 -7.5Q1054 -21 1024 -25.5Q994 -30 972 -25Q960 -23 944.5 -17.5Q929 -12 912.5 -2Q896 8 879.5 21.5Q863 35 850 52Q824 86 808.5 133Q793 180 793 237Q810 348 833.5 428Q857 508 884 559.5Q911 611 940 635Q969 659 998 659Q1043 659 1083.5 635.5Q1124 612 1163.5 558.5Q1203 505 1242 418.5Q1281 332 1323 205Q1351 118 1363 64Q1375 10 1377 -14ZM1102 265Q1102 286 1090.5 306Q1079 326 1061.5 344.5Q1044 363 1024 379Q1004 395 988 406Q961 387 942 358.5Q923 330 919 307Q919 296 922.5 281.5Q926 267 935 253.5Q944 240 959.5 230.5Q975 221 998 220Q1015 218 1032 221Q1049 224 1067 229Q1102 241 1102 265Z" transform="translate(0 0)"/><path d="M244 1339Q238 1204 241 1084.5Q244 965 247 849.5Q250 734 248 616Q246 498 230 365Q223 310 214 256Q205 202 194 142Q183 119 172 95Q161 71 150.5 51.5Q140 32 130.5 19Q121 6 114 5Q113 6 113 16L113 27L113 49L113 94L113 178L113 344Q113 469 112 591Q111 713 108.5 838Q106 963 102 1095Q98 1227 92 1373Q105 1394 118 1422.5Q131 1451 144.5 1479.5Q158 1508 173.5 1533Q189 1558 207 1572Q224 1577 232 1554Q240 1531 242.5 1495Q245 1459 244.5 1416.5Q244 1374 244 1339Z" transform="translate(1382 0)"/><path d="M860 312Q860 226 840 128.5Q820 31 782 -65.5Q744 -162 690 -250.5Q636 -339 568 -407Q500 -475 420 -515.5Q340 -556 250 -556Q204 -556 109 -543.5Q14 -531 -146 -499Q-168 -496 -171 -481Q-174 -466 -160 -451Q-60 -442 13 -436Q86 -430 142 -422.5Q198 -415 241 -404.5Q284 -394 323 -377Q362 -360 401 -334Q440 -308 488 -269Q646 -142 754 116Q756 121 756 131L756 144Q756 165 750 184Q744 203 734 238Q716 189 702 157Q688 125 672 106.5Q656 88 637 80.5Q618 73 590 73Q530 73 492 96Q454 119 434 157Q414 195 410 243.5Q406 292 415 344.5Q424 397 443 448.5Q462 500 489 542.5Q516 585 548 615.5Q580 646 614 656Q656 656 699 622Q742 588 778 536.5Q814 485 837 424.5Q860 364 860 312ZM650 342Q638 373 620 381.5Q602 390 566 390L542 342Q542 326 576 313L608 305Q618 305 630 316Z" transform="translate(1694 0)"/><path d="M1002 -676Q1002 -763 957 -788L563 -1011Q564 -983 568 -964.5Q572 -946 581.5 -932Q591 -918 607 -906.5Q623 -895 649 -880Z" transform="translate(2935 -293)"/><path d="M922 239Q922 173 910.5 98.5Q899 24 877 -51.5Q855 -127 824 -199.5Q793 -272 754 -334.5Q715 -397 668 -445Q621 -493 569 -519Q548 -531 512.5 -538Q477 -545 417 -543.5Q357 -542 266 -530.5Q175 -519 43 -493Q34 -490 24 -480Q14 -470 3 -439L218 -428Q272 -427 334 -407.5Q396 -388 459 -353.5Q522 -319 582.5 -272.5Q643 -226 693 -170.5Q743 -115 780 -53Q817 9 833 74Q776 180 743 245Q710 310 693.5 347.5Q677 385 672.5 401Q668 417 668 426Q668 430 676.5 451.5Q685 473 696 497.5Q707 522 719 543Q731 564 737 568Q749 568 767.5 549.5Q786 531 806.5 501Q827 471 847.5 434Q868 397 884.5 360.5Q901 324 911.5 291.5Q922 259 922 239Z" transform="translate(2557 0)"/></g></svg>`;

const poster1RealityCheck = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #040711;
  color: #F8FAFC;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 80px 84px;
}

/* Subtle architectural hairline grid */
.grid-lines {
  position: absolute; inset: 0;
  background-image: linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px);
  background-size: 80px 80px;
  pointer-events: none;
}
.ambient-glow {
  position: absolute;
  top: 15%; left: 50%;
  transform: translateX(-50%);
  width: 700px; height: 500px;
  background: radial-gradient(circle, rgba(37,99,235,0.18) 0%, rgba(4,7,17,0) 70%);
  pointer-events: none;
}

/* Header */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  padding-bottom: 28px;
}
.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.12);
  padding: 8px 20px;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 700;
  color: #94A3B8;
  letter-spacing: 0.5px;
}
.status-indicator {
  width: 8px; height: 8px;
  background: #3B82F6;
  border-radius: 50%;
  box-shadow: 0 0 10px #3B82F6;
}

/* Hero Typography */
.hero-section {
  position: relative;
  z-index: 2;
  margin-top: 20px;
  margin-bottom: 20px;
}
.main-title {
  font-size: 54px;
  font-weight: 900;
  line-height: 1.25;
  color: #FFFFFF;
  margin-bottom: 14px;
  letter-spacing: -0.5px;
}
.main-title span.accent {
  color: #60A5FA;
}
.subtitle {
  font-size: 22px;
  color: #94A3B8;
  font-weight: 500;
  line-height: 1.5;
}

/* Comparison Ledger (Hardware double-bezel) */
.comparison-wrapper {
  position: relative;
  z-index: 2;
  background: rgba(255,255,255,0.02);
  border: 1px solid rgba(255,255,255,0.08);
  padding: 10px;
  border-radius: 28px;
  margin-bottom: 24px;
}
.comparison-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

/* Column 1: Competitors (The Trap) */
.col-card {
  border-radius: 20px;
  padding: 34px 30px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.col-trap {
  background: #090E1A;
  border: 1px solid rgba(239, 68, 68, 0.2);
}
.col-header {
  border-bottom: 1px solid rgba(255,255,255,0.08);
  padding-bottom: 16px;
  margin-bottom: 24px;
}
.col-tag-trap {
  color: #F87171;
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 6px;
}
.col-name {
  font-size: 26px;
  font-weight: 900;
  color: #FFFFFF;
}

/* Column 2: Riwaq (The Solution) */
.col-riwaq {
  background: #0B142A;
  border: 1.5px solid rgba(37, 99, 235, 0.6);
  box-shadow: 0 20px 40px -15px rgba(37,99,235,0.3);
  position: relative;
}
.col-riwaq::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0; height: 3px;
  background: linear-gradient(90deg, #3B82F6, #60A5FA);
  border-radius: 20px 20px 0 0;
}
.col-tag-riwaq {
  color: #60A5FA;
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 1px;
  text-transform: uppercase;
  margin-bottom: 6px;
}

/* Comparison Rows */
.row-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 13px 0;
  border-bottom: 1px solid rgba(255,255,255,0.05);
}
.row-item:last-child {
  border-bottom: none;
}
.row-label {
  font-size: 17px;
  color: #94A3B8;
  font-weight: 600;
}
.row-val-trap {
  font-size: 18px;
  font-weight: 800;
  color: #E2E8F0;
  font-variant-numeric: tabular-nums;
}
.row-val-trap.loss {
  color: #EF4444;
}
.row-val-riwaq {
  font-size: 18px;
  font-weight: 800;
  color: #FFFFFF;
  font-variant-numeric: tabular-nums;
}
.row-val-riwaq.gain {
  color: #10B981;
}

/* Final Net Payout Box */
.net-box {
  margin-top: 24px;
  padding: 20px;
  border-radius: 14px;
  text-align: center;
}
.net-box-trap {
  background: rgba(239, 68, 68, 0.08);
  border: 1px dashed rgba(239, 68, 68, 0.3);
}
.net-box-riwaq {
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.4);
}
.net-label {
  font-size: 14px;
  font-weight: 700;
  color: #94A3B8;
  margin-bottom: 4px;
}
.net-amount {
  font-size: 38px;
  font-weight: 900;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.net-amount.red { color: #F87171; }
.net-amount.green { color: #34D399; }
.net-curr {
  font-size: 14px;
  font-weight: 700;
  margin-top: 4px;
  color: #94A3B8;
}

/* Impact Statement */
.impact-banner {
  background: rgba(37,99,235,0.1);
  border: 1px solid rgba(37,99,235,0.3);
  padding: 20px 28px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 28px;
  position: relative;
  z-index: 2;
}
.impact-text {
  font-size: 20px;
  font-weight: 800;
  color: #FFFFFF;
}
.impact-text span {
  color: #FBBF24;
}
.impact-sub {
  font-size: 15px;
  color: #94A3B8;
  font-weight: 600;
}
.impact-badge {
  background: #2563EB;
  color: #FFFFFF;
  padding: 10px 22px;
  border-radius: 10px;
  font-size: 17px;
  font-weight: 800;
  white-space: nowrap;
}

/* Footer */
.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid rgba(255,255,255,0.08);
  padding-top: 24px;
  position: relative;
  z-index: 2;
}
.footer-cta {
  font-size: 18px;
  font-weight: 700;
  color: #94A3B8;
}
.footer-cta b {
  color: #FFFFFF;
}
.site-brand {
  font-size: 24px;
  font-weight: 900;
  color: #60A5FA;
  direction: ltr;
  font-family: monospace;
}
</style>
</head>
<body>
<div class="grid-lines"></div>
<div class="ambient-glow"></div>

<div class="header">
  <div class="eyebrow-pill">
    <span class="status-indicator"></span>
    حسبة بالأرقام الصريحة • سوق التعليم الإلكتروني
  </div>
  <div>${wordmarkSvg}</div>
</div>

<div class="hero-section">
  <div class="main-title">
    لو مبيعات كورساتك 50 ألف جنيه في الشهر،<br>
    <span class="accent">إنت بتسيب كام على الترابيزة؟</span>
  </div>
  <div class="subtitle">
    مقارنة مالية مباشرة بين نموذج عمولات المنصات ونموذج الاستقلال مع رِواق.
  </div>
</div>

<div class="comparison-wrapper">
  <div class="comparison-grid">
    
    <!-- Trap Column -->
    <div class="col-card col-trap">
      <div>
        <div class="col-header">
          <div class="col-tag-trap">النموذج التقليدي</div>
          <div class="col-name">منصات العمولة</div>
        </div>
        
        <div class="row-item">
          <span class="row-label">إجمالي مبيعاتك</span>
          <span class="row-val-trap">50,000 ج.م</span>
        </div>
        <div class="row-item">
          <span class="row-label">نسبة المنصة (30%)</span>
          <span class="row-val-trap loss">-15,000 ج.م</span>
        </div>
        <div class="row-item">
          <span class="row-label">موعد استلام الكاش</span>
          <span class="row-val-trap">بعد 30 يوم</span>
        </div>
        <div class="row-item">
          <span class="row-label">بيئة المنصة</span>
          <span class="row-val-trap">إعلانات لمنافسيك</span>
        </div>
        <div class="row-item">
          <span class="row-label">بيانات طلابك</span>
          <span class="row-val-trap">ملك للمنصة</span>
        </div>
      </div>

      <div class="net-box net-box-trap">
        <div class="net-label">الصافي اللي بيوصل جيبك:</div>
        <div class="net-amount red">35,000</div>
        <div class="net-curr">جنيه مصري فقط</div>
      </div>
    </div>

    <!-- Riwaq Column -->
    <div class="col-card col-riwaq">
      <div>
        <div class="col-header">
          <div class="col-tag-riwaq">نموذج الاستقلال المالي</div>
          <div class="col-name">أكاديميتك على رِواق</div>
        </div>
        
        <div class="row-item">
          <span class="row-label">إجمالي مبيعاتك</span>
          <span class="row-val-riwaq">50,000 ج.م</span>
        </div>
        <div class="row-item">
          <span class="row-label">عمولة رِواق على البيع</span>
          <span class="row-val-riwaq gain">0% (صفر عمولة)</span>
        </div>
        <div class="row-item">
          <span class="row-label">موعد استلام الكاش</span>
          <span class="row-val-riwaq gain">لحظياً على محفظتك</span>
        </div>
        <div class="row-item">
          <span class="row-label">بيئة المنصة</span>
          <span class="row-val-riwaq">منصتك وهوّيتك وحدك</span>
        </div>
        <div class="row-item">
          <span class="row-label">بيانات طلابك</span>
          <span class="row-val-riwaq gain">ملكك 100% ومشفرة</span>
        </div>
      </div>

      <div class="net-box net-box-riwaq">
        <div class="net-label">الصافي اللي بيوصل جيبك:</div>
        <div class="net-amount green">50,000</div>
        <div class="net-curr">جنيه مصري بالكامل دون اقتطاع</div>
      </div>
    </div>

  </div>
</div>

<div class="impact-banner">
  <div>
    <div class="impact-text">الفرق في جيبك شهرياً: <span>+15,000 جنيه أرباح مستردة.</span></div>
    <div class="impact-sub">تكلفة رِواق؟ اشتراك شهري ثابت يبدأ من سعر كورس واحد عندك.</div>
  </div>
  <div class="impact-badge">ابدأ 7 أيام مجاناً</div>
</div>

<div class="footer">
  <div class="footer-cta">انضم لنخبة المعلمين المستقلين في مصر • <b>ابدأ الآن</b></div>
  <div class="site-brand">riwaq-academy.org</div>
</div>
</body>
</html>`;

const poster2OwnYourBrand = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #030712;
  color: #F8FAFC;
  font-family: 'Cairo', sans-serif;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 80px 84px;
}

.ambient-layer {
  position: absolute;
  top: -100px; right: -100px;
  width: 650px; height: 650px;
  background: radial-gradient(circle, rgba(37,99,235,0.2) 0%, rgba(3,7,18,0) 70%);
  pointer-events: none;
}
.grid-overlay {
  position: absolute; inset: 0;
  background-image: linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
  background-size: 70px 70px;
  pointer-events: none;
}

/* Header */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  padding-bottom: 28px;
}
.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.12);
  padding: 8px 20px;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 700;
  color: #94A3B8;
}
.pulse-dot {
  width: 8px; height: 8px;
  background: #2563EB;
  border-radius: 50%;
  box-shadow: 0 0 10px #2563EB;
}

/* Typography */
.content {
  position: relative;
  z-index: 2;
}
.headline-block {
  margin-bottom: 30px;
}
.lead-question {
  font-size: 24px;
  font-weight: 700;
  color: #94A3B8;
  margin-bottom: 12px;
}
.punchline {
  font-size: 56px;
  font-weight: 900;
  line-height: 1.25;
  color: #FFFFFF;
  margin-bottom: 14px;
  letter-spacing: -0.5px;
}
.punchline span.highlight {
  color: #60A5FA;
}
.subtext {
  font-size: 22px;
  color: #94A3B8;
  font-weight: 500;
  line-height: 1.55;
  max-width: 900px;
}

/* Architectural Visual: The Contrast */
.visual-contrast {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-bottom: 34px;
}

/* Sub-card 1: The Generic Trap */
.trap-card {
  background: rgba(15, 23, 42, 0.5);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 20px;
  padding: 24px 30px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  opacity: 0.75;
}
.trap-info h4 {
  font-size: 19px;
  font-weight: 800;
  color: #EF4444;
  margin-bottom: 4px;
}
.trap-info p {
  font-size: 16px;
  color: #94A3B8;
}
.trap-badge {
  font-size: 14px;
  font-weight: 800;
  color: #EF4444;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  padding: 6px 16px;
  border-radius: 8px;
}

/* Sub-card 2: The Sovereign Academy (Elevated hardware preview) */
.sovereign-card {
  background: #0B132B;
  border: 1.5px solid rgba(37, 99, 235, 0.6);
  box-shadow: 0 25px 50px -12px rgba(37,99,235,0.25);
  border-radius: 22px;
  padding: 28px 32px;
  position: relative;
  overflow: hidden;
}
.sovereign-card::after {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0; height: 3px;
  background: linear-gradient(90deg, #3B82F6, #60A5FA);
}
.browser-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: rgba(0,0,0,0.4);
  border: 1px solid rgba(255,255,255,0.1);
  padding: 14px 22px;
  border-radius: 12px;
  margin-bottom: 20px;
}
.browser-url {
  font-size: 22px;
  font-weight: 900;
  color: #FFFFFF;
  direction: ltr;
  font-family: monospace;
}
.browser-url span {
  color: #60A5FA;
}
.browser-tag {
  background: #10B981;
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 800;
  padding: 4px 12px;
  border-radius: 6px;
}

/* Sovereign Specs Grid */
.specs-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}
.spec-box {
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.06);
  padding: 18px 16px;
  border-radius: 14px;
}
.spec-number {
  font-size: 13px;
  font-weight: 900;
  color: #38BDF8;
  letter-spacing: 1px;
  margin-bottom: 6px;
}
.spec-title {
  font-size: 17px;
  font-weight: 800;
  color: #FFFFFF;
  margin-bottom: 4px;
}
.spec-desc {
  font-size: 14px;
  color: #94A3B8;
  line-height: 1.4;
}

/* Callout Bar */
.bottom-callout {
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.1);
  padding: 22px 30px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.callout-statement {
  font-size: 21px;
  font-weight: 800;
  color: #FFFFFF;
}
.callout-sub {
  font-size: 15px;
  color: #94A3B8;
  font-weight: 600;
}
.callout-action {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 10px;
  box-shadow: 0 10px 20px rgba(37,99,235,0.3);
}

/* Footer */
.footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px solid rgba(255,255,255,0.08);
  padding-top: 24px;
  position: relative;
  z-index: 2;
}
.footer-note {
  font-size: 17px;
  font-weight: 700;
  color: #64748B;
}
.footer-url {
  font-size: 24px;
  font-weight: 900;
  color: #60A5FA;
  direction: ltr;
  font-family: monospace;
}
</style>
</head>
<body>
<div class="ambient-layer"></div>
<div class="grid-overlay"></div>

<div class="header">
  <div class="eyebrow-pill">
    <span class="pulse-dot"></span>
    سيادة المعلم • الهوية والملكية الكاملة
  </div>
  <div>${wordmarkSvg}</div>
</div>

<div class="content">
  <div class="headline-block">
    <div class="lead-question">سؤال حقيقي لكل معلم ومركـز تعليمي:</div>
    <div class="punchline">
      الطلاب بيشتروا كورس المستر..<br>
      <span class="highlight">مش كورس المنصة.</span>
    </div>
    <div class="subtext">
      ليه بعد سنين من التعب وبناء السمعة، تحط محتواك في منصة عامة تكبّر اسمها هي، وتستهدف طلابك بكورسات مدرسين غيرك؟
    </div>
  </div>

  <div class="visual-contrast">
    <!-- The Trap -->
    <div class="trap-card">
      <div class="trap-info">
        <h4>المنصات العامة: إنت مجرد رقم في الفهرس</h4>
        <p>المنصة بتعرض كورسات منافسيك للطلاب اللي إنت جايبهم، وبياناتهم بتروح لغيرك.</p>
      </div>
      <div class="trap-badge">براند مش بتاعك</div>
    </div>

    <!-- The Sovereign Academy -->
    <div class="sovereign-card">
      <div class="browser-bar">
        <div class="browser-url">https://<span>your-name</span>.riwaq-academy.org</div>
        <div class="browser-tag">أكاديميتك المستقلة 100%</div>
      </div>

      <div class="specs-grid">
        <div class="spec-box">
          <div class="spec-number">01</div>
          <div class="spec-title">ملكية البيانات</div>
          <div class="spec-desc">أرقام وإيميلات طلابك ملكك أنت فقط ولا يطّلع عليها أي منافس.</div>
        </div>
        <div class="spec-box">
          <div class="spec-number">02</div>
          <div class="spec-title">هويتك البصرية</div>
          <div class="spec-desc">شعارك، ألوانك، وصورتك هي الحاضرة دون أي تشتيت للطالب.</div>
        </div>
        <div class="spec-box">
          <div class="spec-number">03</div>
          <div class="spec-title">صفر منافسة</div>
          <div class="spec-desc">المنصة مغلقة على كورساتك أنت فقط.. مفيش اقتراح لمدرسين غيرك.</div>
        </div>
      </div>
    </div>
  </div>

  <div class="bottom-callout">
    <div>
      <div class="callout-statement">ابني صرحك التعليمي اللي يستحق اسمك.</div>
      <div class="callout-sub">التجهيز بياخد أقل من دقيقتين وبدون أي كود برمجي.</div>
    </div>
    <div class="callout-action">انشئ أكاديميتك مجاناً</div>
  </div>
</div>

<div class="footer">
  <div class="footer-note">منصة رِواق للتعليم المستقل • تجربة 7 أيام مجاناً بالكامل</div>
  <div class="footer-url">riwaq-academy.org</div>
</div>
</body>
</html>`;

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';
fs.writeFileSync(path.join(outDir, 'editorial-poster-1-reality-check.html'), poster1RealityCheck);
fs.writeFileSync(path.join(outDir, 'editorial-poster-2-own-your-brand.html'), poster2OwnYourBrand);

console.log('Editorial modern posters generated successfully!');
