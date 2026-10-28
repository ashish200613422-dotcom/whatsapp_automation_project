"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { BarChart3, Clock3, CreditCard, FileText, MessageCircle, Settings2, ShieldCheck, Users, Zap } from "lucide-react";
import { Campaigns as CampaignsView } from "./Campaigns";
import { TemplateStudio } from "../../templates/components/TemplateStudio";
import type { Campaign } from "../types";
import { WorkspaceTools, workspaceToolTabs } from "../../workspace/components/WorkspaceTools";
import type { ToolTab } from "../../workspace/components/WorkspaceTools";

export type CampaignSection = "Campaigns" | "Template message" | ToolTab;

const campaignSections: CampaignSection[] = ["Campaigns", "Template message", ...workspaceToolTabs];

const sectionIcons = [Zap, FileText, ShieldCheck, Clock3, Settings2, Users, MessageCircle, Users, FileText, BarChart3, CreditCard];

const campaignSectionGroups: { label: string; items: CampaignSection[] }[] = [
  { label: "CAMPAIGNS", items: ["Campaigns", "Template message"] },
  { label: "AUTOMATION SETTINGS", items: ["Opt-in management", "Live chat settings", "Contact and campaign settings"] },
  { label: "AUDIENCE TOOLS", items: ["User attributes", "Canned messages", "Team", "Tags"] },
  { label: "INSIGHTS & PLAN", items: ["Analytics", "Billing and usage"] },
];

export function CampaignWorkspace({ campaigns, onCreate, onNavigate, notify, section, setSection, onPlans, templateRemaining, setTemplateRemaining }: {
  campaigns: Campaign[];
  onCreate: (kind?: string) => void;
  onNavigate: (page: "AI Agent" | "Ads Manager") => void;
  notify: (message: string) => void;
  section: CampaignSection;
  setSection: (section: CampaignSection) => void;
  onPlans: () => void;
  templateRemaining: number;
  setTemplateRemaining: Dispatch<SetStateAction<number>>;
}) {
  const [toolTab, setToolTab] = useState<ToolTab>("Opt-in management");
  const sectionDetail: Record<CampaignSection, string> = {
    Campaigns: "Create, organize, and review your WhatsApp campaign drafts.",
    "Template message": "Build a reusable message and see how it will look before saving a local draft.",
    "Opt-in management": "Manage the consent keywords and response preferences shown in this workspace.",
    "Live chat settings": "Configure a welcoming, predictable experience for customer conversations.",
    "Contact and campaign settings": "Set preferences for how campaign drafts respond to template changes.",
    "User attributes": "Create and maintain the fields used to describe your contacts.",
    "Canned messages": "Build a library of polished, reusable replies for your team.",
    Team: "Manage the sample members shown in this workspace.",
    Tags: "Organize audiences with useful labels and local journey settings.",
    Analytics: "Explore illustrative conversation and assistant activity.",
    "Billing and usage": "Review sample plan details and workspace usage.",
  };
  return <div className="campaign-workspace">
    <header className="campaign-workspace-heading"><div><span className="eyebrow">WORKSPACE / CAMPAIGNS / {section.toUpperCase()}</span><h1>{section}</h1><p>{sectionDetail[section]}</p></div><span className="campaign-demo-badge"><span />Demo workspace · Nothing is sent</span></header>
    <div className="campaign-workspace-layout">
      <nav className="campaign-section-nav" aria-label="Campaign workspace sections">
        {campaignSectionGroups.map((group) => <div className="campaign-nav-group" key={group.label}><span className="campaign-nav-label">{group.label}</span>{group.items.map((item) => {
          const index = campaignSections.indexOf(item);
          const Icon = sectionIcons[index] ?? FileText;
          return <button key={item} className={section === item ? "active" : ""} aria-current={section === item ? "page" : undefined} onClick={() => {
            setSection(item);
            if (workspaceToolTabs.includes(item as ToolTab)) setToolTab(item as ToolTab);
          }}><Icon size={15} /><span>{item}</span>{item === "Campaigns" && <i>{campaigns.length}</i>}</button>;
        })}</div>)}
        <div className="campaign-nav-note"><ShieldCheck size={15} /><span><b>Demo mode</b><small>Changes are local to this browser session.</small></span></div>
      </nav>
      <main className="campaign-workspace-main">
        <div className={section === "Campaigns" ? "campaign-section-content" : "campaign-section-hidden"}><CampaignsView campaigns={campaigns} onCreate={() => onCreate()} onSelectType={onCreate} onTemplate={() => setSection("Template message")} onNavigate={onNavigate} notify={notify} /></div>
        <div className={section === "Template message" ? "campaign-section-content" : "campaign-section-hidden"}><TemplateStudio onBack={() => setSection("Campaigns")} onPlans={onPlans} notify={notify} remaining={templateRemaining} setRemaining={setTemplateRemaining} embedded /></div>
        <div className={workspaceToolTabs.includes(section as ToolTab) ? "campaign-section-content" : "campaign-section-hidden"}><WorkspaceTools tab={toolTab} setTab={(tab) => { setToolTab(tab); setSection(tab); }} onPlans={onPlans} notify={notify} templateRemaining={templateRemaining} embedded /></div>
      </main>
    </div>
  </div>;
}
