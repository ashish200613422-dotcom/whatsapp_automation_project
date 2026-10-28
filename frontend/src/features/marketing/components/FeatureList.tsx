import { ArrowRight, BarChart3, Bot, CircleHelp, MessageCircle, Users, Zap, type LucideIcon } from "lucide-react";
import type { WorkspacePage } from "../../workspace/types";
import { PageHeading, Notice } from "../../../components/ui/ui";

export function FeatureList({ onNavigate }: { onNavigate: (page: WorkspacePage) => void }) {
  const features: [LucideIcon, string, string, WorkspacePage][] = [[MessageCircle, "Shared team inbox", "See customer messages and bring a teammate into the conversation.", "Live chat"], [Bot, "AI Agent", "Shape a helpful assistant with your business context and tone.", "AI Agent"], [Zap, "Campaigns", "Plan broadcasts, QR campaigns, and multi-step journeys.", "Campaigns"], [Users, "Customer directory", "Organize contacts and keep consent visible.", "Contacts"], [CircleHelp, "Conversation history", "Review customer questions and team responses.", "History"], [BarChart3, "Ads Manager", "Preview lead campaign setup and advertising workflows.", "Ads Manager"]];
  return <><PageHeading title="One workspace. Better conversations." detail="Explore the tools included in your demo workspace." /><div className="feature-grid">{features.map(([Icon, title, detail, page]) => <button key={title} className="feature-card" onClick={() => onNavigate(page)}><Icon size={20} /><b>{title}</b><p>{detail}</p><span>Explore <ArrowRight size={13} /></span></button>)}</div><Notice>This workspace is a frontend demo. External services and messaging are not connected.</Notice></>;
}
