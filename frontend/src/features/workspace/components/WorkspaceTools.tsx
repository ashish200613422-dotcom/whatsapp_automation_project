"use client";

import { createContext, useContext, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, BarChart3, Check, ChevronDown, Clock3, CreditCard, FileText, MessageCircle, Plus, Search, Settings2, ShieldCheck, Sparkles, Trash2, UserRound, Users, X } from "lucide-react";
import { PageHeading } from "../../../components/ui/ui";
import { PlanNotice } from "../../../components/ui/PlanNotice";
import { TeamManagement } from "./TeamManagement";
import { IntegrationManagement } from "./IntegrationManagement";
import { apiRequest } from "../../../lib/api";
import { useAuthenticatedUser } from "../../auth/context/AuthenticatedUserContext";

type ToggleStore = { values: Record<string, boolean>; setValue: (key: string, value: boolean) => void };

const ToggleStateContext = createContext<ToggleStore | null>(null);

function DemoToggle({ title, detail, initial = false, onChange }: { title: string; detail?: string; initial?: boolean; onChange?: (enabled: boolean) => void }) {
  const store = useContext(ToggleStateContext);
  const [localEnabled, setLocalEnabled] = useState(initial);
  const enabled = store?.values[title] ?? localEnabled;
  return <div className="plan-toggle-row">
    <span><b>{title}</b>{detail && <small>{detail}</small>}</span>
    <button className={`plan-switch ${enabled ? "is-on" : ""}`} type="button" role="switch" aria-checked={enabled} aria-label={title} onClick={() => { const next = !enabled; if (store) store.setValue(title, next); else setLocalEnabled(next); onChange?.(next); }}><i /></button>
  </div>;
}

export type ToolTab = "My profile" | "Opt-in management" | "Live chat settings" | "Contact and campaign settings" | "User attributes" | "Canned messages" | "Team" | "Tags" | "Analytics" | "Integrations" | "Billing and usage";

export const workspaceToolTabs: ToolTab[] = ["My profile", "Opt-in management", "Live chat settings", "Contact and campaign settings", "User attributes", "Canned messages", "Team", "Tags", "Analytics", "Integrations", "Billing and usage"];

const initialAttributes = ["First name", "Last order", "Preferred category"];

type AttributeView = "Contact attributes" | "Form attributes";

type WorkspaceTag = { name: string; category: string; active: boolean; customJourney: boolean; firstMessage: boolean; firstMessageText: string };

type CannedMessage = { id: string; name: string; type: string; content: string; favorite: boolean };

const initialCanned: CannedMessage[] = [
  { id: "welcome", name: "Welcome note", type: "Text", content: "Thanks for reaching out to Acme Studio.", favorite: true },
  { id: "shipping", name: "Shipping information", type: "Text", content: "Most orders arrive within 3–5 business days.", favorite: false },
  { id: "returns", name: "Return policy", type: "Text", content: "Contact our team for help with a return.", favorite: false },
];

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function WorkingDay({ day, initial, times, onTimeChange }: { day: string; initial: boolean; times: { open: string; close: string }; onTimeChange: (key: "open" | "close", value: string) => void }) {
  const store = useContext(ToggleStateContext);
  const key = `Working hours ${day}`;
  const enabled = store?.values[key] ?? initial;
  return <div className="working-day">
    <div className="plan-toggle-row"><span><b>{day}</b></span><button className={`plan-switch ${enabled ? "is-on" : ""}`} type="button" role="switch" aria-checked={enabled} aria-label={`${day} working hours`} onClick={() => store?.setValue(key, !enabled)}><i /></button></div>
    {enabled ? <><input aria-label={`${day} opening time`} type="time" max={times.close} value={times.open} onChange={(event) => onTimeChange("open", event.target.value)} /><span>to</span><input aria-label={`${day} closing time`} type="time" min={times.open} value={times.close} onChange={(event) => onTimeChange("close", event.target.value)} /></> : <span className="day-closed">Closed</span>}
  </div>;
}

function KeywordEditor({ title, initial, notify }: { title: string; initial: string[]; notify: (message: string) => void }) {
  const [keywords, setKeywords] = useState(initial);
  const [draft, setDraft] = useState("");
  function addKeyword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const keyword = draft.trim();
    if (keyword && !keywords.some((item) => item.toLowerCase() === keyword.toLowerCase())) setKeywords((items) => [...items, keyword]);
    setDraft("");
  }
  return <section className="plan-card tool-subcard">
    <b>{title}</b><form className="plan-inline-form" onSubmit={addKeyword}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type a keyword and add" /><button className="button button-secondary" type="submit"><Plus size={14} />Add</button></form>
    <div className="keyword-chips">{keywords.map((keyword) => <span className="keyword-chip" key={keyword}>{keyword}<button type="button" aria-label={`Remove ${keyword}`} onClick={() => setKeywords((items) => items.filter((item) => item !== keyword))}><X size={12} /></button></span>)}</div>
    <button className="plan-text-button" type="button" onClick={() => notify(`${title} saved locally only.`)}>Save {title.toLowerCase()}</button>
  </section>;
}

export function WorkspaceTools({ tab, setTab, onPlans, notify, templateRemaining, embedded = false }: { tab: ToolTab; setTab: (tab: ToolTab) => void; onPlans: () => void; notify: (message: string) => void; templateRemaining: number; embedded?: boolean }) {
  const { user, refreshUser } = useAuthenticatedUser();
  const [profileName, setProfileName] = useState(user?.name || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  useEffect(() => setProfileName(user?.name || ""), [user?.name]);
  const [toggleValues, setToggleValues] = useState<Record<string, boolean>>({});
  const [paidPlanPreview, setPaidPlanPreview] = useState(false);
  const [attributeView, setAttributeView] = useState("Contact attributes");
  const [attributeFilter, setAttributeFilter] = useState("All");
  const [attributeLists, setAttributeLists] = useState<Record<AttributeView, string[]>>({
    "Contact attributes": initialAttributes,
    "Form attributes": ["Form source", "Product interest"],
  });
  const [attributeStatuses, setAttributeStatuses] = useState<Record<string, boolean>>({});
  const [attributeName, setAttributeName] = useState("");
  const [toolSearch, setToolSearch] = useState("");
  const [tagName, setTagName] = useState("");
  const [tagCategory, setTagCategory] = useState("");
  const [tags, setTags] = useState<WorkspaceTag[]>([
    { name: "VIP customers", category: "Customer type", active: true, customJourney: false, firstMessage: false, firstMessageText: "" },
    { name: "New leads", category: "Lifecycle", active: true, customJourney: true, firstMessage: false, firstMessageText: "" },
    { name: "Product launch", category: "Campaign", active: false, customJourney: false, firstMessage: false, firstMessageText: "" },
  ]);
  const [tagFilter, setTagFilter] = useState("All");
  const [tagCustomJourney, setTagCustomJourney] = useState(false);
  const [tagFirstMessageEnabled, setTagFirstMessageEnabled] = useState(false);
  const [analyticsRange, setAnalyticsRange] = useState("30");
  const [analyticsData, setAnalyticsData] = useState<{ metrics: Record<string, number | Record<string, number>>; dailyConversations: { date: string; count: number }[] } | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");
  const [reportType, setReportType] = useState("messages");
  const [reportPage, setReportPage] = useState(1);
  const [reportData, setReportData] = useState<{ summary: Record<string, unknown>; rows: Record<string, unknown>[]; pagination: { page: number; pages: number; total: number } } | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");

  useEffect(() => {
    if (tab !== "Analytics") return;
    let mounted = true;
    setAnalyticsLoading(true);
    setAnalyticsError("");
    const to = new Date();
    const from = new Date(to.getTime() - (Number(analyticsRange) - 1) * 86_400_000);
    apiRequest(`/api/analytics/dashboard?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`)
      .then((result) => { if (mounted) setAnalyticsData(result.data); })
      .catch((error) => { if (mounted) setAnalyticsError(error instanceof Error ? error.message : "Unable to load workspace analytics."); })
      .finally(() => { if (mounted) setAnalyticsLoading(false); });
    return () => { mounted = false; };
  }, [tab, analyticsRange]);

  useEffect(() => {
    if (tab !== "Analytics") return;
    let mounted = true;
    setReportLoading(true);
    setReportError("");
    const to = new Date();
    const from = new Date(to.getTime() - (Number(analyticsRange) - 1) * 86_400_000);
    const query = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), page: String(reportPage), limit: "50" });
    apiRequest(`/api/analytics/reports/${reportType}?${query.toString()}`)
      .then((result) => { if (mounted) setReportData(result.data); })
      .catch((error) => { if (mounted) setReportError(error instanceof Error ? error.message : "Unable to load report."); })
      .finally(() => { if (mounted) setReportLoading(false); });
    return () => { mounted = false; };
  }, [tab, analyticsRange, reportType, reportPage]);

  function exportAnalytics() {
    if (!analyticsData) return;
    const rows = [["Metric", "Value"], ...Object.entries(analyticsData.metrics).map(([key, value]) => [key, typeof value === "object" ? JSON.stringify(value) : String(value)]), ["daily_conversations", "date,count"], ...analyticsData.dailyConversations.map(({ date, count }) => ["", `${date},${count}`])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `loopline-analytics-${analyticsRange}-days.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportReportPage() {
    if (!reportData?.rows.length) return;
    const columns = [...new Set(reportData.rows.flatMap((row) => Object.keys(row)))];
    const rows = [columns, ...reportData.rows.map((row) => columns.map((column) => row[column] == null ? "" : typeof row[column] === "object" ? JSON.stringify(row[column]) : String(row[column])))];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `loopline-${reportType}-report-page-${reportPage}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  const [tagFirstMessage, setTagFirstMessage] = useState("");
  const [messageName, setMessageName] = useState("");
  const [messageType, setMessageType] = useState("Text");
  const [messageContent, setMessageContent] = useState("");
  const [timezone, setTimezone] = useState("America/Los_Angeles");
  const [welcomeMessage, setWelcomeMessage] = useState("Hi there! How can we help today?");
  const [offHoursMessage, setOffHoursMessage] = useState("Thanks for reaching out. Our team will get back to you during business hours.");
  const [workingHours, setWorkingHours] = useState<Record<string, { open: string; close: string }>>(
    Object.fromEntries(weekdays.map((day) => [day, { open: "09:00", close: "17:00" }])),
  );
  const [canned, setCanned] = useState<CannedMessage[]>(initialCanned);
  const attributes = attributeLists[attributeView as AttributeView];
  const attributeLimit = paidPlanPreview ? 20 : 5;

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess("");
    try {
      await apiRequest("/api/auth/me", { method: "PATCH", body: JSON.stringify({ name: profileName.trim() }) });
      await refreshUser();
      setProfileSuccess("Your profile name has been updated.");
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : "Unable to update your profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  function addAttribute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (attributes.length >= attributeLimit) {
      notify(`${paidPlanPreview ? "Paid plan demo" : "Free plan demo"} limit reached: up to ${attributeLimit} attributes.`);
      return;
    }
    if (attributeName.trim()) {
      setAttributeLists((lists) => ({ ...lists, [attributeView]: [...lists[attributeView as AttributeView], attributeName.trim()] }));
      setAttributeName("");
      notify("Attribute added in local demo state.");
    }
  }

  function addTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tagName.trim()) return;
    setTags((items) => [...items, { name: tagName.trim(), category: tagCategory.trim() || "Uncategorized", active: true, customJourney: tagCustomJourney, firstMessage: tagFirstMessageEnabled, firstMessageText: tagFirstMessage }]);
    setTagName("");
    setTagCategory("");
    notify("Tag added locally in this demo.");
  }

  const filteredAttributes = attributes.filter((item) => item.toLowerCase().includes(toolSearch.toLowerCase()) && (attributeFilter === "All" || (attributeFilter === "Active" ? attributeStatuses[`${attributeView}:${item}`] !== false : attributeStatuses[`${attributeView}:${item}`] === false)));
  const filteredTags = tags.filter((item) => `${item.name} ${item.category}`.toLowerCase().includes(toolSearch.toLowerCase()) && (tagFilter === "All" || (tagFilter === "Active" ? item.active : !item.active)));
  const filteredCanned = canned.filter((item) => item.name.toLowerCase().includes(toolSearch.toLowerCase()));
  const ToolIcon = tab === "My profile" ? UserRound
    : tab === "Opt-in management" ? ShieldCheck
    : tab === "Live chat settings" ? MessageCircle
      : tab === "Contact and campaign settings" ? Settings2
        : tab === "User attributes" || tab === "Team" ? Users
          : tab === "Canned messages" ? MessageCircle
            : tab === "Tags" ? FileText
              : tab === "Analytics" ? BarChart3 : CreditCard;
  const toolGroup = tab === "My profile" ? "ACCOUNT" : ["Opt-in management", "Live chat settings", "Contact and campaign settings"].includes(tab)
    ? "AUTOMATION SETTINGS"
    : ["User attributes", "Canned messages", "Team", "Tags"].includes(tab)
      ? "AUDIENCE TOOLS" : "INSIGHTS & PLAN";
  const toolDescription: Record<ToolTab, string> = {
    "My profile": "Manage the name shown across your Loopline workspace.",
    "Opt-in management": "Set clear consent keywords and response preferences for your audience.",
    "Live chat settings": "Shape your welcome experience, availability, and working hours.",
    "Contact and campaign settings": "Choose how campaign drafts respond to template category changes.",
    "User attributes": "Organize the details you use to understand and segment contacts.",
    "Canned messages": "Create reusable replies for consistent customer conversations.",
    Team: "Manage the people and roles in your workspace preview.",
    Tags: "Group contacts and define how each audience label behaves.",
    Analytics: "Explore sample conversation and assistant activity.",
    Integrations: "Manage webhook endpoints, workspace API keys and delivery logs.",
    "Billing and usage": "Review example plan limits and sample workspace usage.",
  };

  return <ToggleStateContext.Provider value={{ values: toggleValues, setValue: (key, value) => setToggleValues((current) => ({ ...current, [key]: value })) }}><div className={embedded ? "embedded-tools" : "plan-surface"}>
    {!embedded && <PageHeading title="Workspace tools" detail="Manage local demo settings, team tools, and sample reports." />}
    <div className={embedded ? "tools-content embedded-tools-content" : "tools-layout"}>
      {!embedded && <nav className="tools-nav" aria-label="Workspace tools">{workspaceToolTabs.map((item) => <button type="button" className={tab === item ? "selected" : ""} key={item} onClick={() => { setTab(item); setToolSearch(""); }}>{item}</button>)}</nav>}
      {embedded && <div className="tools-content-inner"><header className="campaign-tool-header"><span className="campaign-tool-icon"><ToolIcon size={19} /></span><div><span className="campaign-tool-group">{toolGroup}</span><h2>{tab}</h2><p>{toolDescription[tab]}</p></div><span className="campaign-tool-status"><i />Local preview</span></header>{renderToolSection()}</div>}
      {!embedded && <section className="tools-content">
        <div className="plan-card-heading"><span><b>{tab}</b><small>Settings and changes stay in this browser session only.</small></span><span className="plan-step"><Check size={14} /></span></div>
        {renderToolSection()}
      </section>}
    </div>
  </div></ToggleStateContext.Provider>;

  function renderToolSection() {
    return <>
        {tab === "My profile" && <div className="tool-section">
          <form className="plan-card tool-subcard" onSubmit={saveProfile}>
            <header className="plan-card-heading"><span><b>Profile details</b><small>These details belong to your signed-in account.</small></span><UserRound size={18} /></header>
            {profileError && <div className="notice" role="alert">{profileError}</div>}
            {profileSuccess && <div className="notice" role="status">{profileSuccess}</div>}
            <label>Full name<input required maxLength={100} autoComplete="name" value={profileName} onChange={(event) => setProfileName(event.target.value)} /></label>
            <label>Email address<input type="email" value={user?.email || ""} readOnly /></label>
            <small>Your email is managed by your sign-in method and cannot be changed here.</small>
            <button className="button button-primary" type="submit" disabled={profileSaving || profileName.trim() === user?.name}>{profileSaving ? "Saving…" : "Save profile"}</button>
          </form>
        </div>}
        {tab === "Live chat settings" && <div className="tool-section">
          <DemoToggle title="Auto-resolve chats" detail="Mark inactive conversations resolved in the demo." />
          <div className="plan-card tool-subcard"><DemoToggle title="Welcome message" detail="Show a sample greeting when a new conversation starts." initial /><label>Welcome message<input value={welcomeMessage} onChange={(event) => setWelcomeMessage(event.target.value)} /></label></div>
          <div className="plan-card tool-subcard"><DemoToggle title="Off-hours message" detail="Show a sample reply outside the selected working hours." /><label>Off-hours message<textarea rows={2} value={offHoursMessage} onChange={(event) => setOffHoursMessage(event.target.value)} /></label></div>
          <div className="plan-card tool-subcard"><label>Timezone<select value={timezone} onChange={(event) => setTimezone(event.target.value)}>{["America/Los_Angeles", "America/New_York", "Europe/London", "Asia/Kolkata", "UTC"].map((zone) => <option key={zone}>{zone}</option>)}</select></label><b>Working hours</b>{weekdays.map((day, index) => <WorkingDay day={day} initial={index < 5} times={workingHours[day]} onTimeChange={(key, value) => setWorkingHours((current) => ({ ...current, [day]: { ...current[day], [key]: value } }))} key={day} />)}</div>
          <button className="button button-primary" onClick={() => notify("Live chat preferences saved in local demo state.")}>Save settings</button>
        </div>}
        {tab === "Opt-in management" && <div className="tool-section">
          <PlanNotice>Opt-in/out keywords and campaign rules are local preferences only. No messages or campaigns are affected.</PlanNotice>
          <DemoToggle title="API campaign opt-out" detail="Represent opt-out handling for API campaign contacts." />
          <KeywordEditor title="Opt-out keywords" initial={["STOP", "UNSUBSCRIBE"]} notify={notify} />
          <DemoToggle title="Send opt-out response" detail="Show a response preference for opt-out keywords." initial />
          <KeywordEditor title="Opt-in keywords" initial={["START", "SUBSCRIBE"]} notify={notify} />
          <DemoToggle title="Send opt-in response" detail="Show a response preference for opt-in keywords." initial />
          <button className="button button-primary" onClick={() => notify("Opt-in management preferences saved locally only.")}>Save opt-in management</button>
        </div>}
        {tab === "Contact and campaign settings" && <div className="tool-section">
          <PlanNotice>These preferences do not pause, resume, or alter any real campaign.</PlanNotice>
          <div className="plan-card tool-subcard"><b>Template category changes</b><p className="plan-muted">Choose how the demo should represent a category change between Utility and Marketing.</p><DemoToggle title="Auto-pause campaigns" detail="Pause when a template changes from Utility to Marketing." /><DemoToggle title="Auto-resume campaigns" detail="Resume when a template changes from Marketing to Utility." /></div>
          <button className="button button-primary" onClick={() => notify("Contact and campaign settings saved locally. No campaign was changed.")}>Save settings</button>
        </div>}
        {tab === "User attributes" && <div className="tool-section">
          <div className="plan-segmented">{(["Contact attributes", "Form attributes"] as AttributeView[]).map((item) => <button key={item} className={attributeView === item ? "active" : ""} onClick={() => { setAttributeView(item); setToolSearch(""); }}>{item}</button>)}</div>
          <PlanNotice>{paidPlanPreview ? "Paid plan preview: up to 20 attributes." : "Free plan preview: up to 5 attributes. Paid plan example: up to 20. These are sample entitlements only."}</PlanNotice>
          <div className="plan-toolbar"><label className="plan-search"><Search size={15} /><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search attributes" /></label><select value={attributeFilter} onChange={(event) => setAttributeFilter(event.target.value)}><option>All</option><option>Active</option><option>Inactive</option></select></div>
          <form className="plan-inline-form" onSubmit={addAttribute}><input value={attributeName} onChange={(event) => setAttributeName(event.target.value)} placeholder={`New ${attributeView === "Contact attributes" ? "contact" : "form"} attribute`} /><button className="button button-secondary" type="submit"><Plus size={14} />Add attribute</button></form>
          <div className="tool-list">{filteredAttributes.map((item) => { const key = `${attributeView}:${item}`; return <div className="tool-list-row" key={key}><span><b>{item}</b><small>{attributeView.slice(0, -1)} attribute</small></span><select aria-label={`Attribute type for ${item}`} defaultValue="Text"><option>Text</option><option>Number</option><option>Date</option><option>Boolean</option></select><DemoToggle title={`Active status for ${item}`} initial={attributeStatuses[key] !== false} onChange={(value) => setAttributeStatuses((statuses) => ({ ...statuses, [key]: value }))} /><button className="icon-button" aria-label={`Delete ${item}`} onClick={() => setAttributeLists((lists) => ({ ...lists, [attributeView]: lists[attributeView as AttributeView].filter((value) => value !== item) }))}><Trash2 size={15} /></button></div>; })}</div>
          <button className="button button-primary" onClick={() => notify("Attribute settings saved locally.")}>Save attributes</button>
          {attributes.length >= attributeLimit && <button className="plan-text-button" onClick={onPlans}>Explore paid plans <ChevronDown size={14} /></button>}
        </div>}
        {tab === "Canned messages" && <div className="tool-section">
          <div className="plan-toolbar"><label className="plan-search"><Search size={15} /><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search canned messages by name" /></label></div>
          {filteredCanned.map((item) => <article className="canned-message-card" key={item.id}><div className="tool-list-row"><span><b>{item.name}</b><small>{item.type} · Created by you</small><small>{item.content || "No message text"}</small></span><select aria-label={`Message type for ${item.name}`} value={item.type} onChange={(event) => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, type: event.target.value } : entry))}><option>Text</option><option>Image</option><option>Video</option></select><button className="icon-button" aria-label={`${item.favorite ? "Unfavorite" : "Favorite"} ${item.name}`} onClick={() => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, favorite: !entry.favorite } : entry))}>{item.favorite ? "★" : "☆"}</button><button className="icon-button" aria-label={`Delete ${item.name}`} onClick={() => setCanned((items) => items.filter((entry) => entry.id !== item.id))}><Trash2 size={15} /></button></div><details className="canned-message-edit"><summary>Edit message</summary><label>Name<input value={item.name} onChange={(event) => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, name: event.target.value } : entry))} /></label><label>Text or media description<textarea rows={2} value={item.content} onChange={(event) => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, content: event.target.value } : entry))} /></label></details></article>)}
          <form className="plan-card tool-subcard" onSubmit={(event) => { event.preventDefault(); if (messageName.trim()) { setCanned((items) => [{ id: `canned-${Date.now()}`, name: messageName.trim(), type: messageType, content: messageContent, favorite: false }, ...items]); setMessageName(""); setMessageType("Text"); setMessageContent(""); notify("Canned message created in local demo state."); } }}><b>Create canned message</b><label>Name<input required value={messageName} onChange={(event) => setMessageName(event.target.value)} placeholder="Message name" /></label><label>Type<select value={messageType} onChange={(event) => setMessageType(event.target.value)}><option>Text</option><option>Image</option><option>Video</option></select></label><label>Text<textarea rows={3} value={messageContent} onChange={(event) => setMessageContent(event.target.value)} placeholder="Write a reusable response..." /></label><small className="plan-muted">Created by you · local preview</small><button type="submit" className="button button-secondary"><Plus size={14} />Create message</button></form><PlanNotice>Messages are mock examples and are not sent.</PlanNotice>
        </div>}
        {tab === "Team" && <TeamManagement notify={notify} />}
        {tab === "Tags" && <div className="tool-section">
          <div className="plan-toolbar"><label className="plan-search"><Search size={15} /><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search tags by name or category" /></label><select defaultValue="All"><option>All</option><option>Active</option><option>Inactive</option></select></div>
          {filteredTags.map((item) => <div className="tool-list-row tag-row" key={item.name}><span><b>{item.name}</b><small>{item.category}</small></span><DemoToggle title={`Active status for ${item.name}`} initial={item.active} onChange={(value) => setTags((current) => current.map((tag) => tag.name === item.name ? { ...tag, active: value } : tag))} /><DemoToggle title={`Custom journey for ${item.name}`} initial={item.customJourney} onChange={(value) => setTags((current) => current.map((tag) => tag.name === item.name ? { ...tag, customJourney: value } : tag))} /><DemoToggle title={`First message for ${item.name}`} initial={item.firstMessage} onChange={(value) => setTags((current) => current.map((tag) => tag.name === item.name ? { ...tag, firstMessage: value } : tag))} /><button className="icon-button" aria-label={`Delete ${item.name}`} onClick={() => setTags((current) => current.filter((tag) => tag.name !== item.name))}><Trash2 size={15} /></button>{item.firstMessage && <small className="tag-first-message">{item.firstMessageText || "First-message text is not configured."}</small>}</div>)}
          <label>Tag status filter<select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}><option>All</option><option>Active</option><option>Inactive</option></select></label>
          <form className="plan-card tool-subcard" onSubmit={addTag}><b>Create tag</b><div className="plan-field-grid"><label>Tag name<input required value={tagName} onChange={(event) => setTagName(event.target.value)} placeholder="Tag name" /></label><label>Category<input value={tagCategory} onChange={(event) => setTagCategory(event.target.value)} placeholder="Category" /></label></div><DemoToggle title="Custom journey" onChange={setTagCustomJourney} /><DemoToggle title="First message" onChange={setTagFirstMessageEnabled} />{tagFirstMessageEnabled && <label>First message text<input value={tagFirstMessage} onChange={(event) => setTagFirstMessage(event.target.value)} placeholder="Optional message for this tag" /></label>}<button className="button button-primary" type="submit"><Plus size={14} />Create tag</button></form>
          <PlanNotice>Journey and first-message switches only change their visible demo state.</PlanNotice>
        </div>}
        {tab === "Analytics" && <div className="tool-section">
          <div className="plan-toolbar"><label>Reporting period<select value={analyticsRange} onChange={(event) => { setAnalyticsRange(event.target.value); setReportPage(1); }}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label><button type="button" className="button button-secondary" disabled={!analyticsData} onClick={exportAnalytics}><FileText size={14} />Export CSV</button></div>
          {analyticsError && <div className="notice" role="alert">{analyticsError}</div>}
          {analyticsLoading ? <p>Loading workspace analytics…</p> : analyticsData ? <>
            <div className="analytics-grid">{Object.entries(analyticsData.metrics).map(([label, value]) => <article className="plan-card" key={label}><small>{label.replaceAll(/([A-Z])/g, " $1")}</small><b>{typeof value === "object" ? Object.entries(value).map(([key, count]) => `${key}: ${count}`).join(" · ") || "No runs" : value.toLocaleString()}</b></article>)}</div>
            <div className="plan-card"><header className="plan-card-heading"><span><b>Daily conversations</b><small>Workspace records, by UTC date</small></span><BarChart3 size={18} /></header><div className="space-y-1">{analyticsData.dailyConversations.map(({ date, count }) => <div className="flex items-center gap-3 text-sm" key={date}><time className="w-28 text-gray-500">{date}</time><div className="h-2 flex-1 rounded bg-gray-100"><i className="block h-2 rounded bg-green-600" style={{ width: `${Math.min(100, count / Math.max(1, ...analyticsData.dailyConversations.map((item) => item.count)) * 100)}%` }} /></div><b className="w-8 text-right">{count}</b></div>)}</div></div>
              <div className="plan-card tool-subcard"><header className="plan-card-heading"><span><b>Workspace reports</b><small>Messages, campaigns, workflows, team activity, contacts, conversions and form submissions</small></span><FileText size={18} /></header><div className="plan-toolbar"><label>Report type<select value={reportType} onChange={(event) => { setReportType(event.target.value); setReportPage(1); }}><option value="messages">Messages</option><option value="campaigns">Campaigns</option><option value="workflows">Workflows</option><option value="team">Team activity</option><option value="contacts">Contacts</option><option value="conversions">Conversions</option><option value="forms">Form submissions</option></select></label><button type="button" className="button button-secondary" disabled={!reportData?.rows.length} onClick={exportReportPage}><FileText size={14} />Export current page</button></div>
              {reportError && <div className="notice" role="alert">{reportError}</div>}
              {reportData && <div className="flex flex-wrap gap-2">{Object.entries(reportData.summary).map(([key, value]) => <span className="rounded-full bg-gray-100 px-3 py-1 text-xs" key={key}><b>{key.replaceAll("_", " ")}</b>: {value && typeof value === "object" ? Object.entries(value).map(([name, count]) => `${name} ${count}`).join(" · ") : String(value ?? 0)}</span>)}</div>}
              {reportLoading ? <p>Loading report…</p> : reportData?.rows.length ? <><div className="table-scroll mt-3"><table><thead><tr>{Object.keys(reportData.rows[0]).map((key) => <th key={key}>{key.replaceAll(/([A-Z])/g, " $1")}</th>)}</tr></thead><tbody>{reportData.rows.map((row, rowIndex) => <tr key={String(row._id || row.id || rowIndex)}>{Object.entries(row).map(([key, value]) => <td key={key}>{value == null ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value)}</td>)}</tr>)}</tbody></table></div><div className="mt-3 flex items-center justify-between text-sm"><span>{reportData.pagination.total.toLocaleString()} records · page {reportData.pagination.page} of {Math.max(1, reportData.pagination.pages)}</span><div className="flex gap-2"><button type="button" className="button button-secondary" disabled={reportPage <= 1} onClick={() => setReportPage((page) => page - 1)}>Previous</button><button type="button" className="button button-secondary" disabled={reportPage >= reportData.pagination.pages} onClick={() => setReportPage((page) => page + 1)}>Next</button></div></div></> : <p>No records found in this range.</p>}
            </div>
          </> : <p>No analytics available for this range.</p>}
        </div>}
        {tab === "Integrations" && <IntegrationManagement notify={notify} />}
        {tab === "Billing and usage" && <div className="tool-section">
          <PlanNotice>Example plan and usage only. No billing, payment, or entitlement is active.</PlanNotice>
          <div className="plan-usage-card"><span className="plan-usage-icon"><Sparkles size={18} /></span><span><small>Current demo plan</small><b>{paidPlanPreview ? "Paid plan preview" : "Free trial"}</b><small>5 of 14 trial days remaining</small></span><button className="button button-secondary" onClick={onPlans}>Compare plans</button></div>
          <DemoToggle title="Preview paid-plan entitlements" detail="Simulates the paid UI only. No subscription is activated." initial={paidPlanPreview} onChange={setPaidPlanPreview} />
          <div className="plan-card"><b>Example usage</b>{[["AI template samples", `${3 - templateRemaining} of 3 used`], ["Contact attributes", `${attributeLists["Contact attributes"].length} of 5`], ["Form attributes", `${attributeLists["Form attributes"].length} of 5`], ["Test numbers", "0 of 3"]].map(([label, value]) => <div className="tool-list-row" key={label}><span>{label}</span><b>{value}</b></div>)}</div>
          <div className="campaign-launch-actions"><button className="campaign-goal-card" onClick={() => notify("WhatsApp Status publishing is unavailable in this demo.")}><span><MessageCircle size={17} /></span><div><b>Launch WhatsApp Status</b><small>Preview only · Nothing will be published</small></div><ArrowRight className="launch-arrow" size={15} /></button><button className="campaign-goal-card" onClick={() => notify("Ad lead launch is unavailable in this demo.")}><span><Users size={17} /></span><div><b>Launch leads from ads</b><small>Preview only · No leads will be transferred</small></div><ArrowRight className="launch-arrow" size={15} /></button></div>
        </div>}
    </>;
  }
}
