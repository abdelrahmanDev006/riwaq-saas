import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "./Button";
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
