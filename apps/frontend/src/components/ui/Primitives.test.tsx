import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { Input } from "./Input";
import { PageHeader } from "./PageHeader";
import { ProgressBar } from "./ProgressBar";
import { Select } from "./Select";
import { Spinner } from "./Spinner";
import StarRating from "./StarRating";
import { Textarea } from "./Textarea";
import PaginationBar from "../PaginationBar";

test("retains the accent progress API with an approved visible primary fill", () => {
  const html = renderToStaticMarkup(<ProgressBar value={40} color="accent" />);
  assert.match(html, /bg-primary-600/);
  assert.doesNotMatch(html, /(?:bg|text|border)-accent-/);
  assert.match(html, /width:40%/);
});

test("retains the accent badge API with primary colors in both themes", () => {
  const html = renderToStaticMarkup(<Badge variant="accent">مميز</Badge>);
  for (const color of ["bg-primary-50", "text-primary-700", "border-primary-200", "dark:text-primary-300", "dark:bg-primary-500/10", "dark:border-primary-500/20"]) {
    assert.ok(html.includes(color), `missing ${color}`);
  }
  assert.doesNotMatch(html, /(?:bg|text|border)-accent-/);
});

for (const [name, control] of [
  ["input", <Input label="البريد" error="مطلوب" />],
  ["textarea", <Textarea label="الوصف" error="مطلوب" />],
  ["select", <Select label="الحالة" error="مطلوب" options={[]} />],
] as const) {
  test(`${name} uses 16px form text while keeping labels compact`, () => {
    const html = renderToStaticMarkup(control);
    assert.match(html, new RegExp(`<${name}[^>]*class="[^"]*\\btext-base\\b`));
    assert.match(html, /<label[^>]*class="[^"]*text-xs/);
  });

  test(`${name} renders AA-safe dark error text`, () => {
    const html = renderToStaticMarkup(control);
    assert.match(html, /role="alert"[^>]*class="[^"]*text-danger-600[^\"]*dark:text-danger-300/);
  });
}

test("pagination wraps long page windows without shrinking any 44px control", () => {
  const html = renderToStaticMarkup(<PaginationBar meta={{ page: 10, limit: 10, total: 200 }} onPageChange={() => {}} />);
  assert.match(html, /<nav[^>]*class="[^"]*flex-wrap/);
  const buttons = html.match(/<button\b[^>]*>/g) ?? [];
  assert.equal(buttons.length, 9);
  for (const button of buttons) {
    assert.match(button, /\bshrink-0\b/);
    assert.match(button, /\bmin-w-11\b/);
    assert.match(button, /\bmin-h-11\b/);
  }
  for (const page of [1, 8, 9, 10, 11, 12, 20]) assert.ok(html.includes(`aria-label="الصفحة ${page}"`));
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
});

test("pagination keeps empty and single-page lists hidden and boundary buttons disabled", () => {
  for (const total of [0, 10]) {
    assert.equal(renderToStaticMarkup(<PaginationBar meta={{ page: 1, limit: 10, total }} onPageChange={() => {}} />), "");
  }
  for (const [page, disabledIndex] of [[1, 0], [20, 6]]) {
    const html = renderToStaticMarkup(<PaginationBar meta={{ page, limit: 10, total: 200 }} onPageChange={() => {}} />);
    const buttons = html.match(/<button\b[^>]*>/g) ?? [];
    assert.match(buttons[disabledIndex === 0 ? 0 : buttons.length - 1], /disabled=""/);
    assert.equal(buttons.filter(button => button.includes('disabled=""')).length, 1);
  }
});

test("keeps button feedback stable and color based", () => {
  const html = renderToStaticMarkup(<Button>حفظ</Button>);

  assert.match(html, /transition-colors/);
  assert.doesNotMatch(html, /active:scale|shadow-md/);
});

test("connects an input error to its invalid field", () => {
  const html = renderToStaticMarkup(<Input label="البريد" error="مطلوب" />);

  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby=/);
});

test("keeps the base card a neutral container", () => {
  const html = renderToStaticMarkup(<Card>محتوى</Card>);

  assert.doesNotMatch(html, /glass-card/);
  assert.match(html, /rounded-xl border border-border-ui bg-surface/);
});

test("gives icon buttons a 44px minimum target", () => {
  const html = renderToStaticMarkup(
    <Button size="icon" aria-label="إغلاق">
      ×
    </Button>
  );

  assert.match(html, /h-11 w-11/);
  assert.match(html, /aria-label="إغلاق"/);
});

test("connects textarea hints to their field", () => {
  const html = renderToStaticMarkup(<Textarea label="ملاحظات" hint="اختياري" />);

  assert.match(html, /aria-describedby="[^"]+-hint"/);
  assert.match(html, /id="[^"]+-hint"/);
});

test("connects select errors to their invalid field", () => {
  const html = renderToStaticMarkup(
    <Select
      label="الحالة"
      error="مطلوب"
      options={[{ value: "active", label: "نشط" }]}
    />
  );

  assert.match(html, /aria-invalid="true"/);
  assert.match(html, /aria-describedby="[^"]+-error"/);
});

test("exposes a clamped progress value", () => {
  const html = renderToStaticMarkup(<ProgressBar value={125} label="التقدم" />);

  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuemin="0"/);
  assert.match(html, /aria-valuemax="100"/);
  assert.match(html, /aria-valuenow="100"/);
});

test("keeps empty and loading states centered without card chrome", () => {
  const emptyHtml = renderToStaticMarkup(<EmptyState title="لا توجد نتائج" />);
  const spinnerHtml = renderToStaticMarkup(<Spinner />);

  assert.doesNotMatch(emptyHtml, /glass-card|rounded-2xl|shadow/);
  assert.match(spinnerHtml, /role="status"/);
  assert.match(spinnerHtml, /aria-label="جارٍ التحميل"/);
});

test("gives star ratings a readable Arabic label", () => {
  const html = renderToStaticMarkup(<StarRating value={4.5} />);

  assert.match(html, /aria-label="4.5 من 5 نجوم"/);
  assert.equal((html.match(/aria-hidden="true"/g) ?? []).length, 5);
});

test("caps page headings and separates the header with a rule", () => {
  const html = renderToStaticMarkup(<PageHeader title="لوحة التحكم" actions={<button>إضافة</button>} />);

  assert.match(html, /border-b border-border-ui/);
  assert.match(html, /text-3xl/);
  assert.doesNotMatch(html, /text-4xl/);
  assert.match(html, /md:ms-auto/);
});

test("marks the current page and uses 44px pagination targets", () => {
  const html = renderToStaticMarkup(
    <PaginationBar meta={{ page: 2, limit: 10, total: 30 }} onPageChange={() => {}} />
  );

  assert.match(html, /<nav/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /h-11 w-11/);
  assert.doesNotMatch(html, /shadow-md|transition-all/);
});
