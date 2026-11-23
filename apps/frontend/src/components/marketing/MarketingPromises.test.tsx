import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getPlatformJsonLd } from "../../lib/platformJsonLd";
import { MarketingFaq } from "./MarketingFaq";
import { MarketingFooter } from "./MarketingFooter";
import { MarketingHero } from "./MarketingHero";

test("the homepage describes manual transfers and video access without unsupported promises", () => {
  const hero = renderToStaticMarkup(<MarketingHero />);
  const faq = renderToStaticMarkup(<MarketingFaq />);
  const footer = renderToStaticMarkup(<MarketingFooter />);
  const metadata = JSON.stringify(getPlatformJsonLd("https://riwaq-academy.org"));

  assert.match(hero, /نموذج توضيحي للوحة التحكم/);
  assert.match(hero, /الطالب بيرفع الإيصال والمدرّس بيراجعه/);
  assert.match(faq, /بعد اعتماد الإدارة/);
  assert.match(faq, /العلامة المائية/);
  assert.doesNotMatch(
    [hero, faq, footer, metadata].join("\n"),
    /DRM|\bOBS\b|60 ثانية|24\/7|99\.9%|استلام فوري|تشفير البث|احتساب الأيام المتبقية|حظر تصوير/
  );
});

test("the public footer omits the legacy root-domain administration link", () => {
  assert.doesNotMatch(renderToStaticMarkup(<MarketingFooter />), /href="\/admin(?:[/"?#])/);
});
