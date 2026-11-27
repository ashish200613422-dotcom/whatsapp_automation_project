import { useState } from "react";
import { Activity, ArrowRight, FileText, Filter, Image as ImageIcon, MessageCircle, MessageSquareText, Plus, Search, ShieldCheck, Sparkles, Users, type LucideIcon } from "lucide-react";
import type { Campaign } from "../types";
import { Action, Pill } from "../../../components/ui/ui";

export function Campaigns({ campaigns, onCreate, onSelectType, onTemplate, onNavigate, notify }: {
  campaigns: Campaign[];
  onCreate: () => void;
  onSelectType: (kind: string) => void;
  onTemplate: () => void;
  onNavigate: (page: "Ads Manager") => void;
  notify: (message: string) => void;
}) {
  const [filter, setFilter] = useState("All campaigns");
  const [query, setQuery] = useState("");
  const searched = campaigns.filter((campaign) =>
    `${campaign.name} ${String(campaign.type ?? "")} ${String(campaign.audience ?? "")}`.toLowerCase().includes(query.toLowerCase()),
  );
  const rows = searched.filter((campaign) => filter === "All campaigns" || (filter === "Draft" && campaign.status === "draft") || (filter === "Scheduled" && campaign.status === "scheduled") || (filter === "Completed" && campaign.status === "completed"));
  const types: [LucideIcon, string, string, string][] = [
    [MessageSquareText, "Broadcast", "Send an update to a selected opted-in audience.", "Example: a seasonal offer for VIP customers."],
    [Activity, "API campaign", "Preview an event-triggered template campaign.", "Example: an order confirmation after purchase."],
    [ImageIcon, "QR campaign", "Preview a QR entry point into a WhatsApp conversation.", "Example: a restaurant table QR code."],
    [Sparkles, "Campaign Agent", "Outline a multi-step campaign journey.", "Example: an announcement followed by reminders."],
  ];
  return <>
    <div className="campaigns-intro"><div><span className="eyebrow">CAMPAIGN OVERVIEW</span><h2>Reach customers with useful, timely messages.</h2><p>Review drafts and campaign examples. Nothing is scheduled or sent.</p></div><Action icon={Plus} onClick={onCreate}>Create campaign</Action></div>
    <section className="panel campaigns-panel">
      <div className="tabs">{["All campaigns", "Draft", "Scheduled", "Completed"].map((item) => <button className={filter === item ? "tab-active" : ""} key={item} onClick={() => setFilter(item)}>{item}<i>{item === "All campaigns" ? searched.length : searched.filter((campaign) => (item === "Draft" && campaign.status === "draft") || (item === "Scheduled" && campaign.status === "scheduled") || (item === "Completed" && campaign.status === "completed")).length}</i></button>)}</div>
      <div className="list-toolbar"><label className="search-box"><Search size={15} /><input placeholder="Search campaigns" value={query} onChange={(event) => setQuery(event.target.value)} /></label><Action secondary icon={Filter} onClick={() => notify("Campaign filters are shown as sample controls.")}>Filters</Action></div>
      {rows.length ? <CampaignTable rows={rows} /> : <div className="empty-state">No campaigns match these filters. Adjust the search or start a draft.</div>}
      <div className="campaign-warning"><ShieldCheck size={15} /> Review WhatsApp consent and template requirements. Campaign status and dates are sample data.</div>
    </section>
    <section className="campaign-goals">
      <div className="campaign-section-heading"><div><span className="eyebrow">GET STARTED</span><h2>Choose a campaign path</h2><p>Each path is a frontend preview; none runs a real service.</p></div></div>
      <div className="campaign-types">{types.map(([Icon, title, desc, example]) => <button className="type-card" key={title} onClick={() => onSelectType(title)}><Icon size={19} /><b>{title}</b><p>{desc}</p><small>{example}</small><span>Set up a draft <ArrowRight size={13} /></span></button>)}</div>
    </section>
    <section className="campaign-goal-grid">
      <article className="campaign-goal-card"><span><FileText size={18} /></span><div><b>Generate an AI template</b><small>Draft a template and review its local preview.</small></div><button className="link-button" onClick={onTemplate}>Open template studio <ArrowRight size={13} /></button></article>
      <article className="campaign-goal-card"><span><MessageCircle size={18} /></span><div><b>Launch WhatsApp Status</b><small>Publishing is unavailable in this demo.</small></div><button className="link-button" onClick={() => notify("WhatsApp Status is a demo-only action. Nothing was published.")}>Preview action <ArrowRight size={13} /></button></article>
      <article className="campaign-goal-card"><span><Users size={18} /></span><div><b>Launch leads from ads</b><small>Lead transfer and ad launch are unavailable.</small></div><button className="link-button" onClick={() => onNavigate("Ads Manager")}>Open Ads Manager <ArrowRight size={13} /></button></article>
    </section>
  </>;
}

function CampaignTable({ rows }: { rows: Campaign[] }) {
  const dateLabel = (value?: string) => value ? new Date(value).toLocaleDateString() : "—";
  return <div className="table-scroll"><table><thead><tr><th>CAMPAIGN</th><th>TYPE</th><th>AUDIENCE</th><th>STATUS</th><th>DATE</th></tr></thead><tbody>{rows.map((row) => {
    const status = row.status.charAt(0).toUpperCase() + row.status.slice(1);
    const recipients = Array.isArray(row.recipients) ? row.recipients.length : Number((row.stats as { total?: number } | undefined)?.total || 0);
    return <tr key={row._id || row.id || row.name}><td><b>{row.name}</b></td><td>{String(row.type || row.kind || "WhatsApp")}</td><td>{String(row.audience || `${recipients} recipients`)}</td><td><Pill tone={row.status === "scheduled" ? "blue" : row.status === "completed" ? "green" : "gray"}>{status}</Pill></td><td>{dateLabel(row.scheduledAt || row.createdAt)}</td></tr>;
  })}</tbody></table></div>;
}
