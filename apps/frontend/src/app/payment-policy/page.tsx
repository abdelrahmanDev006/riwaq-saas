import {getPolicyMetadata} from "@/lib/policyMetadata";
import PolicyPage from "@/components/policies/PolicyPage";

export const metadata = getPolicyMetadata("payment-policy");

export default function Page() {
  return <PolicyPage policy="payment-policy" />;
}
