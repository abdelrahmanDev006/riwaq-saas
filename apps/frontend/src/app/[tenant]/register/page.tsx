import AuthForm from "../../../components/AuthForm";

export default function TenantRegisterPage() {
  return <AuthForm mode="REGISTER" isTenantDomain={true} />;
}
