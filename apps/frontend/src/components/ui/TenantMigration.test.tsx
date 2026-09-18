import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("storefront files avoid glass decoration and floating motion", () => {
  const storefrontFiles = [
    "../TenantHeader.tsx",
    "../CourseCatalogue.tsx",
    "../CourseCard.tsx",
    "../../app/[tenant]/page.tsx",
  ];

  for (const file of storefrontFiles) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /glass-card|glass-panel|bg-grid|hover:-translate-y|animate-ping|animate-float/);
  }
});

test("tenant header exposes aria-expanded on mobile menu and course catalogue has named search input", () => {
  const headerSource = readFileSync(new URL("../TenantHeader.tsx", import.meta.url), "utf8");
  const catalogueSource = readFileSync(new URL("../CourseCatalogue.tsx", import.meta.url), "utf8");

  assert.match(headerSource, /aria-expanded=/);
  assert.match(catalogueSource, /name="q"|name="search"/);
});

test("course commerce surfaces avoid glass panels and decorative mesh backgrounds", () => {
  const commerceFiles = [
    "../../app/[tenant]/courses/[courseId]/page.tsx",
    "../EnrollmentCheckout.tsx",
    "../CourseReviews.tsx",
    "../../app/[tenant]/payment-result/page.tsx",
  ];

  for (const file of commerceFiles) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /glass-panel|glass-card|bg-mesh|animate-float/);
  }
});

test("learning and lesson surfaces avoid glass decoration and provide semantic layout", () => {
  const learningFiles = [
    "../../app/[tenant]/courses/[courseId]/lessons/[lessonId]/page.tsx",
    "../../app/[tenant]/courses/[courseId]/lessons/[lessonId]/StudentLessonInteractions.tsx",
    "../CourseCurriculum.tsx",
  ];

  for (const file of learningFiles) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /glass-panel|glass-card|bg-mesh|animate-float/);
  }

  const lessonPageSource = readFileSync(
    new URL("../../app/[tenant]/courses/[courseId]/lessons/[lessonId]/page.tsx", import.meta.url),
    "utf8"
  );
  assert.match(lessonPageSource, /<main/);
  assert.match(lessonPageSource, /aria-label="محتوى الدورة"|aria-label="منهج الدورة"/);
});

test("account, support, and tenant auth surfaces avoid legacy glass/mesh tokens", () => {
  const surfaces = [
    "../../app/[tenant]/account/page.tsx",
    "../../app/[tenant]/my-courses/page.tsx",
    "../../app/[tenant]/requests/page.tsx",
    "../../app/[tenant]/support/page.tsx",
    "../../app/[tenant]/support/[ticketId]/page.tsx",
    "../../app/[tenant]/login/page.tsx",
    "../../app/[tenant]/register/page.tsx",
    "../../app/[tenant]/forgot-password/page.tsx",
    "../../app/[tenant]/reset-password/page.tsx",
    "../ProfileCompletionBanner.tsx",
  ];

  for (const file of surfaces) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.doesNotMatch(source, /glass-panel|glass-card|bg-mesh|animate-float/);
  }
});
