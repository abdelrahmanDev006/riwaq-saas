import AuthForm from "../../components/AuthForm";

export default function RootLoginPage() {
  return <AuthForm mode="LOGIN" isTenantDomain={false} />;
}
