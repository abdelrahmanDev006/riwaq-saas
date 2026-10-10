import {getPolicyMetadata} from "@/lib/policyMetadata";
import PolicyPage from "@/components/policies/PolicyPage";

export const metadata = getPolicyMetadata("refund");

export default function Page() {
  return <PolicyPage policy="refund" />;
}
