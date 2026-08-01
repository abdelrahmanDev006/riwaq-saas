export interface PlanLimit {
  maxCourses: number;
  maxStudents: number;
  allowInstructors: boolean;
  customDomainAllowed: boolean;
}

export const PLAN_LIMITS: Record<string, PlanLimit> = {
  FREE: {
    maxCourses: 1,
    maxStudents: 50,
    allowInstructors: false,
    customDomainAllowed: false,
  },
  BASIC: {
    maxCourses: 5,
    maxStudents: 500,
    allowInstructors: false,
    customDomainAllowed: false,
  },
  PRO: {
    maxCourses: 25,
    maxStudents: 3000,
    allowInstructors: true,
    customDomainAllowed: false,
  },
  ENTERPRISE: {
    maxCourses: 999999,
    maxStudents: 999999,
    allowInstructors: true,
    customDomainAllowed: true,
  },
};

export const getPlanLimits = (plan: string): PlanLimit => {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
};

export const PLAN_PRICES: Record<string, { monthly: number; yearly: number }> = {
  FREE:       { monthly: 0,    yearly: 0 },
  BASIC:      { monthly: 499,  yearly: 4990 },
  PRO:        { monthly: 999,  yearly: 9990 },
  ENTERPRISE: { monthly: 2499, yearly: 24990 },
};

export const TRIAL_DAYS = 7;
