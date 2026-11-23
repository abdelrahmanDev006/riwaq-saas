const fs = require('fs');
const path = require('path');

const wordmarkSvgBlue = `<svg xmlns="http://www.w3.org/2000/svg" width="135" height="48" viewBox="0 0 500 390" role="img" aria-label="رِواق"><g fill="#2563EB" transform="translate(36.669921875 208.96309988839283) scale(0.107421875 -0.107421875)"><path d="M1163 1009Q1125 964 1101 936Q1077 908 1063 892Q1049 876 1042.5 869.5Q1036 863 1033 862Q1016 871 995.5 887.5Q975 904 956 919Q937 934 922 944Q907 954 901 952Q896 951 887 941.5Q878 932 867.5 919Q857 906 846 890Q835 874 826 861Q817 848 810.5 838.5Q804 829 803 828L650 937Q650 949 665.5 971Q681 993 700.5 1015.5Q720 1038 737 1055Q754 1072 757 1074Q761 1083 776.5 1073Q792 1063 812.5 1045.5Q833 1028 855 1008.5Q877 989 894 979L919 1004Q932 1018 946 1037Q960 1056 973.5 1073.5Q987 1091 999 1104.5Q1011 1118 1020 1121ZM1377 -14Q1379 -115 1346.5 -203Q1314 -291 1256 -364Q1198 -437 1119.5 -494Q1041 -551 951 -590.5Q861 -630 764 -650.5Q667 -671 573 -671Q459 -671 360 -640Q261 -609 188 -552Q115 -495 73 -415.5Q31 -336 31 -238Q31 -199 45.5 -141Q60 -83 86 -20Q112 43 147.5 103.5Q183 164 225 208Q240 197 230.5 170.5Q221 144 205.5 96.5Q190 49 176.5 -23Q163 -95 169 -198Q209 -325 314 -392.5Q419 -460 595 -460Q651 -460 723 -448.5Q795 -437 870 -415Q945 -393 1016.5 -360Q1088 -327 1144 -284Q1200 -241 1234.5 -188Q1269 -135 1269 -72Q1269 -33 1256 3.5Q1243 40 1212 78Q1185 49 1152.5 27.5Q1120 6 1087 -7.5Q1054 -21 1024 -25.5Q994 -30 972 -25Q960 -23 944.5 -17.5Q929 -12 912.5 -2Q896 8 879.5 21.5Q863 35 850 52Q824 86 808.5 133Q793 180 793 237Q810 348 833.5 428Q857 508 884 559.5Q911 611 940 635Q969 659 998 659Q1043 659 1083.5 635.5Q1124 612 1163.5 558.5Q1203 505 1242 418.5Q1281 332 1323 205Q1351 118 1363 64Q1375 10 1377 -14ZM1102 265Q1102 286 1090.5 306Q1079 326 1061.5 344.5Q1044 363 1024 379Q1004 395 988 406Q961 387 942 358.5Q923 330 919 307Q919 296 922.5 281.5Q926 267 935 253.5Q944 240 959.5 230.5Q975 221 998 220Q1015 218 1032 221Q1049 224 1067 229Q1102 241 1102 265Z" transform="translate(0 0)"/><path d="M244 1339Q238 1204 241 1084.5Q244 965 247 849.5Q250 734 248 616Q246 498 230 365Q223 310 214 256Q205 202 194 142Q183 119 172 95Q161 71 150.5 51.5Q140 32 130.5 19Q121 6 114 5Q113 6 113 16L113 27L113 49L113 94L113 178L113 344Q113 469 112 591Q111 713 108.5 838Q106 963 102 1095Q98 1227 92 1373Q105 1394 118 1422.5Q131 1451 144.5 1479.5Q158 1508 173.5 1533Q189 1558 207 1572Q224 1577 232 1554Q240 1531 242.5 1495Q245 1459 244.5 1416.5Q244 1374 244 1339Z" transform="translate(1382 0)"/><path d="M860 312Q860 226 840 128.5Q820 31 782 -65.5Q744 -162 690 -250.5Q636 -339 568 -407Q500 -475 420 -515.5Q340 -556 250 -556Q204 -556 109 -543.5Q14 -531 -146 -499Q-168 -496 -171 -481Q-174 -466 -160 -451Q-60 -442 13 -436Q86 -430 142 -422.5Q198 -415 241 -404.5Q284 -394 323 -377Q362 -360 401 -334Q440 -308 488 -269Q646 -142 754 116Q756 121 756 131L756 144Q756 165 750 184Q744 203 734 238Q716 189 702 157Q688 125 672 106.5Q656 88 637 80.5Q618 73 590 73Q530 73 492 96Q454 119 434 157Q414 195 410 243.5Q406 292 415 344.5Q424 397 443 448.5Q462 500 489 542.5Q516 585 548 615.5Q580 646 614 656Q656 656 699 622Q742 588 778 536.5Q814 485 837 424.5Q860 364 860 312ZM650 342Q638 373 620 381.5Q602 390 566 390L542 342Q542 326 576 313L608 305Q618 305 630 316Z" transform="translate(1694 0)"/><path d="M1002 -676Q1002 -763 957 -788L563 -1011Q564 -983 568 -964.5Q572 -946 581.5 -932Q591 -918 607 -906.5Q623 -895 649 -880Z" transform="translate(2935 -293)"/><path d="M922 239Q922 173 910.5 98.5Q899 24 877 -51.5Q855 -127 824 -199.5Q793 -272 754 -334.5Q715 -397 668 -445Q621 -493 569 -519Q548 -531 512.5 -538Q477 -545 417 -543.5Q357 -542 266 -530.5Q175 -519 43 -493Q34 -490 24 -480Q14 -470 3 -439L218 -428Q272 -427 334 -407.5Q396 -388 459 -353.5Q522 -319 582.5 -272.5Q643 -226 693 -170.5Q743 -115 780 -53Q817 9 833 74Q776 180 743 245Q710 310 693.5 347.5Q677 385 672.5 401Q668 417 668 426Q668 430 676.5 451.5Q685 473 696 497.5Q707 522 719 543Q731 564 737 568Q749 568 767.5 549.5Q786 531 806.5 501Q827 471 847.5 434Q868 397 884.5 360.5Q901 324 911.5 291.5Q922 259 922 239Z" transform="translate(2557 0)"/></g></svg>`;
const wordmarkSvgBlack = wordmarkSvgBlue.replace(/#2563EB/g, '#111827');

/* ========================================================
   POSTER 3A: Architectural Grid - Anti-Piracy Watermark Shield
======================================================== */
const poster3A_AntiPiracy = `<!DOCTYPE html>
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

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1.5px solid #CBD5E1;
  padding-bottom: 24px;
  position: relative;
  z-index: 2;
}
.tag-sys {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: #DC2626;
  letter-spacing: 1.5px;
  font-weight: 700;
}
.tag-title {
  font-size: 18px;
  font-weight: 900;
  color: #0F172A;
}

.content { position: relative; z-index: 2; margin-top: 10px; }
.headline {
  font-size: 58px;
  font-weight: 900;
  line-height: 1.25;
  color: #0F172A;
  margin-bottom: 14px;
  letter-spacing: -0.5px;
}
.headline span { color: #2563EB; }
.subtext {
  font-size: 22px;
  color: #475569;
  font-weight: 600;
  line-height: 1.55;
  margin-bottom: 30px;
}

/* Video Player Wireframe Mockup */
.player-mockup {
  background: #0B132B;
  border: 2px solid #1E293B;
  border-radius: 22px;
  padding: 24px;
  position: relative;
  margin-bottom: 24px;
  box-shadow: 0 20px 40px -15px rgba(15,23,42,0.15);
  overflow: hidden;
}
.player-screen {
  background: #030712;
  border: 1px solid #1E293B;
  border-radius: 14px;
  height: 240px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
}
.video-center-title {
  font-size: 22px;
  font-weight: 800;
  color: #475569;
}
/* Moving Dynamic Watermark Simulation */
.watermark-badge {
  position: absolute;
  top: 40px; left: 60px;
  background: rgba(255,255,255,0.12);
  border: 1px solid rgba(255,255,255,0.25);
  backdrop-filter: blur(6px);
  color: #FFFFFF;
  padding: 8px 16px;
  border-radius: 8px;
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  opacity: 0.85;
}
.watermark-badge-2 {
  position: absolute;
  bottom: 35px; right: 50px;
  background: rgba(220,38,38,0.2);
  border: 1px solid rgba(220,38,38,0.5);
  color: #FCA5A5;
  padding: 6px 14px;
  border-radius: 6px;
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  font-weight: 700;
}
.player-controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding: 0 6px;
}
.control-meta {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: #94A3B8;
}
.shield-pill {
  background: #065F46;
  color: #A7F3D0;
  font-size: 12px;
  font-weight: 800;
  padding: 4px 12px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Specs Row */
.specs-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 26px;
}
.spec-box {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 16px;
  padding: 18px 16px;
}
.spec-tag {
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #2563EB;
  margin-bottom: 6px;
}
.spec-title {
  font-size: 18px;
  font-weight: 900;
  color: #0F172A;
  margin-bottom: 4px;
}
.spec-desc {
  font-size: 14px;
  color: #64748B;
  line-height: 1.45;
}

/* Footer */
.footer {
  border-top: 1.5px solid #CBD5E1;
  padding-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
}
.footer-text {
  font-size: 17px;
  font-weight: 700;
  color: #475569;
}
.btn-cta {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 17px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 10px;
}
</style>
</head>
<body>
<div class="grid-bg"></div>
<div class="corner-tick c-tl">+</div>
<div class="corner-tick c-tr">+</div>
<div class="corner-tick c-bl">+</div>
<div class="corner-tick c-br">+</div>

<div class="header">
  <div>
    <div class="tag-sys">SECURITY PROTOCOL // ANTI-PIRACY v2.4</div>
    <div class="tag-title">منظومة حماية الملكية الفكرية والفيديوهات</div>
  </div>
  <div>${wordmarkSvgBlue}</div>
</div>

<div class="content">
  <div class="headline">
    فيديوهاتك مش هتتسرب<br>
    <span>على تيليجرام تاني.</span>
  </div>
  <div class="subtext">
    أكبر مخاوف المعلم هو سرقة شرحه وإعادة بيعه. في رِواق، مشغل الفيديو مزود بحماية ديناميكية مشفرة تتبع كل ثانية مشاهدة.
  </div>

  <div class="player-mockup">
    <div class="player-screen">
      <div class="video-center-title">محاضرة الكيمياء العضوية • مراجعة الباب الثاني</div>
      <div class="watermark-badge">STUDENT #84920 • 01029384756</div>
      <div class="watermark-badge-2">LIVE IP: 156.204.12.8 • DYNAMIC</div>
    </div>
    <div class="player-controls">
      <div class="control-meta">BUFFER: ENCRYPTED HLS // DRM PROTECTED</div>
      <div class="shield-pill">● العلامة المائية الذكية نشطة</div>
    </div>
  </div>

  <div class="specs-row">
    <div class="spec-box">
      <div class="spec-tag">[01 // WATERMARK]</div>
      <div class="spec-title">علامة مائية متحركة</div>
      <div class="spec-desc">كود الطالب ورقم هاتفه يتحركان عشوائياً على الشاشة لمنع تصوير الشاشة بالموبايل.</div>
    </div>
    <div class="spec-box">
      <div class="spec-tag">[02 // NO-DOWNLOAD]</div>
      <div class="spec-title">منع التحميل المباشر</div>
      <div class="spec-desc">تشفير كامل لمسارات الفيديو يعطل برامج التحميل التلقائي وإضافات المتصفح.</div>
    </div>
    <div class="spec-box">
      <div class="spec-tag">[03 // DEVICE-LOCK]</div>
      <div class="spec-title">منع مشاركة الحساب</div>
      <div class="spec-desc">تسجيل الخروج التلقائي في حال فتح حساب الطالب من جهازين في نفس التوقيت.</div>
    </div>
  </div>
</div>

<div class="footer">
  <div class="footer-text">احمِ مجهودك العلمي بأعلى معايير الأمان • <b>riwaq-academy.org</b></div>
  <div class="btn-cta">أمن كورساتك الآن</div>
</div>
</body>
</html>`;

/* ========================================================
   POSTER 3B: Architectural Grid - Progression Gate & Quizzes
======================================================== */
const poster3B_ExamSystem = `<!DOCTYPE html>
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

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1.5px solid #CBD5E1;
  padding-bottom: 24px;
  position: relative;
  z-index: 2;
}
.tag-sys {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  color: #2563EB;
  letter-spacing: 1.5px;
  font-weight: 700;
}
.tag-title {
  font-size: 18px;
  font-weight: 900;
  color: #0F172A;
}

.content { position: relative; z-index: 2; margin-top: 10px; }
.headline {
  font-size: 58px;
  font-weight: 900;
  line-height: 1.25;
  color: #0F172A;
  margin-bottom: 14px;
  letter-spacing: -0.5px;
}
.headline span { color: #2563EB; }
.subtext {
  font-size: 22px;
  color: #475569;
  font-weight: 600;
  line-height: 1.55;
  margin-bottom: 30px;
}

/* Sequential Progression Node Flow */
.flow-diagram {
  background: #FFFFFF;
  border: 1.5px solid #E2E8F0;
  border-radius: 22px;
  padding: 28px 30px;
  margin-bottom: 26px;
  box-shadow: 0 10px 25px -5px rgba(0,0,0,0.04);
}
.flow-title {
  font-family: 'Space Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #64748B;
  margin-bottom: 20px;
}
.flow-track {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
}
.flow-node {
  background: #F8FAFC;
  border: 1.5px solid #CBD5E1;
  border-radius: 14px;
  padding: 16px 20px;
  width: 28%;
  text-align: center;
}
.flow-node.active {
  background: #EFF6FF;
  border-color: #2563EB;
}
.flow-node.locked {
  background: #F1F5F9;
  border-color: #E2E8F0;
  opacity: 0.6;
}
.node-step {
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #2563EB;
  margin-bottom: 4px;
}
.node-title {
  font-size: 16px;
  font-weight: 900;
  color: #0F172A;
}
.flow-arrow {
  font-family: 'Space Mono', monospace;
  font-size: 20px;
  color: #94A3B8;
}

/* Specs Row */
.specs-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 26px;
}
.spec-box {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 16px;
  padding: 18px 16px;
}
.spec-tag {
  font-family: 'Space Mono', monospace;
  font-size: 12px;
  font-weight: 700;
  color: #2563EB;
  margin-bottom: 6px;
}
.spec-title {
  font-size: 18px;
  font-weight: 900;
  color: #0F172A;
  margin-bottom: 4px;
}
.spec-desc {
  font-size: 14px;
  color: #64748B;
  line-height: 1.45;
}

/* Footer */
.footer {
  border-top: 1.5px solid #CBD5E1;
  padding-top: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  z-index: 2;
}
.footer-text {
  font-size: 17px;
  font-weight: 700;
  color: #475569;
}
.btn-cta {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 17px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 10px;
}
</style>
</head>
<body>
<div class="grid-bg"></div>
<div class="corner-tick c-tl">+</div>
<div class="corner-tick c-tr">+</div>
<div class="corner-tick c-bl">+</div>
<div class="corner-tick c-br">+</div>

<div class="header">
  <div>
    <div class="tag-sys">ACADEMIC GATE // PROGRESSION CONTROL</div>
    <div class="tag-title">نظام الاختبارات المشروطة واشتراط النجاح</div>
  </div>
  <div>${wordmarkSvgBlue}</div>
</div>

<div class="content">
  <div class="headline">
    اضمن التزام طلابك<br>
    <span>بنظام فتح الحصص المشروط.</span>
  </div>
  <div class="subtext">
    مش مجرد فيديوهات الطالب بيفتحها ويسيبها تجري.. رِواق بتديك تحكم كامل باشتراط اجتياز كويز الدرس قبل فتح الحصة اللي بعدها.
  </div>

  <div class="flow-diagram">
    <div class="flow-title">EXECUTION PIPELINE // SEQUENTIAL UNLOCK</div>
    <div class="flow-track">
      <div class="flow-node">
        <div class="node-step">01 // WATCH</div>
        <div class="node-title">مشاهدة الدرس الأول</div>
      </div>
      <div class="flow-arrow">←</div>
      <div class="flow-node active">
        <div class="node-step">02 // EXAM GATE</div>
        <div class="node-title">اجتياز الكويز (80%+)</div>
      </div>
      <div class="flow-arrow">←</div>
      <div class="flow-node locked">
        <div class="node-step">03 // UNLOCK</div>
        <div class="node-title">فتح الحصة التالية 🔒</div>
      </div>
    </div>
  </div>

  <div class="specs-row">
    <div class="spec-box">
      <div class="spec-tag">[01 // AUTO-GRADE]</div>
      <div class="spec-title">تصحيح إلكتروني فوري</div>
      <div class="spec-desc">إظهار الدرجة وتفسير الإجابات للطالب مباشرة بنقرة زر وتوفير وقت مساعديك.</div>
    </div>
    <div class="spec-box">
      <div class="spec-tag">[02 // GATEWAY]</div>
      <div class="spec-title">اشتراط النجاح</div>
      <div class="spec-desc">إجبار الطالب على فهم الحصة وحل أسئلتها قبل الانتقال للدرس التالي لضمان النتيجة.</div>
    </div>
    <div class="spec-box">
      <div class="spec-tag">[03 // ANALYTICS]</div>
      <div class="spec-title">تقرير مستوى الطالب</div>
      <div class="spec-desc">سجل تفصيلي يوضح درجات كل طالب ونقاط ضعفه لمشاركتها مع ولي الأمر.</div>
    </div>
  </div>
</div>

<div class="footer">
  <div class="footer-text">ارفع التزام طلابك ومعدل تفوقهم • <b>riwaq-academy.org</b></div>
  <div class="btn-cta">جرّب نظام الاختبارات</div>
</div>
</body>
</html>`;

/* ========================================================
   POSTER 4A: Editorial Manifesto - The 15,000 EGP Arithmetic
======================================================== */
const poster4A_FinancialArithmetic = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #F4F4F0;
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

.manifesto-block { margin-top: 30px; }
.manifesto-quote {
  font-size: 68px;
  font-weight: 900;
  line-height: 1.2;
  color: #18181B;
  letter-spacing: -1px;
  margin-bottom: 24px;
}
.manifesto-quote span { color: #2563EB; }

.manifesto-body {
  font-size: 25px;
  color: #3F3F46;
  font-weight: 600;
  line-height: 1.6;
  max-width: 900px;
  border-right: 4px solid #18181B;
  padding-right: 24px;
  margin-bottom: 34px;
}

.data-callout {
  background: #18181B;
  color: #F4F4F0;
  border-radius: 20px;
  padding: 30px 36px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.data-col h4 {
  font-size: 26px;
  font-weight: 900;
  color: #FBBF24;
  margin-bottom: 6px;
}
.data-col p {
  font-size: 17px;
  color: #A1A1AA;
}
.data-action {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 12px;
  white-space: nowrap;
}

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
}
</style>
</head>
<body>

<div class="top-bar">
  <div class="masthead-tag">RIWAQ ESSAYS // SPECIAL REPORT: FINANCIAL ARITHMETIC</div>
  <div>${wordmarkSvgBlack}</div>
</div>

<div class="manifesto-block">
  <div class="manifesto-quote">
    حسبة بسيطة:<br>
    <span>15 ألف جنيه زيادة في جيبك</span><br>
    كل شهر.
  </div>
  <div class="manifesto-body">
    لو مبيعات كورساتك 50 ألف جنيه في الشهر، المنصات بتاخد منك 15 ألف عمولة.. يعني في السنة بتخسر <b>180 ألف جنيه</b> من تعبك عشان مجرد سيرفر!<br><br>
    في رِواق، اشتراكك السنوي كله على بعضه أقل من تمن كورسين عندك. وباقي أرباحك كاملة بتنزل في محفظتك في نفس اللحظة دون اقتطاع جنيه واحد.
  </div>
</div>

<div class="data-callout">
  <div class="data-col">
    <h4>الفرق مش مجرد رقم على ورق..</h4>
    <p>الـ 180 ألف جنيه دي تفتحلك سنتر جديد، تطور معدات تصويرك، أو تدفع بيها تسويق يكبر اسمك إنت.</p>
  </div>
  <div class="data-action">ابدأ 7 أيام مجاناً</div>
</div>

<div class="bottom-rule">
  <div class="bottom-issue">منصة رِواق للبنية التحتية التعليمية المستقلة</div>
  <div class="bottom-url">riwaq-academy.org</div>
</div>
</body>
</html>`;

/* ========================================================
   POSTER 4B: Editorial Manifesto - Student Data Privacy
======================================================== */
const poster4B_DataPrivacy = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #F4F4F0;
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

.manifesto-block { margin-top: 30px; }
.manifesto-quote {
  font-size: 66px;
  font-weight: 900;
  line-height: 1.2;
  color: #18181B;
  letter-spacing: -1px;
  margin-bottom: 24px;
}
.manifesto-quote span { color: #2563EB; }

.manifesto-body {
  font-size: 24px;
  color: #3F3F46;
  font-weight: 600;
  line-height: 1.6;
  max-width: 900px;
  border-right: 4px solid #18181B;
  padding-right: 24px;
  margin-bottom: 34px;
}

.data-callout {
  background: #18181B;
  color: #F4F4F0;
  border-radius: 20px;
  padding: 30px 36px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.data-col h4 {
  font-size: 24px;
  font-weight: 900;
  color: #FBBF24;
  margin-bottom: 6px;
}
.data-col p {
  font-size: 16px;
  color: #A1A1AA;
}
.data-action {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 12px;
  white-space: nowrap;
}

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
}
</style>
</head>
<body>

<div class="top-bar">
  <div class="masthead-tag">RIWAQ ESSAYS // ISSUE 02: THE DATA PRIVACY PACT</div>
  <div>${wordmarkSvgBlack}</div>
</div>

<div class="manifesto-block">
  <div class="manifesto-quote">
    بيانات طلابك أمانة عندك..<br>
    <span>متخليش المنصات تتاجر بيها.</span>
  </div>
  <div class="manifesto-body">
    لما تسجل طلابك في منصة عامة، المنصة بتمتلك أرقامهم وإيميلاتهم، وبتبعتلهم إشعارات بكورسات مدرسين تانيين في نفس مادتك، وممكن بعد شهر تلاقيهم بيشتروا من غيرك.<br><br>
    <b>في رِواق، قاعدة بيانات طلابك مشفرة ومغلقة عليك أنت فقط.</b><br>
    لا نبيع بيانات، ولا نظهر إعلانات، ولا نروّج لمنافسين.. أكاديميتك قلعتك المستقلة.
  </div>
</div>

<div class="data-callout">
  <div class="data-col">
    <h4>أكاديميتك ملكك، طلابك طلابك، ولا شريك لك في اسمك.</h4>
    <p>رابط مستقل بهويتك • قاعدة بيانات مشفرة • استقلالية كاملة عن أي وسيط</p>
  </div>
  <div class="data-action">امتلك منصتك الآن</div>
</div>

<div class="bottom-rule">
  <div class="bottom-issue">منصة رِواق للبنية التحتية التعليمية المستقلة</div>
  <div class="bottom-url">riwaq-academy.org</div>
</div>
</body>
</html>`;

/* ========================================================
   POSTER 4C: Editorial Manifesto - WhatsApp vs Real Academy
======================================================== */
const poster4C_InstitutionalLeap = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<style>
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1080px; height: 1350px;
  background: #F4F4F0;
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

.manifesto-block { margin-top: 30px; }
.manifesto-quote {
  font-size: 64px;
  font-weight: 900;
  line-height: 1.25;
  color: #18181B;
  letter-spacing: -1px;
  margin-bottom: 24px;
}
.manifesto-quote span { color: #2563EB; }

.manifesto-body {
  font-size: 24px;
  color: #3F3F46;
  font-weight: 600;
  line-height: 1.6;
  max-width: 900px;
  border-right: 4px solid #18181B;
  padding-right: 24px;
  margin-bottom: 34px;
}

.data-callout {
  background: #18181B;
  color: #F4F4F0;
  border-radius: 20px;
  padding: 30px 36px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.data-col h4 {
  font-size: 24px;
  font-weight: 900;
  color: #FBBF24;
  margin-bottom: 6px;
}
.data-col p {
  font-size: 16px;
  color: #A1A1AA;
}
.data-action {
  background: #2563EB;
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 800;
  padding: 12px 28px;
  border-radius: 12px;
  white-space: nowrap;
}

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
}
</style>
</head>
<body>

<div class="top-bar">
  <div class="masthead-tag">RIWAQ ESSAYS // ISSUE 03: THE ACADEMY SCALE</div>
  <div>${wordmarkSvgBlack}</div>
</div>

<div class="manifesto-block">
  <div class="manifesto-quote">
    متفضلش محبوس في<br>
    <span>جروبات الواتساب ولينكات اليوتيوب.</span>
  </div>
  <div class="manifesto-body">
    إرسال لينكات الفيديوهات يدوياً وتجميع الفلوس في كشكول ومراجعة الواجبات على شات واتساب دي طريقة مجهدة بتوقفك عن التوسع.<br><br>
    <b>انقل شغلك لمستوى الصرح التعليمي الحقيقي:</b><br>
    موقع متكامل يحمل اسمك، فيديوهات مشفرة، بنك أسئلة، تصحيح تلقائي، وفريق مساعدين بصلاحيات محددة دون كشف أسرارك.
  </div>
</div>

<div class="data-callout">
  <div class="data-col">
    <h4>التعليم رسالة تستحق إدارة ذكية..</h4>
    <p>التجهيز لا يستغرق أكثر من دقيقتين وبدون أي كود برمجي على الإطلاق.</p>
  </div>
  <div class="data-action">ابدأ 7 أيام مجاناً</div>
</div>

<div class="bottom-rule">
  <div class="bottom-issue">منصة رِواق للبنية التحتية التعليمية المستقلة</div>
  <div class="bottom-url">riwaq-academy.org</div>
</div>
</body>
</html>`;

const outDir = '/home/abdelarhman/Desktop/RIWAQ/marketing';
fs.writeFileSync(path.join(outDir, 'poster-3a-anti-piracy.html'), poster3A_AntiPiracy);
fs.writeFileSync(path.join(outDir, 'poster-3b-exam-system.html'), poster3B_ExamSystem);
fs.writeFileSync(path.join(outDir, 'poster-4a-financial-arithmetic.html'), poster4A_FinancialArithmetic);
fs.writeFileSync(path.join(outDir, 'poster-4b-data-privacy.html'), poster4B_DataPrivacy);
fs.writeFileSync(path.join(outDir, 'poster-4c-institutional-leap.html'), poster4C_InstitutionalLeap);

console.log('5 new distinct campaign posters generated successfully!');
