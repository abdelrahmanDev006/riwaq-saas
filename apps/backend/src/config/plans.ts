import prices from "@riwaq/database/plan-prices.json";

export interface PlanLimit {
  maxCourses: number;
  maxStudents: number;
  allowInstructors: boolean;
  customDomainAllowed: boolean;
  allowCoupons: boolean;
  allowQuizzes: boolean;
  allowCourseProgressSummary: boolean;
  allowAdvancedAnalytics: boolean;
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
    allowCourseProgressSummary: false,
    allowAdvancedAnalytics: false,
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
    allowCourseProgressSummary: false,
    allowAdvancedAnalytics: false,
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
    allowCourseProgressSummary: true,
    allowAdvancedAnalytics: false,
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
    allowCourseProgressSummary: true,
    allowAdvancedAnalytics: true,
    allowYouTubeVideos: true,
    allowPerLessonSales: true,
  },
};

export const getPlanLimits = (plan: string): PlanLimit => {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
};

export const PLAN_PRICES: Record<string, { monthly: number; yearly: number }> = prices;

export const TRIAL_DAYS = 7;
