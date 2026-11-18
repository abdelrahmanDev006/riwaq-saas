import AuthForm from "../../components/AuthForm";

export default function RootRegisterPage() {
  return <AuthForm mode="REGISTER" isTenantDomain={false} />;
}
