import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

export function PlanNotice({ children }: { children: ReactNode }) {
  return <div className="plan-notice"><ShieldCheck size={15} />{children}</div>;
}
