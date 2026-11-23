type Lesson = { videoUrl?: string | null; description?: string | null; deletedAt?: string | null; price?: number | string | null; isAvailableIndividually?: boolean };
type CourseModule = { deletedAt?: string | null; price?: number | string | null; isIndependentlyPurchasable?: boolean; lessons?: Lesson[] };
export type OnboardingCourse = { id: string; title: string; price?: number | string; isPublished?: boolean; isArchived?: boolean; modules?: CourseModule[] };
type Academy = { name: string; subdomain: string; vodafoneCashNumber?: string | null; instaPayId?: string | null };
type Owner = { id: string; phone?: string | null };
export type OnboardingData = { tenant: Academy; user: Owner; publishedCourses: number; course: OnboardingCourse | null };
type ResponseData = { tenant?: Academy; user?: Owner; stats?: { sellingCourses?: number; totalCourses?: number }; courses?: OnboardingCourse[]; course?: OnboardingCourse; meta?: { totalPages?: number } };
export type OnboardingGet = (path: string) => Promise<{ data: ResponseData }>;
export type OnboardingStep = { id: string; title: string; description: string; action: string; href: string; complete: boolean; optional?: boolean };

// Read existing authenticated endpoints only. No account or course mutations.
export async function loadTeacherOnboarding(get: OnboardingGet): Promise<OnboardingData> {
  const [settings, stats] = await Promise.all([get("/tenant/settings"), get("/tenant/stats")]);
  const { tenant, user } = settings.data;
  let publishedCourses = stats.data.stats?.sellingCourses;
  const countKnown = typeof publishedCourses === "number" && Number.isFinite(publishedCourses) && publishedCourses >= 0;
  const total = stats.data.stats?.totalCourses;
  if (!tenant?.subdomain || !user?.id || (!countKnown && !(publishedCourses === undefined && typeof total === "number" && Number.isFinite(total) && total >= 0))) {
    throw new Error("تعذر التحقق من بيانات تجهيز الأكاديمية.");
  }
  if (countKnown && publishedCourses! > 0) return { tenant, user, publishedCourses: publishedCourses!, course: null };
  publishedCourses = 0;

  // The most recent course might be archived. Follow pagination instead of
  // sending an owner with an existing draft to create a duplicate course.
  let page = 1;
  let totalPages: number;
  let selected: OnboardingCourse | undefined;
  do {
    const response = await get(`/courses?page=${page}&limit=25`);
    if (!Array.isArray(response.data.courses)) throw new Error("تعذر تحميل بيانات الدورات.");
    selected ??= response.data.courses.find(course => !course.isArchived);
    // Older development APIs lack the publication aggregate. In that case
    // inspect every page; never infer readiness from just the latest drafts.
    if (!countKnown) publishedCourses += response.data.courses.filter(course => course.isPublished && !course.isArchived).length;
    totalPages = response.data.meta?.totalPages ?? 1;
    page += 1;
  } while ((!selected || !countKnown) && page <= totalPages);

  if (publishedCourses > 0) return { tenant, user, publishedCourses, course: null };

  const course = selected ? (await get(`/courses/${encodeURIComponent(selected.id)}`)).data.course : null;
  if (selected && !course) throw new Error("تعذر تحميل محتوى الدورة.");
  return { tenant, user, publishedCourses, course: course ?? null };
}

export function onboardingSteps(data: OnboardingData): OnboardingStep[] {
  const course = data.course?.isArchived ? null : data.course;
  const modules = (course?.modules ?? []).filter(module => !module.deletedAt);
  const lessons = modules.flatMap(module => module.lessons ?? []).filter(lesson => !lesson.deletedAt);
  const paid = Number(course?.price ?? 0) > 0 || modules.some(module => module.isIndependentlyPurchasable && Number(module.price ?? 0) > 0) || lessons.some(lesson => lesson.isAvailableIndividually && Number(lesson.price ?? 0) > 0);
  const builder = course ? `/dashboard/courses/${encodeURIComponent(course.id)}` : "/dashboard/courses";
  const hasPayment = Boolean(data.tenant.vodafoneCashNumber?.trim() || data.tenant.instaPayId?.trim());
  return [
    { id: "profile", title: "عرّف الطلاب بأكاديميتك", description: "راجع اسم الأكاديمية ورقم تواصلك، ثم احفظ التغييرات.", action: "إعداد بيانات الأكاديمية", href: "/dashboard/settings", complete: Boolean(data.tenant.name?.trim() && data.user.phone?.trim()) },
    { id: "payment", title: "جهّز طريقة استلام المدفوعات", description: paid ? "أضف محفظة إلكترونية أو حساب إنستا باي لاستلام ثمن المحتوى المدفوع." : "أضف محفظة أو إنستا باي عند البيع. يمكنك البدء بدورة مجانية بدونها.", action: "إعداد التحصيل", href: "/dashboard/settings", complete: hasPayment, optional: !paid },
    { id: "course", title: "أنشئ أول دورة", description: "اختر اسمًا واضحًا، واكتب وصفًا مختصرًا، وحدّد السعر أو اجعلها مجانية.", action: "إنشاء دورة", href: "/dashboard/courses", complete: Boolean(course) },
    { id: "lesson", title: "أضف محتوى أول درس", description: course ? `افتح «${course.title}»، وأنشئ وحدة ودرسًا، ثم أضف الفيديو أو المحتوى النصي.` : "بعد إنشاء الدورة، أضف وحدة ودرسًا بمحتوى يستطيع الطالب التعلم منه.", action: course ? "إكمال محتوى الدورة" : "إنشاء دورة أولًا", href: builder, complete: lessons.some(lesson => Boolean(lesson.videoUrl?.trim() || lesson.description?.trim())) },
    { id: "publish", title: "انشر الدورة وعاين أكاديميتك", description: "راجع المحتوى ثم اضغط «نشر الدورة للطلاب» من قائمة الدورات. بعدها شارك رابط أكاديميتك.", action: "مراجعة ونشر الدورة", href: "/dashboard/courses", complete: data.publishedCourses > 0 },
  ];
}
