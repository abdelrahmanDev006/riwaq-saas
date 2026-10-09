import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  GraduationCap,
  FileQuestion,
  Tag,
  BarChart3,
  CreditCard,
  Settings,
  Headphones,
  Receipt,
} from "lucide-react";

export interface TenantNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  section?: string;
  permission?: string;
  instructorHidden?: boolean;
  minimumPlan?: "BASIC" | "PRO" | "ULTRA";
  planGateKey?: "allowQuizzes" | "allowCoupons" | "allowAdvancedAnalytics" | "allowInstructors";
  active: (pathname: string, tenant?: string) => boolean;
}

export interface TenantNavSection {
  title: string;
  items: TenantNavItem[];
}

export const tenantNavigationSections: TenantNavSection[] = [
  {
    title: "نظرة عامة",
    items: [
      {
        href: "/dashboard",
        label: "لوحة القيادة",
        icon: LayoutDashboard,
        active: (pathname, tenant) =>
          pathname === "/dashboard" || (!!tenant && pathname === `/${tenant}/dashboard`),
      },
    ],
  },
  {
    title: "التعليم والمحتوى",
    items: [
      {
        href: "/dashboard/courses",
        label: "المحاضرات والدورات",
        icon: BookOpen,
        permission: "manage_courses",
        active: (pathname) => pathname.includes("/courses"),
      },
      {
        href: "/dashboard/quizzes",
        label: "الاختبارات والتقييمات",
        icon: FileQuestion,
        permission: "manage_quizzes",
        minimumPlan: "PRO",
        planGateKey: "allowQuizzes",
        active: (pathname) => pathname.includes("/quizzes"),
      },
    ],
  },
  {
    title: "الطلاب والمالية",
    items: [
      {
        href: "/dashboard/students",
        label: "شؤون الطلاب",
        icon: Users,
        permission: "view_students",
        active: (pathname) => pathname.includes("/students"),
      },
      {
        href: "/dashboard/receipts",
        label: "طلبات التحويل والإيصالات",
        icon: Receipt,
        permission: "manage_payments",
        active: (pathname) => pathname.includes("/receipts"),
      },
      {
        href: "/dashboard/refunds",
        label: "طلبات الاسترداد",
        icon: Receipt,
        permission: "manage_payments",
        active: (pathname) => pathname.includes("/refunds"),
      },
      {
        href: "/dashboard/instructors",
        label: "المساعدين والمدربين",
        icon: GraduationCap,
        instructorHidden: true,
        minimumPlan: "BASIC",
        planGateKey: "allowInstructors",
        active: (pathname) => pathname.includes("/instructors"),
      },
      {
        href: "/dashboard/coupons",
        label: "كوبونات الخصم",
        icon: Tag,
        permission: "manage_coupons",
        minimumPlan: "BASIC",
        planGateKey: "allowCoupons",
        active: (pathname) => pathname.includes("/coupons"),
      },
      {
        href: "/dashboard/analytics",
        label: "التقارير والإحصائيات",
        icon: BarChart3,
        minimumPlan: "ULTRA",
        planGateKey: "allowAdvancedAnalytics",
        active: (pathname) => pathname.includes("/analytics"),
      },
    ],
  },
  {
    title: "الإعدادات والدعم",
    items: [
      {
        href: "/dashboard/subscription",
        label: "الاشتراك والترقية",
        icon: CreditCard,
        instructorHidden: true,
        active: (pathname) => pathname.includes("/subscription"),
      },
      {
        href: "/dashboard/support",
        label: "الدعم الفني للمنصة",
        icon: Headphones,
        active: (pathname) => pathname.includes("/support"),
      },
      {
        href: "/dashboard/settings",
        label: "إعدادات الأكاديمية",
        icon: Settings,
        instructorHidden: true,
        active: (pathname) => pathname.includes("/settings"),
      },
    ],
  },
];
