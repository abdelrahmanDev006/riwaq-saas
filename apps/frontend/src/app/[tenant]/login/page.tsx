import AuthForm from "../../../components/AuthForm";

export default function TenantLoginPage() {
  return <AuthForm mode="LOGIN" isTenantDomain={true} />;
}
