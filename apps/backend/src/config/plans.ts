export interface PlanLimit {
  maxCourses: number;
  maxStudents: number;
  allowInstructors: boolean;
  customDomainAllowed: boolean;
  allowCoupons: boolean;
  allowQuizzes: boolean;
  allowAdvancedAnalytics: boolean;
  allowRefunds: boolean;
  allowYouTubeVideos: boolean;
  allowPerLessonSales: boolean;
}

export const planHierarchy: Record<string, number> = {
  FREE: 0,
  BASIC: 1,
  PRO: 2,
  ULTRA: 3,
};

export const PLAN_LIMITS: Record<string, PlanLimit> = {
  FREE: {
    maxCourses: 1,
    maxStudents: 50,
    allowInstructors: false,
    customDomainAllowed: false,
    allowCoupons: false,
    allowQuizzes: false,
    allowAdvancedAnalytics: false,
    allowRefunds: false,
    allowYouTubeVideos: false,
    allowPerLessonSales: false,
  },
  BASIC: {
    maxCourses: 3,
    maxStudents: 150,
    allowInstructors: true,
    customDomainAllowed: false,
    allowCoupons: true,
    allowQuizzes: false,
    allowAdvancedAnalytics: false,
    allowRefunds: true,
    allowYouTubeVideos: false,
    allowPerLessonSales: false,
  },
  PRO: {
    maxCourses: 10,
    maxStudents: 500,
    allowInstructors: true,
    customDomainAllowed: false,
    allowCoupons: true,
    allowQuizzes: true,
    allowAdvancedAnalytics: false,
    allowRefunds: true,
    allowYouTubeVideos: false,
    allowPerLessonSales: false,
  },
  ULTRA: {
    maxCourses: 20,
    maxStudents: 1000,
    allowInstructors: true,
    customDomainAllowed: false,
    allowCoupons: true,
    allowQuizzes: true,
    allowAdvancedAnalytics: true,
    allowRefunds: true,
    allowYouTubeVideos: true,
    allowPerLessonSales: true,
  },
};

export const getPlanLimits = (plan: string): PlanLimit => {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
};

export const PLAN_PRICES: Record<string, { monthly: number; yearly: number }> = {
  FREE:       { monthly: 0,    yearly: 0 },
  BASIC:      { monthly: 499,  yearly: 4990 },
  PRO:        { monthly: 999,  yearly: 9990 },
  ULTRA:      { monthly: 1500, yearly: 15000 },
};

export const TRIAL_DAYS = 7;
