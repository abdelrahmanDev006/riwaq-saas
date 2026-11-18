"use client";

import { useParams } from "next/navigation";
import { ForgotPasswordForm } from "../../forgot-password/page";

export default function TenantForgotPasswordPage() {
  const params = useParams();
  const tenant = (params?.tenant as string) || "";
  return <ForgotPasswordForm tenantSubdomain={tenant} />;
}