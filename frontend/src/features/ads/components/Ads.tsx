import { useState } from "react";
import { Activity, ArrowRight, BarChart3, FileText, Settings2, ShoppingBag, Sparkles, Users, Zap } from "lucide-react";
import { PageHeading, Pill, Action, Notice } from "../../../components/ui/ui";
import { LeadFormManager } from "./LeadFormManager";
import { MetaAdsManagement } from "./MetaAdsManagement";

const adTabs = ["AI ad agent", "Leads", "Forms", "Audience", "Events", "Setup"];

export function Ads({ tab, setTab, notify }: { tab: string; setTab: (tab: string) => void; notify: (message: string) => void }) {
  const [business, setBusiness] = useState("Acme Studio");
  const [url, setUrl] = useState("https://acmestudio.co");
  const [audience, setAudience] = useState("");
  const descriptions: Record<string, string> = {
    "AI ad agent": "Draft an ad concept from your business details.",
    Leads: "Connect Meta to capture Page lead events and ad attribution.",
    Forms: "Build real lead, feedback and appointment intake forms.",
    Setup: "Connect Meta assets for lead delivery and ad attribution.",
  };

  return <>
    <PageHeading title="Ads Manager" detail="Manage lead capture forms and review ad attribution connections." action={<Pill tone="amber">Meta lead sync</Pill>} />
    <div className="ads-layout">
      <nav className="panel ads-menu" aria-label="Ads manager">
        {adTabs.map((item, index) => {
          const icons = [Sparkles, Users, FileText, Activity, Zap, Settings2];
          const Icon = icons[index];
          return <button className={tab === item ? "selected" : ""} key={item} onClick={() => setTab(item)}><Icon size={16} />{item}{item === "Setup" && <i>!</i>}</button>;
        })}
      </nav>
      <section className="panel ads-content">
        <div className="ads-heading"><span className="eyebrow">ADS MANAGER / {tab.toUpperCase()}</span><h2>{tab}</h2><p>{descriptions[tab] || `A ${tab.toLowerCase()} view for your workspace.`}</p></div>
        {tab === "AI ad agent" ? <div className="ads-form">
          <label>Business name<input value={business} onChange={(event) => setBusiness(event.target.value)} /></label>
          <label>Business URL<input type="url" value={url} onChange={(event) => setUrl(event.target.value)} /></label>
          <label>Target audience<textarea rows={3} value={audience} onChange={(event) => setAudience(event.target.value)} placeholder="Describe the audience you want to reach" /></label>
          <Action icon={Sparkles} onClick={() => notify("Sample ad preview created. No ad was published.")}>Generate ad preview</Action>
          <div className="ad-preview"><div><b>{business}</b><small>Sponsored · Sample preview</small></div><div className="ad-image"><ShoppingBag size={25} /><span>YOUR PRODUCT IMAGE</span></div><b>Made for the everyday.</b><p>{audience || "Thoughtful essentials, designed to go wherever you do."}</p><button onClick={() => notify("Ad preview button only.")}>Learn more <ArrowRight size={13} /></button></div>
        </div> : tab === "Forms" ? <LeadFormManager notify={notify} />
          : tab === "Leads" || tab === "Setup" ? <MetaAdsManagement />
            : <AdsSample tab={tab} notify={notify} />}
      </section>
    </div>
  </>;
}

function AdsSample({ tab, notify }: { tab: string; notify: (message: string) => void }) {
  const leads = [["Olivia Rhye", "Everyday Tote", "Oct 19, 2026"], ["Phoenix Baker", "Studio Bottle", "Oct 18, 2026"], ["Candice Wu", "Holiday preview", "Oct 17, 2026"]];
  if (tab === "Leads") return <div className="ads-sample-view"><Notice>Sample lead records only. No Facebook data is connected.</Notice><div className="table-scroll"><table><thead><tr><th>LEAD</th><th>INTEREST</th><th>DATE</th><th>STATUS</th></tr></thead><tbody>{leads.map(([name, interest, date]) => <tr key={name}><td><b>{name}</b></td><td>{interest}</td><td>{date}</td><td><Pill tone="blue">Sample</Pill></td></tr>)}</tbody></table></div><Action secondary onClick={() => notify("Sample lead details opened. No external data was accessed.")}>View selected lead</Action></div>;
  if (tab === "Forms") return <div className="ads-sample-view"><Notice>Example forms only. Responses are not collected.</Notice><div className="ads-sample-cards">{[["Product interest", "Name · Email · Product"], ["Get launch updates", "Name · Phone · Consent"]].map(([name, fields]) => <article className="panel" key={name}><span className="eyebrow">LEAD FORM · SAMPLE</span><b>{name}</b><p>{fields}</p><button className="link-button" onClick={() => notify(`${name} preview opened. No responses are collected.`)}>Preview form <ArrowRight size={13} /></button></article>)}</div></div>;
  if (tab === "Audience") return <div className="ads-sample-view"><Notice>Audience segments are mock data, not synced with an ad account.</Notice><div className="ads-sample-cards">{[["Returning customers", "1,284 people"], ["Product launch interest", "842 people"], ["New leads", "516 people"]].map(([name, count]) => <article className="panel" key={name}><span className="eyebrow">SAVED AUDIENCE</span><b>{name}</b><p>{count} · Sample estimate</p></article>)}</div></div>;
  if (tab === "Events") return <div className="ads-sample-view"><Notice>Event activity is illustrative only; no pixel or event data is connected.</Notice><div className="table-scroll"><table><thead><tr><th>EVENT</th><th>DESCRIPTION</th><th>ACTIVITY</th><th>STATUS</th></tr></thead><tbody>{[["View content", "Customer viewed a product page", "248 this week"], ["Lead", "Customer shared contact details", "63 this week"], ["Purchase", "Customer completed an order", "31 this week"]].map(([name, description, activity]) => <tr key={name}><td><b>{name}</b></td><td>{description}</td><td>{activity}</td><td><Pill>Example</Pill></td></tr>)}</tbody></table></div></div>;
  return <div className="ads-empty"><span><BarChart3 size={20} /></span><b>{tab} overview</b><p>This demo does not access Facebook or customer data.</p></div>;
}
