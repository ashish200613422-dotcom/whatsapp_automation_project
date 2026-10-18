"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowRight, BarChart3, Bell, Bot, CalendarDays, CheckCircle2,
  ChevronDown, ChevronRight, CircleHelp, Clock3, LayoutDashboard, LogOut,
  Menu, MessageCircle, MessageSquareText, MoreHorizontal, Plus, ShieldCheck,
  Users, X, Zap, type LucideIcon,
} from "lucide-react";
import { Ads, Agent, AuthScreen, Campaigns as CampaignsView, Contacts as ContactsView, FeatureList, History as HistoryView, LiveChat as LiveChatView, Pricing, Setup } from "./screens";

type Page = "Dashboard" | "Live chat" | "History" | "AI Agent" | "Contacts" | "Campaigns" | "Ads Manager" | "Plans & pricing" | "Features" | "WhatsApp setup";
type Person = { name: string; initials: string; phone: string; email: string; segment: string; consent: boolean; tone: string };
type Campaign = { name: string; kind: string; audience: string; status: string; date: string };

const nav: { label: Page; icon: LucideIcon }[] = [
  { label: "Dashboard", icon: LayoutDashboard }, { label: "Live chat", icon: MessageCircle },
  { label: "History", icon: Clock3 }, { label: "AI Agent", icon: Bot },
  { label: "Contacts", icon: Users }, { label: "Campaigns", icon: Zap },
  { label: "Ads Manager", icon: BarChart3 },
];
const initialPeople: Person[] = [
  { name: "Olivia Rhye", initials: "OR", phone: "+1 415 555 0132", email: "olivia@acme.co", segment: "VIP customers", consent: true, tone: "rose" },
  { name: "Phoenix Baker", initials: "PB", phone: "+1 415 555 0188", email: "phoenix@acme.co", segment: "New leads", consent: true, tone: "blue" },
  { name: "Lana Steiner", initials: "LS", phone: "+1 415 555 0191", email: "lana@acme.co", segment: "Product launch", consent: false, tone: "green" },
  { name: "Demi Wilkinson", initials: "DW", phone: "+1 415 555 0155", email: "demi@acme.co", segment: "VIP customers", consent: true, tone: "gold" },
  { name: "Candice Wu", initials: "CW", phone: "+1 415 555 0177", email: "candice@acme.co", segment: "New leads", consent: true, tone: "lilac" },
];
const initialCampaigns: Campaign[] = [
  { name: "October product update", kind: "Broadcast", audience: "VIP customers", status: "Scheduled", date: "Oct 24, 2026" },
  { name: "Welcome series · Step 1", kind: "Campaign Agent", audience: "New leads", status: "Draft", date: "Edited Oct 16" },
  { name: "Order confirmation", kind: "API campaign", audience: "Customers", status: "Completed", date: "Oct 14, 2026" },
  { name: "Cafe table QR", kind: "QR campaign", audience: "Walk-ins", status: "Draft", date: "Edited Oct 12" },
];

function Avatar({ person, small = false }: { person?: Person; small?: boolean }) {
  return <span className={`avatar ${person?.tone ?? "gold"} ${small ? "avatar-small" : ""}`}>{person?.initials ?? "AK"}</span>;
}
function Button({ children, onClick, secondary = false, icon: Icon, type = "button" }: { children: ReactNode; onClick?: () => void; secondary?: boolean; icon?: LucideIcon; type?: "button" | "submit" }) {
  return <button type={type} className={`button ${secondary ? "button-secondary" : "button-primary"}`} onClick={onClick}>{Icon && <Icon size={16} />}{children}</button>;
}
function Pill({ children, tone = "gray" }: { children: ReactNode; tone?: string }) {
  return <span className={`pill ${tone}`}><i />{children}</span>;
}
function Modal({ title, detail, close, children }: { title: string; detail: string; close: () => void; children: ReactNode }) {
  return <div className="modal-shade" onMouseDown={(event) => event.target === event.currentTarget && close()}><section className="modal" role="dialog" aria-modal="true"><header><div><h2>{title}</h2><p>{detail}</p></div><button className="icon-button" onClick={close} aria-label="Close"><X size={18} /></button></header>{children}</section></div>;
}

export default function Workspace() {
  const [page, setPage] = useState<Page>("Dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<"contact" | "campaign" | null>(null);
  const [people, setPeople] = useState(initialPeople);
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [search, setSearch] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [campaignKind, setCampaignKind] = useState("Broadcast");
  const [agentTab, setAgentTab] = useState("Business profile");
  const [adTab, setAdTab] = useState("AI ad agent");
  const [chatIndex, setChatIndex] = useState(0);
  const [reply, setReply] = useState("");
  const [replies, setReplies] = useState<string[]>([]);

  function notify(message: string) { setToast(message); window.setTimeout(() => setToast(""), 3600); }
  function navTo(next: Page) { setPage(next); setMenuOpen(false); }
  function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Person = { name: contactName, initials: contactName.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase(), phone: contactPhone, email: contactEmail || "No email", segment: "New leads", consent: false, tone: "green" };
    setPeople([next, ...people]); setModal(null); setContactName(""); setContactPhone(""); setContactEmail(""); notify("Contact added to this demo only. Confirm consent before outreach.");
  }
  function submitCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCampaigns([{ name: campaignName || "New campaign draft", kind: campaignKind, audience: "Opted-in contacts", status: "Draft", date: "Just now" }, ...campaigns]);
    setModal(null); setCampaignName(""); notify("Draft saved locally. No campaign was scheduled or sent.");
  }

  if (signedOut) return <AuthScreen onEnter={() => setSignedOut(false)} />;

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
      <div className="brand"><span className="brand-mark"><MessageCircle size={19} fill="currentColor" /></span>loopline<button className="icon-button mobile-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={18} /></button></div>
      <button className="workspace-switch" onClick={() => notify("Workspace switching is a demo control.")}><Avatar small /><span><b>Acme Studio</b><small>Free trial workspace</small></span><ChevronDown size={15} /></button>
      <div className="nav-caption">WORKSPACE</div><nav aria-label="Main navigation">{nav.map(({ label, icon: Icon }) => <button key={label} className={`nav-link ${page === label ? "active" : ""}`} onClick={() => navTo(label)}><Icon size={17} /><span>{label}</span>{label === "Live chat" && <i className="nav-count">4</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="trial-card"><span className="trial-icon"><Zap size={15} /></span><b>Your trial is underway</b><p>Explore the workspace and shape your first customer journey.</p><Button secondary onClick={() => navTo("Plans & pricing")}>Explore plans <ArrowRight size={14} /></Button><div className="trial-meter"><i /></div><small>5 of 14 days remaining</small></div><button className="nav-link" onClick={() => notify("Help center is a demo placeholder.")}><CircleHelp size={17} /><span>Help & support</span></button><button className="user-row" onClick={() => setProfileOpen(!profileOpen)}><Avatar /><span><b>Aanya Kapoor</b><small>Owner</small></span><MoreHorizontal size={17} /></button></div>
    </aside>
    {menuOpen && <button className="scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
    <div className="main-column"><header className="topbar"><div className="crumb"><button className="icon-button mobile-open" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={19} /></button><span>Workspace</span><ChevronRight size={14} /><b>{page}</b></div><div className="top-actions"><span className="demo-dot">Demo workspace</span><button className="connection-pill" onClick={() => navTo("WhatsApp setup")}><i /> WhatsApp <em>Not connected</em><ChevronDown size={13} /></button><button className="icon-button notification" aria-label="Notifications" onClick={() => notify("You’re all caught up.")}><Bell size={18} /><i /></button><div className="profile-wrap"><button className="profile-button" onClick={() => setProfileOpen(!profileOpen)}><Avatar small /><ChevronDown size={13} /></button>{profileOpen && <div className="profile-menu"><b>Aanya Kapoor</b><span>aanya@acmestudio.co</span><button onClick={() => navTo("Plans & pricing")}>Plan & subscription</button><button onClick={() => setSignedOut(true)}><LogOut size={14} /> Sign out</button></div>}</div></div></header>
      <main className="content">{page === "Dashboard" && <Dashboard onNavigate={navTo} notify={notify} campaigns={campaigns} />}
        {page === "Live chat" && <LiveChatView chatIndex={chatIndex} setChatIndex={setChatIndex} reply={reply} setReply={setReply} replies={replies} setReplies={setReplies} people={people} notify={notify} />}
        {page === "History" && <HistoryView search={search} setSearch={setSearch} people={people} notify={notify} />}
        {page === "AI Agent" && <Agent tab={agentTab} setTab={setAgentTab} notify={notify} />}
        {page === "Contacts" && <ContactsView people={people} search={search} setSearch={setSearch} onAdd={() => setModal("contact")} notify={notify} />}
        {page === "Campaigns" && <CampaignsView campaigns={campaigns} onCreate={() => setModal("campaign")} notify={notify} />}
        {page === "Ads Manager" && <Ads tab={adTab} setTab={setAdTab} notify={notify} />}
        {page === "WhatsApp setup" && <Setup notify={notify} />}
        {page === "Plans & pricing" && <Pricing notify={notify} />}
        {page === "Features" && <FeatureList onNavigate={navTo} />}
      </main><footer className="footer"><span>Loopline <i>/</i> Customer conversations, thoughtfully handled.</span><span>Demo workspace · No messages are sent</span></footer></div>
    {modal === "contact" && <Modal title="Add a contact" detail="This contact will only be added to the demo workspace." close={() => setModal(null)}><form className="form" onSubmit={submitContact}><label>Name<input required value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="Customer name" /></label><label>Phone number<input required value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} placeholder="+1 555 000 0000" /></label><label>Email address<input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} placeholder="name@example.com" /></label><label className="consent"><input type="checkbox" /> Customer has explicitly opted in to WhatsApp messages</label><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><Button type="submit">Add to demo contacts</Button></div></form></Modal>}
    {modal === "campaign" && <Modal title="Create a campaign" detail="Set up a draft preview. Nothing will be scheduled or sent." close={() => setModal(null)}><form className="form" onSubmit={submitCampaign}><label>Campaign name<input value={campaignName} onChange={(event) => setCampaignName(event.target.value)} placeholder="October product update" /></label><label>Campaign type<select value={campaignKind} onChange={(event) => setCampaignKind(event.target.value)}><option>Broadcast</option><option>API campaign</option><option>QR campaign</option><option>Campaign Agent</option><option>WhatsApp Status (preview)</option><option>Leads from ads (preview)</option></select></label><label>Audience<select defaultValue="Opted-in contacts"><option>Opted-in contacts</option><option>VIP customers · opted in</option><option>New leads · opted in</option></select></label><div className="notice"><ShieldCheck size={16} /> Only message opted-in customers. Approved templates may be required.</div><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setModal(null)}>Cancel</button><Button type="submit">Save draft</Button></div></form></Modal>}
    {toast && <div className="toast" role="status"><CheckCircle2 size={17} /><span>{toast}</span><button aria-label="Dismiss" onClick={() => setToast("")}><X size={15} /></button></div>}
  </div>;
}

function Dashboard({ onNavigate, notify, campaigns }: { onNavigate: (page: Page) => void; notify: (message: string) => void; campaigns: Campaign[] }) {
  const metrics = [["Messages sent", "12,486", "+18.4%", MessageSquareText], ["Customers engaged", "3,204", "+12.8%", Users], ["Reply rate", "68.2%", "+4.6%", Activity]] as const;
  return <><div className="page-title dashboard-title"><div><div className="eyebrow">MONDAY, OCTOBER 19, 2026</div><h1>Good morning, Aanya <span>✳</span></h1><p>Here’s what’s happening with your customer conversations.</p></div><div className="title-actions"><Button secondary icon={CalendarDays} onClick={() => notify("Date range is a demo control.")}>Last 30 days <ChevronDown size={13} /></Button><Button icon={Plus} onClick={() => onNavigate("Campaigns")}>Create campaign</Button></div></div><div className="dashboard-grid"><div className="dashboard-main"><div className="metric-grid">{metrics.map(([label, value, change, Icon]) => <article className="metric" key={label}><div><span>{label}</span><i><Icon size={17} /></i></div><strong>{value}</strong><small><b>{change}</b> vs. previous 30 days</small><div className="sparkline">{[24, 42, 31, 56, 47, 66, 53, 84, 71, 94].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div></article>)}</div><section className="panel performance"><header><div><span className="eyebrow">PERFORMANCE</span><h2>Conversations over time</h2></div><button className="select" onClick={() => notify("Weekly view selected.")}>Weekly <ChevronDown size={13} /></button></header><div className="chart-total"><strong>8,942</strong><span>conversations</span><b>↗ 16.2%</b></div><div className="chart"><div className="chart-labels"><span>3k</span><span>2k</span><span>1k</span><span>0</span></div><div className="chart-body"><div className="gridlines"><i /><i /><i /><i /></div><svg viewBox="0 0 700 180" preserveAspectRatio="none" aria-label="Conversation activity trending upward"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#177c59" stopOpacity=".2" /><stop offset="1" stopColor="#177c59" stopOpacity="0" /></linearGradient></defs><path d="M0 145 C45 136 50 119 90 128 S137 105 174 113 S218 78 255 97 S296 112 338 83 S378 93 419 68 S470 77 505 54 S554 75 588 43 S641 62 700 20 V180 H0Z" fill="url(#fill)" /><path d="M0 145 C45 136 50 119 90 128 S137 105 174 113 S218 78 255 97 S296 112 338 83 S378 93 419 68 S470 77 505 54 S554 75 588 43 S641 62 700 20" fill="none" stroke="#177c59" strokeWidth="3" strokeLinecap="round" /></svg><div className="chart-days"><span>Sep 21</span><span>Sep 26</span><span>Oct 1</span><span>Oct 6</span><span>Oct 11</span><span>Oct 16</span><span>Oct 19</span></div></div></div></section><section className="panel recent"><header><div><span className="eyebrow">CAMPAIGNS</span><h2>Recent activity</h2></div><button className="link-button" onClick={() => onNavigate("Campaigns")}>View all <ArrowRight size={14} /></button></header><CampaignTable rows={campaigns.slice(0, 3)} compact /></section></div><aside className="dashboard-aside"><section className="connect-card"><div className="connect-top"><span className="wa-symbol"><MessageCircle size={20} /></span><Pill tone="amber">Action needed</Pill></div><h2>Connect your WhatsApp</h2><p>Connect a business number to start managing customer conversations in one place.</p><div className="connect-steps"><span>○ Business profile</span><span>○ Phone number</span><span>○ Message templates</span></div><Button onClick={() => onNavigate("WhatsApp setup")}>Set up WhatsApp <ArrowRight size={14} /></Button><small><ShieldCheck size={13} /> Official WhatsApp Business Platform</small></section><section className="panel channel"><header><div><span className="eyebrow">ENGAGEMENT</span><h2>By channel</h2></div><button className="icon-button" onClick={() => notify("Channel breakdown is sample data.")}><MoreHorizontal size={17} /></button></header><div className="channel-row"><div className="donut"><div><b>3,204</b><small>people</small></div></div><div className="legend"><span><i />WhatsApp <b>72%</b></span><span><i />Web chat <b>18%</b></span><span><i />Other <b>10%</b></span></div></div></section><section className="panel activity-panel"><header><div><span className="eyebrow">TEAM</span><h2>Recent activity</h2></div><button className="icon-button" onClick={() => onNavigate("History")}><ArrowRight size={15} /></button></header><ActivityLine initials="AK" title="Aanya replied to Olivia" detail="Everyday Tote enquiry · 2m ago" /><ActivityLine initials="MR" title="Maya updated a campaign" detail="October product update · 24m ago" /><ActivityLine initials="AI" title="Agent answered a question" detail="Shipping & returns · 1h ago" /></section></aside></div></>;
}

function ActivityLine({ initials, title, detail }: { initials: string; title: string; detail: string }) {
  return <div className="activity-line"><span>{initials}</span><div><b>{title}</b><small>{detail}</small></div></div>;
}
function CampaignTable({ rows, compact = false }: { rows: Campaign[]; compact?: boolean }) {
  return <div className="table-scroll"><table className={compact ? "compact-table" : ""}><thead><tr><th>CAMPAIGN</th><th>TYPE</th><th>AUDIENCE</th><th>STATUS</th><th>DATE</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.name}-${row.date}`}><td><b>{row.name}</b></td><td>{row.kind}</td><td>{row.audience}</td><td><Pill tone={row.status === "Scheduled" ? "blue" : row.status === "Completed" ? "green" : "gray"}>{row.status}</Pill></td><td>{row.date}</td></tr>)}</tbody></table></div>;
}
