import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import CourseCurriculum from "./CourseCurriculum";

const sampleModules = [
  {
    id: "mod-1",
    title: "الوحدة الأولى: مدخل إلى الإحصاء",
    order: 1,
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

test("CourseCurriculum renders folder-like view of modules initially", () => {
  const html = renderToStaticMarkup(
    <CourseCurriculum
      courseId="course-123"
      courseTitle="مقدمة في الإحصاء"
      modules={sampleModules}
      coursePrice={150}
    />
  );

  // In initial folder view:
  // 1. Should show the modules header
  assert.match(html, /وحدات المنهج التعليمي/);
  assert.match(html, /2 وحدات متكاملة/);
  assert.match(html, /3 دروس/);
  assert.match(html, /2 اختبارات/);

  // 2. Should show both module titles
  assert.match(html, /الوحدة الأولى: مدخل إلى الإحصاء/);
  assert.match(html, /الوحدة الثانية: الانحدار الخطي/);

  // 3. Should show folder open hints
  assert.match(html, /فتح محتوى الوحدة/);

  // 4. In initial folder view, lesson titles should NOT be visible yet
  assert.doesNotMatch(html, /الدرس الأول: مفهوم الارتباط/);
  assert.doesNotMatch(html, /الدرس الثاني: معامل ارتباط بيرسون/);

  // 5. Does not contain deprecated tokens
  assert.doesNotMatch(html, /glass-panel|glass-card|bg-mesh|animate-float/);
});

test("CourseCurriculum renders drilled-down unit view with lessons and quiz button", () => {
  const html = renderToStaticMarkup(
    <CourseCurriculum
      courseId="course-123"
      courseTitle="مقدمة في الإحصاء"
      modules={sampleModules}
      coursePrice={0}
      initialModuleId="mod-1"
    />
  );

  // 1. Should show back button to return to all units
  assert.match(html, /العودة إلى جميع الوحدات/);

  // 2. Should show current module title and lessons from mod-1
  assert.match(html, /الوحدة الأولى: مدخل إلى الإحصاء/);
  assert.match(html, /الدرس الأول: مفهوم الارتباط/);
  assert.match(html, /الدرس الثاني: معامل ارتباط بيرسون/);

  // 3. Should NOT show lessons from mod-2
  assert.doesNotMatch(html, /الدرس الثالث: معادلة خط الانحدار/);

  // 4. Should show "شاهد الدرس" button for accessible lessons
  assert.match(html, /شاهد الدرس/);

  // 5. Should show "الاختبارات" button for lesson-1 (has quiz)
  assert.match(html, /الاختبارات/);
  assert.match(html, /href="\/courses\/course-123\/lessons\/lesson-1\?tab=quiz#lesson-quiz-section"/);

  // 6. Should have link to watch lesson-1
  assert.match(html, /href="\/courses\/course-123\/lessons\/lesson-1"/);
});

test("CourseCurriculum renders empty state when no modules exist", () => {
  const html = renderToStaticMarkup(
    <CourseCurriculum
      courseId="course-empty"
      courseTitle="دورة فارغة"
      modules={[]}
      coursePrice={0}
    />
  );

  assert.match(html, /جاري إعداد المنهج/);
  assert.match(html, /المعلم يقوم بإعداد الدروس حالياً/);
});
