export interface PlanLimit {
  maxCourses: number;
  maxStudents: number;
  allowInstructors: boolean;
  customDomainAllowed: boolean;
}

export const PLAN_LIMITS: Record<string, PlanLimit> = {
  FREE: {
    maxCourses: 1,
    maxStudents: 20,
    allowInstructors: false,
    customDomainAllowed: false,
  },
  BASIC: {
    maxCourses: 5,
    maxStudents: 250,
    allowInstructors: false,
    customDomainAllowed: false,
  },
  PRO: {
    maxCourses: 20,
    maxStudents: 2000,
    allowInstructors: true,
    customDomainAllowed: false,
  },
  ENTERPRISE: {
    maxCourses: Infinity,
    maxStudents: Infinity,
    allowInstructors: true,
    customDomainAllowed: true,
  },
};

export const getPlanLimits = (plan: string): PlanLimit => {
  return PLAN_LIMITS[plan] || PLAN_LIMITS.FREE;
};
