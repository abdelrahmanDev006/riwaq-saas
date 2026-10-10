import {getPolicyMetadata} from "@/lib/policyMetadata";
import PolicyPage from "@/components/policies/PolicyPage";

export async function generateMetadata({params}:{params:Promise<{tenant:string}>}) {
  return getPolicyMetadata("refund",(await params).tenant);
}

export default function Page() {
  return <PolicyPage policy="refund" />;
}
