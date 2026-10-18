import {getPolicyMetadata} from "@/lib/policyMetadata";
import PolicyPage from "@/components/policies/PolicyPage";

export const metadata = getPolicyMetadata("terms");

export default function Page() {
  return <PolicyPage policy="terms" />;
}
