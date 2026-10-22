import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import CourseCurriculum from "./CourseCurriculum";

const sampleModules = [
  {
    id: "mod-1",
    title: "الوحدة الأولى: مدخل إلى الإحصاء",
    order: 1,
    isIndependentlyPurchasable: true,
    price: 75,
    lessons: [
      {
        id: "lesson-1",
        title: "الدرس الأول: مفهوم الارتباط",
        order: 1,
        isFreePreview: true,
        quiz: {
          id: "quiz-1",
          title: "اختبار على مفهوم الارتباط",
        },
      },
      {
        id: "lesson-2",
        title: "الدرس الثاني: معامل ارتباط بيرسون",
        order: 2,
        isFreePreview: false,
        price: 50,
        isAvailableIndividually: true,
        quiz: null,
      },
    ],
  },
  {
    id: "mod-2",
    title: "الوحدة الثانية: الانحدار الخطي",
    order: 2,
    lessons: [
      {
        id: "lesson-3",
        title: "الدرس الثالث: معادلة خط الانحدار",
        order: 1,
        isFreePreview: false,
        quiz: {
          id: "quiz-2",
          title: "اختبار الانحدار",
        },
      },
    ],
  },
];

test("CourseCurriculum renders accordion view of modules", () => {
  const html = renderToStaticMarkup(
    <CourseCurriculum
      courseId="course-123"
      modules={sampleModules}
      coursePrice={150}
    />
  );

  // 1. Should show the modules header
  assert.match(html, /وحدات المنهج التعليمي/);
  assert.match(html, /2 وحدات/);
  assert.match(html, /3 دروس/);
  assert.match(html, /2 اختبارات/);

  // 2. Should show both module titles
  assert.match(html, /الوحدة الأولى: مدخل إلى الإحصاء/);
  assert.match(html, /الوحدة الثانية: الانحدار الخطي/);

  // 3. Should show folder / accordion toggle hints
  assert.match(html, /محتوى الوحدة/);

  // 4. Does not contain deprecated tokens
  assert.doesNotMatch(html, /glass-panel|glass-card|bg-mesh|animate-float/);
});

test("CourseCurriculum renders expanded unit with lessons and quiz actions", () => {
  const html = renderToStaticMarkup(
    <CourseCurriculum
      courseId="course-123"
      modules={sampleModules}
      coursePrice={0}
      initialModuleId="mod-1"
    />
  );

  // 1. Should show current module title and lessons from mod-1
  assert.match(html, /الوحدة الأولى: مدخل إلى الإحصاء/);
  assert.match(html, /الدرس الأول: مفهوم الارتباط/);
  assert.match(html, /الدرس الثاني: معامل ارتباط بيرسون/);

  // 2. Should NOT show lessons from unexpanded mod-2
  assert.doesNotMatch(html, /الدرس الثالث: معادلة خط الانحدار/);

  // 3. Should show "شاهد الدرس" button for accessible lessons
  assert.match(html, /شاهد الدرس/);

  // 4. Should show "الاختبارات" button for lesson-1 (has quiz)
  assert.match(html, /الاختبارات/);

  // 5. Should have link to watch lesson-1
  assert.match(html, /href="\/courses\/course-123\/lessons\/lesson-1"/);
});

test("CourseCurriculum renders empty state when no modules exist", () => {
  const html = renderToStaticMarkup(
    <CourseCurriculum
      courseId="course-empty"
      modules={[]}
      coursePrice={0}
    />
  );

  assert.match(html, /جاري إعداد المنهج/);
  assert.match(html, /المعلم يقوم بإعداد الدروس حالياً/);
});

test("CourseCurriculum offers the complete module and never offers a single lesson", () => {
  const html = renderToStaticMarkup(
    <CourseCurriculum courseId="course-123" modules={sampleModules} coursePrice={150} initialModuleId="mod-1" />
  );
  assert.match(html, /شراء الوحدة كاملة/);
  assert.match(html, /75 ج\.م/);
  assert.doesNotMatch(html, /شراء الحصة/);
});
