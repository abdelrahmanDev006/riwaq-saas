"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

const steps = [
  {
    title: "افتح أكاديميتك",
    description: "اختار اسم أكاديميتك وحط شعارك وألوانك. هيبقى عندك لينك خاص تبعته لطلابك.",
    video: 1,
  },
  {
    title: "جهّز الكورس",
    description: "اكتب اسم الكورس وحدد سعره، ورتّب محتواه عشان الطالب يعرف يبدأ منين.",
    video: 2,
  },
  {
    title: "ضيف دروسك",
    description: "ارفع فيديوهاتك وملازمك، وضيف اختبارات لو حابب تتابع مستوى طلابك.",
    video: 3,
  },
];

export function HowItWorks() {
  const [activeStep, setActiveStep] = useState(0);
  const step = steps[activeStep];
  const mediaPath = `/videos/how-it-works/step-${step.video}`;

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="scroll-mt-20 border-b border-border-ui bg-surface py-14 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-6">
        <header className="mb-7 sm:mb-9">
          <h2 id="how-it-works-title" className="text-3xl font-extrabold text-foreground sm:text-4xl">
            إزاي تبدأ على رِواق؟
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted">اختار خطوة وشوفها في الفيديو.</p>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(15rem,1fr)_minmax(0,2.25fr)] lg:items-start lg:gap-9">
          <ol aria-label="خطوات تجهيز أكاديميتك" className="grid grid-cols-3 divide-x divide-x-reverse divide-border-ui border-y border-border-ui lg:grid-cols-1 lg:divide-x-0 lg:divide-y">
            {steps.map(({ title, video }, index) => (
              <li key={video} className="min-w-0">
                <button
                  type="button"
                  aria-pressed={activeStep === index}
                  aria-controls="how-it-works-video"
                  onClick={() => setActiveStep(index)}
                  className="group flex min-h-20 w-full flex-col items-center justify-center gap-1 px-2 py-3 text-center text-sm leading-snug font-bold text-muted transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-600 motion-reduce:transition-none aria-pressed:bg-primary-50 aria-pressed:text-primary-700 dark:aria-pressed:bg-primary-950/50 dark:aria-pressed:text-primary-300 sm:text-base lg:min-h-18 lg:flex-row lg:justify-start lg:gap-4 lg:px-5 lg:text-start"
                >
                  <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border border-border-ui text-xs tabular-nums group-aria-pressed:border-primary-600 group-aria-pressed:bg-primary-600 group-aria-pressed:text-white">
                    {index + 1}
                  </span>
                  <span>{title}</span>
                </button>
              </li>
            ))}
          </ol>

          <figure id="how-it-works-video" className="min-w-0">
            <video
              key={step.video}
              src={`${mediaPath}.mp4`}
              poster={`${mediaPath}.webp`}
              aria-label={`فيديو: ${step.title}`}
              controls
              playsInline
              preload="metadata"
              className="block aspect-video w-full rounded-xl border border-border-ui bg-black object-contain"
            />
            <figcaption aria-live="polite" className="mt-3 text-base leading-relaxed text-muted">
              {step.description}
            </figcaption>
          </figure>
        </div>

        <Link
          href="/register"
          className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 motion-reduce:transition-none"
        >
          ابدأ تجربتك المجانية
          <ArrowLeft aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </section>
  );
}
