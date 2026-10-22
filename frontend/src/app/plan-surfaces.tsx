"use client";

import { createContext, useContext, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import {
  ArrowLeft, ArrowRight, BarChart3, Check, CheckCircle2, ChevronDown, Clock3, CreditCard, FileText,
  Globe2, MessageCircle, Plus, Search, Settings2, ShieldCheck, Sparkles, Trash2,
  Users, X, Zap,
} from "lucide-react";
import { Campaigns as CampaignsView, PageHeading } from "./screens";
import type { Campaign } from "./screens";

const templateTypes = ["Text", "Image", "Video", "Document", "Location", "Carousel"];
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type ToggleStore = { values: Record<string, boolean>; setValue: (key: string, value: boolean) => void };
const ToggleStateContext = createContext<ToggleStore | null>(null);

function DemoNotice({ children }: { children: ReactNode }) {
  return <div className="plan-notice"><ShieldCheck size={15} />{children}</div>;
}

function DemoToggle({ title, detail, initial = false, onChange }: { title: string; detail?: string; initial?: boolean; onChange?: (enabled: boolean) => void }) {
  const store = useContext(ToggleStateContext);
  const [localEnabled, setLocalEnabled] = useState(initial);
  const enabled = store?.values[title] ?? localEnabled;
  return <div className="plan-toggle-row">
    <span><b>{title}</b>{detail && <small>{detail}</small>}</span>
    <button className={`plan-switch ${enabled ? "is-on" : ""}`} type="button" role="switch" aria-checked={enabled} aria-label={title} onClick={() => { const next = !enabled; if (store) store.setValue(title, next); else setLocalEnabled(next); onChange?.(next); }}><i /></button>
  </div>;
}

export function TemplateStudio({ onBack, onPlans, notify, remaining, setRemaining, embedded = false }: { onBack: () => void; onPlans: () => void; notify: (message: string) => void; remaining: number; setRemaining: Dispatch<SetStateAction<number>>; embedded?: boolean }) {
  const [category, setCategory] = useState("Marketing");
  const [language, setLanguage] = useState("English");
  const [prompt, setPrompt] = useState("");
  const [previousPrompts, setPreviousPrompts] = useState<string[]>([]);
  const [style, setStyle] = useState("Normal");
  const [goal, setGoal] = useState("Click rate");
  const [name, setName] = useState("");
  const [type, setType] = useState("Text");
  const [message, setMessage] = useState("Hello {{1}}, discover what’s new at Acme Studio.");
  const [footer, setFooter] = useState("");
  const [actionType, setActionType] = useState("None");
  const [buttonTitle, setButtonTitle] = useState("");
  const [quickReplies, setQuickReplies] = useState([""]);
  const [ttlEnabled, setTtlEnabled] = useState(false);
  const [ttlGateOpen, setTtlGateOpen] = useState(false);
  const [limitedOffer, setLimitedOffer] = useState(false);

  function generate() {
    if (!prompt.trim()) {
      notify("Enter a prompt to create a sample template preview.");
      return;
    }
    if (remaining === 0) {
      notify("The three free sample generations are used. Review plans for the demo plan options.");
      onPlans();
      return;
    }
    setPreviousPrompts((current) => [prompt.trim(), ...current.filter((item) => item !== prompt.trim())].slice(0, 4));
    setMessage(`Hello {{1}}, ${prompt.trim().replace(/[.!?]+$/, "")}.`);
    setRemaining((current) => current - 1);
    notify("Sample copy generated locally. No AI model or service was called.");
  }

  function saveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    notify("Template saved as a local demo draft. It was not submitted to Meta.");
  }

  return <div className={`plan-surface template-studio ${embedded ? "template-studio-embedded" : ""}`}>
    {!embedded && <PageHeading title="AI template studio" detail="Draft a WhatsApp template and review its message preview." action={<button className="button button-secondary" onClick={onBack}><ArrowLeft size={15} />Back to campaigns</button>} />}
    {embedded && <div className="template-studio-banner"><span className="template-studio-banner-icon"><MessageCircle size={20} /></span><div><span className="template-studio-kicker">WHATSAPP TEMPLATE BUILDER</span><h2>Design a message customers will love</h2><p>Shape your content, actions, and preview—all in one place.</p></div><span className="template-studio-draft"><i />Local draft</span></div>}
    <div className="template-studio-toolbar"><div className="template-studio-steps" aria-label="Template creation steps"><span className="current"><i>01</i><b>Details</b></span><span className="step-line" /><span><i>02</i><b>Content</b></span><span className="step-line" /><span><i>03</i><b>Actions</b></span><span className="step-line" /><span><i>04</i><b>Preview</b></span></div><span className="template-studio-safe"><ShieldCheck size={14} />Saved only in this demo</span></div>
    <DemoNotice>This is a local preview. Nothing is sent, submitted, or approved.</DemoNotice>
    <form className="template-studio-grid" onSubmit={saveDraft}>
      <div className="template-editor">
        <section className="plan-card template-step-card template-step-details">
          <header className="plan-card-heading"><span><b>Template details</b><small>Choose the category and language for your draft.</small></span><span className="plan-step">01</span></header>
          <div className="plan-field-grid">
            <label>Template category<select value={category} onChange={(event) => setCategory(event.target.value)}>{["Marketing", "Utility", "Authentication"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Language<select value={language} onChange={(event) => setLanguage(event.target.value)}>{["English", "Spanish", "French", "Hindi", "Portuguese", "Arabic"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Template name<input required maxLength={512} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. october_product_update" /></label>
          </div>
          <fieldset className="template-type-picker"><legend>Message format</legend><div>{templateTypes.map((item, index) => <button type="button" className={type === item ? "selected" : ""} key={item} aria-pressed={type === item} onClick={() => setType(item)}><span>{index === 0 ? <MessageCircle size={16} /> : index === 1 ? <FileText size={16} /> : index === 2 ? <Sparkles size={16} /> : index === 3 ? <FileText size={16} /> : index === 4 ? <Globe2 size={16} /> : <Users size={16} />}</span><span className="template-type-label">{item}</span>{type === item && <CheckCircle2 size={13} />}</button>)}</div></fieldset>
          <label className="plan-check"><input type="checkbox" checked={limitedOffer} onChange={(event) => setLimitedOffer(event.target.checked)} /><span><b>Limited-time offer</b><small>Mark this draft as a time-sensitive promotion.</small></span></label>
        </section>

        <section className="plan-card template-step-card template-ai-card">
          <header className="plan-card-heading"><span><b><Sparkles size={15} /> Draft with AI</b><small>Generate a local sample to use as a starting point.</small></span><span className="plan-quota">{remaining} of 3 free</span></header>
          <label>What should this message say?<textarea rows={3} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="e.g. Announce our new collection and invite VIP customers to explore it..." /></label>
          {previousPrompts.length > 0 && <label>Previous prompts<select value="" onChange={(event) => setPrompt(event.target.value)}><option value="">Choose a previous prompt</option>{previousPrompts.map((item, index) => <option key={`${item}-${index}`} value={item}>{item}</option>)}</select></label>}
          <div className="plan-field-grid">
            <label>Message style<select value={style} onChange={(event) => setStyle(event.target.value)}>{["Normal", "Poetic", "Exciting", "Funny"].map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Optimize for<select value={goal} onChange={(event) => setGoal(event.target.value)}>{["Click rate", "Reply rate"].map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <button className="button button-secondary template-generate-button" type="button" onClick={generate}><Sparkles size={15} />Generate sample copy <ArrowRight size={14} /></button>
        </section>

        <section className="plan-card template-step-card template-content-card">
          <header className="plan-card-heading"><span><b>Write your message</b><small>Personalize it with variables and check the live preview.</small></span><span className={message.length > 1024 ? "plan-counter over-limit" : "plan-counter"}>{message.length}/1,024</span></header>
          <div className="format-hint"><span className="format-hint-label">Formatting</span><b>*Bold*</b><i>_Italic_</i><s>~Strikethrough~</s><button type="button" onClick={() => setMessage((current) => `${current} {{1}}`)}><Plus size={13} /><span>Insert variable</span></button></div>
          <label className="sr-only" htmlFor="template-message">Template message</label>
          <textarea className="template-message-input" id="template-message" rows={5} maxLength={1024} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Write a helpful, friendly message for your customers..." />
          <label className="template-footer-field">Optional footer <span className="plan-counter">{footer.length}/60</span><input maxLength={60} value={footer} onChange={(event) => setFooter(event.target.value)} placeholder="Add a short footer" /></label>
        </section>

        <section className="plan-card template-step-card template-actions-card">
          <header className="plan-card-heading"><span><b>Interactive actions</b><small>Add a call-to-action, quick replies, or both.</small></span><span className="plan-step">04</span></header>
          <label>Action type<select value={actionType} onChange={(event) => setActionType(event.target.value)}>{["None", "Call to action", "Quick replies", "All"].map((item) => <option key={item}>{item}</option>)}</select></label>
          {(actionType === "Call to action" || actionType === "All") && <label>CTA button title <span className="plan-counter">{buttonTitle.length}/25</span><input maxLength={25} value={buttonTitle} onChange={(event) => setButtonTitle(event.target.value)} placeholder="e.g. Shop now" /></label>}
          {(actionType === "Quick replies" || actionType === "All") && <div className="plan-quick-replies"><b>Quick replies</b>{quickReplies.map((reply, index) => <div className="plan-inline-field" key={index}><input maxLength={25} value={reply} aria-label={`Quick reply ${index + 1}`} onChange={(event) => setQuickReplies((items) => items.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={`Reply ${index + 1} · up to 25 characters`} />{quickReplies.length > 1 && <button type="button" aria-label={`Remove quick reply ${index + 1}`} onClick={() => setQuickReplies((items) => items.filter((_, itemIndex) => itemIndex !== index))}><X size={15} /></button>}</div>)}{quickReplies.length < 3 && <button type="button" className="plan-text-button" onClick={() => setQuickReplies((items) => [...items, ""])}><Plus size={14} />Add quick reply</button>}</div>}
        </section>

        <section className="plan-card">
          <header className="plan-card-heading"><span><b>Time to live</b><small>Set an optional delivery window for this template.</small></span><span className="plan-plan-badge">Paid plan</span></header>
          <div className="plan-toggle-row"><span><b>Enable TTL</b><small>TTL availability depends on your plan.</small></span><button className={`plan-switch ${ttlEnabled ? "is-on" : ""}`} type="button" role="switch" aria-checked={ttlEnabled} aria-label="Enable time to live" onClick={() => { if (ttlEnabled) { setTtlEnabled(false); setTtlGateOpen(false); } else { setTtlGateOpen(true); } }}><i /></button></div>
          {ttlGateOpen && <div className="ttl-plan-gate"><span>TTL is shown as a paid-plan feature in this demo.</span><button type="button" className="plan-text-button" onClick={onPlans}>View plans <ChevronDown size={14} /></button></div>}
          {ttlEnabled && <label>Delivery time window<select defaultValue="24 hours"><option>1 hour</option><option>6 hours</option><option>24 hours</option><option>72 hours</option></select><small className="plan-muted">Demo setting only. No delivery timing is configured.</small></label>}
          <button type="button" className="plan-text-button" onClick={onPlans}>Explore plans <ChevronDown size={14} /></button>
        </section>

        <div className="plan-form-actions"><button type="button" className="button button-secondary" onClick={onBack}>Cancel</button><button type="submit" className="button button-primary">Save local draft</button></div>
      </div>

      <aside className="template-preview-column">
        <div className="template-preview-sticky"><div className="template-preview-heading"><div><span className="template-preview-kicker">PREVIEW</span><b>See it before you save</b><small>Updates as you edit your message.</small></div><span className="template-preview-live"><i />Live</span></div>
          <div className="phone-preview"><div className="phone-preview-top"><span className="phone-preview-avatar"><MessageCircle size={14} /></span><span>Acme Studio<small>business account</small></span><i>···</i></div><div className="phone-preview-chat"><span className="phone-preview-date">TODAY</span><div className="phone-preview-content">{type !== "Text" && <div className="phone-media"><FileText size={18} /><span>{type}<small>Media preview</small></span></div>}<p>{message || "Your message preview will appear here."}</p>{footer && <small>{footer}</small>}{(actionType === "Call to action" || actionType === "All") && buttonTitle && <span className="phone-action">{buttonTitle}</span>}{(actionType === "Quick replies" || actionType === "All") && quickReplies.filter(Boolean).map((reply, index) => <span className="phone-action" key={`${reply}-${index}`}>{reply}</span>)}<time>9:41 AM <CheckCircle2 size={11} /></time></div></div><small className="phone-preview-note">{category} · {language}{limitedOffer ? " · Limited-time offer" : ""}</small></div>
          <div className="template-preview-details"><span>Category <b>{category}</b></span><span>Language <b>{language}</b></span><span>Type <b>{type}</b></span></div>
          <DemoNotice>Preview only. WhatsApp template approval is not represented.</DemoNotice>
        </div>
      </aside>
    </form>
  </div>;
}

export type ToolTab = "Opt-in management" | "Live chat settings" | "Contact and campaign settings" | "User attributes" | "Canned messages" | "Team" | "Tags" | "Analytics" | "Billing and usage";
const toolTabs: ToolTab[] = ["Opt-in management", "Live chat settings", "Contact and campaign settings", "User attributes", "Canned messages", "Team", "Tags", "Analytics", "Billing and usage"];
const initialAttributes = ["First name", "Last order", "Preferred category"];
type AttributeView = "Contact attributes" | "Form attributes";
type WorkspaceTag = { name: string; category: string; active: boolean; customJourney: boolean; firstMessage: boolean; firstMessageText: string };
type CannedMessage = { id: string; name: string; type: string; content: string; favorite: boolean };
const initialCanned: CannedMessage[] = [
  { id: "welcome", name: "Welcome note", type: "Text", content: "Thanks for reaching out to Acme Studio.", favorite: true },
  { id: "shipping", name: "Shipping information", type: "Text", content: "Most orders arrive within 3–5 business days.", favorite: false },
  { id: "returns", name: "Return policy", type: "Text", content: "Contact our team for help with a return.", favorite: false },
];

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
  const [memberEmail, setMemberEmail] = useState("");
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
  const [teamMembers, setTeamMembers] = useState([
    { name: "Aanya Kapoor", email: "aanya@acmestudio.co" },
    { name: "Jordan Lee", email: "jordan@acmestudio.co" },
    { name: "Sam Rivera", email: "sam@acmestudio.co" },
  ]);
  const attributes = attributeLists[attributeView as AttributeView];
  const attributeLimit = paidPlanPreview ? 20 : 5;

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
  const ToolIcon = tab === "Opt-in management" ? ShieldCheck
    : tab === "Live chat settings" ? MessageCircle
      : tab === "Contact and campaign settings" ? Settings2
        : tab === "User attributes" || tab === "Team" ? Users
          : tab === "Canned messages" ? MessageCircle
            : tab === "Tags" ? FileText
              : tab === "Analytics" ? BarChart3 : CreditCard;
  const toolGroup = ["Opt-in management", "Live chat settings", "Contact and campaign settings"].includes(tab)
    ? "AUTOMATION SETTINGS"
    : ["User attributes", "Canned messages", "Team", "Tags"].includes(tab)
      ? "AUDIENCE TOOLS" : "INSIGHTS & PLAN";
  const toolDescription: Record<ToolTab, string> = {
    "Opt-in management": "Set clear consent keywords and response preferences for your audience.",
    "Live chat settings": "Shape your welcome experience, availability, and working hours.",
    "Contact and campaign settings": "Choose how campaign drafts respond to template category changes.",
    "User attributes": "Organize the details you use to understand and segment contacts.",
    "Canned messages": "Create reusable replies for consistent customer conversations.",
    Team: "Manage the people and roles in your workspace preview.",
    Tags: "Group contacts and define how each audience label behaves.",
    Analytics: "Explore sample conversation and assistant activity.",
    "Billing and usage": "Review example plan limits and sample workspace usage.",
  };

  return <ToggleStateContext.Provider value={{ values: toggleValues, setValue: (key, value) => setToggleValues((current) => ({ ...current, [key]: value })) }}><div className={embedded ? "embedded-tools" : "plan-surface"}>
    {!embedded && <PageHeading title="Workspace tools" detail="Manage local demo settings, team tools, and sample reports." />}
    <div className={embedded ? "tools-content embedded-tools-content" : "tools-layout"}>
      {!embedded && <nav className="tools-nav" aria-label="Workspace tools">{toolTabs.map((item) => <button type="button" className={tab === item ? "selected" : ""} key={item} onClick={() => { setTab(item); setToolSearch(""); }}>{item}</button>)}</nav>}
      {embedded && <div className="tools-content-inner"><header className="campaign-tool-header"><span className="campaign-tool-icon"><ToolIcon size={19} /></span><div><span className="campaign-tool-group">{toolGroup}</span><h2>{tab}</h2><p>{toolDescription[tab]}</p></div><span className="campaign-tool-status"><i />Local preview</span></header>{renderToolSection()}</div>}
      {!embedded && <section className="tools-content">
        <div className="plan-card-heading"><span><b>{tab}</b><small>Settings and changes stay in this browser session only.</small></span><span className="plan-step"><Check size={14} /></span></div>
        {renderToolSection()}
      </section>}
    </div>
  </div></ToggleStateContext.Provider>;

  function renderToolSection() {
    return <>
        {tab === "Live chat settings" && <div className="tool-section">
          <DemoToggle title="Auto-resolve chats" detail="Mark inactive conversations resolved in the demo." />
          <div className="plan-card tool-subcard"><DemoToggle title="Welcome message" detail="Show a sample greeting when a new conversation starts." initial /><label>Welcome message<input value={welcomeMessage} onChange={(event) => setWelcomeMessage(event.target.value)} /></label></div>
          <div className="plan-card tool-subcard"><DemoToggle title="Off-hours message" detail="Show a sample reply outside the selected working hours." /><label>Off-hours message<textarea rows={2} value={offHoursMessage} onChange={(event) => setOffHoursMessage(event.target.value)} /></label></div>
          <div className="plan-card tool-subcard"><label>Timezone<select value={timezone} onChange={(event) => setTimezone(event.target.value)}>{["America/Los_Angeles", "America/New_York", "Europe/London", "Asia/Kolkata", "UTC"].map((zone) => <option key={zone}>{zone}</option>)}</select></label><b>Working hours</b>{weekdays.map((day, index) => <WorkingDay day={day} initial={index < 5} times={workingHours[day]} onTimeChange={(key, value) => setWorkingHours((current) => ({ ...current, [day]: { ...current[day], [key]: value } }))} key={day} />)}</div>
          <button className="button button-primary" onClick={() => notify("Live chat preferences saved in local demo state.")}>Save settings</button>
        </div>}
        {tab === "Opt-in management" && <div className="tool-section">
          <DemoNotice>Opt-in/out keywords and campaign rules are local preferences only. No messages or campaigns are affected.</DemoNotice>
          <DemoToggle title="API campaign opt-out" detail="Represent opt-out handling for API campaign contacts." />
          <KeywordEditor title="Opt-out keywords" initial={["STOP", "UNSUBSCRIBE"]} notify={notify} />
          <DemoToggle title="Send opt-out response" detail="Show a response preference for opt-out keywords." initial />
          <KeywordEditor title="Opt-in keywords" initial={["START", "SUBSCRIBE"]} notify={notify} />
          <DemoToggle title="Send opt-in response" detail="Show a response preference for opt-in keywords." initial />
          <button className="button button-primary" onClick={() => notify("Opt-in management preferences saved locally only.")}>Save opt-in management</button>
        </div>}
        {tab === "Contact and campaign settings" && <div className="tool-section">
          <DemoNotice>These preferences do not pause, resume, or alter any real campaign.</DemoNotice>
          <div className="plan-card tool-subcard"><b>Template category changes</b><p className="plan-muted">Choose how the demo should represent a category change between Utility and Marketing.</p><DemoToggle title="Auto-pause campaigns" detail="Pause when a template changes from Utility to Marketing." /><DemoToggle title="Auto-resume campaigns" detail="Resume when a template changes from Marketing to Utility." /></div>
          <button className="button button-primary" onClick={() => notify("Contact and campaign settings saved locally. No campaign was changed.")}>Save settings</button>
        </div>}
        {tab === "User attributes" && <div className="tool-section">
          <div className="plan-segmented">{(["Contact attributes", "Form attributes"] as AttributeView[]).map((item) => <button key={item} className={attributeView === item ? "active" : ""} onClick={() => { setAttributeView(item); setToolSearch(""); }}>{item}</button>)}</div>
          <DemoNotice>{paidPlanPreview ? "Paid plan preview: up to 20 attributes." : "Free plan preview: up to 5 attributes. Paid plan example: up to 20. These are sample entitlements only."}</DemoNotice>
          <div className="plan-toolbar"><label className="plan-search"><Search size={15} /><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search attributes" /></label><select value={attributeFilter} onChange={(event) => setAttributeFilter(event.target.value)}><option>All</option><option>Active</option><option>Inactive</option></select></div>
          <form className="plan-inline-form" onSubmit={addAttribute}><input value={attributeName} onChange={(event) => setAttributeName(event.target.value)} placeholder={`New ${attributeView === "Contact attributes" ? "contact" : "form"} attribute`} /><button className="button button-secondary" type="submit"><Plus size={14} />Add attribute</button></form>
          <div className="tool-list">{filteredAttributes.map((item) => { const key = `${attributeView}:${item}`; return <div className="tool-list-row" key={key}><span><b>{item}</b><small>{attributeView.slice(0, -1)} attribute</small></span><select aria-label={`Attribute type for ${item}`} defaultValue="Text"><option>Text</option><option>Number</option><option>Date</option><option>Boolean</option></select><DemoToggle title={`Active status for ${item}`} initial={attributeStatuses[key] !== false} onChange={(value) => setAttributeStatuses((statuses) => ({ ...statuses, [key]: value }))} /><button className="icon-button" aria-label={`Delete ${item}`} onClick={() => setAttributeLists((lists) => ({ ...lists, [attributeView]: lists[attributeView as AttributeView].filter((value) => value !== item) }))}><Trash2 size={15} /></button></div>; })}</div>
          <button className="button button-primary" onClick={() => notify("Attribute settings saved locally.")}>Save attributes</button>
          {attributes.length >= attributeLimit && <button className="plan-text-button" onClick={onPlans}>Explore paid plans <ChevronDown size={14} /></button>}
        </div>}
        {tab === "Canned messages" && <div className="tool-section">
          <div className="plan-toolbar"><label className="plan-search"><Search size={15} /><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search canned messages by name" /></label></div>
          {filteredCanned.map((item) => <article className="canned-message-card" key={item.id}><div className="tool-list-row"><span><b>{item.name}</b><small>{item.type} · Created by Aanya Kapoor</small><small>{item.content || "No message text"}</small></span><select aria-label={`Message type for ${item.name}`} value={item.type} onChange={(event) => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, type: event.target.value } : entry))}><option>Text</option><option>Image</option><option>Video</option></select><button className="icon-button" aria-label={`${item.favorite ? "Unfavorite" : "Favorite"} ${item.name}`} onClick={() => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, favorite: !entry.favorite } : entry))}>{item.favorite ? "★" : "☆"}</button><button className="icon-button" aria-label={`Delete ${item.name}`} onClick={() => setCanned((items) => items.filter((entry) => entry.id !== item.id))}><Trash2 size={15} /></button></div><details className="canned-message-edit"><summary>Edit message</summary><label>Name<input value={item.name} onChange={(event) => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, name: event.target.value } : entry))} /></label><label>Text or media description<textarea rows={2} value={item.content} onChange={(event) => setCanned((items) => items.map((entry) => entry.id === item.id ? { ...entry, content: event.target.value } : entry))} /></label></details></article>)}
          <form className="plan-card tool-subcard" onSubmit={(event) => { event.preventDefault(); if (messageName.trim()) { setCanned((items) => [{ id: `canned-${Date.now()}`, name: messageName.trim(), type: messageType, content: messageContent, favorite: false }, ...items]); setMessageName(""); setMessageType("Text"); setMessageContent(""); notify("Canned message created in local demo state."); } }}><b>Create canned message</b><label>Name<input required value={messageName} onChange={(event) => setMessageName(event.target.value)} placeholder="Message name" /></label><label>Type<select value={messageType} onChange={(event) => setMessageType(event.target.value)}><option>Text</option><option>Image</option><option>Video</option></select></label><label>Text<textarea rows={3} value={messageContent} onChange={(event) => setMessageContent(event.target.value)} placeholder="Write a reusable demo response..." /></label><small className="plan-muted">Created by Aanya Kapoor · local demo</small><button type="submit" className="button button-secondary"><Plus size={14} />Create message</button></form><DemoNotice>Messages are mock examples and are not sent.</DemoNotice>
        </div>}
        {tab === "Team" && <div className="tool-section">
          <div className="plan-toolbar"><label className="plan-search"><Search size={15} /><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search team members" /></label></div>
          {teamMembers.filter(({ name, email }) => `${name} ${email}`.toLowerCase().includes(toolSearch.toLowerCase())).map(({ name, email }) => <div className="tool-list-row" key={email}><span className="team-avatar">{name.split(" ").map((part) => part[0]).join("")}</span><span><b>{name}</b><small>{email}</small></span><span className="plan-pill">Member</span></div>)}
          <form className="plan-inline-form" onSubmit={(event) => { event.preventDefault(); if (memberEmail.trim()) { const email = memberEmail.trim().toLowerCase(); if (teamMembers.some((member) => member.email === email)) { notify("That email is already on the demo team."); return; } const name = email.split("@")[0].split(/[._-]/).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" "); setTeamMembers((members) => [...members, { name, email }]); notify("Demo team member added locally. No invitation was sent."); setMemberEmail(""); } }}><input type="email" required value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="Add team member by email" /><button className="button button-primary" type="submit"><Plus size={14} />Add team member</button></form>
          <DemoNotice>No invitations or emails are sent.</DemoNotice>
        </div>}
        {tab === "Tags" && <div className="tool-section">
          <div className="plan-toolbar"><label className="plan-search"><Search size={15} /><input value={toolSearch} onChange={(event) => setToolSearch(event.target.value)} placeholder="Search tags by name or category" /></label><select defaultValue="All"><option>All</option><option>Active</option><option>Inactive</option></select></div>
          {filteredTags.map((item) => <div className="tool-list-row tag-row" key={item.name}><span><b>{item.name}</b><small>{item.category}</small></span><DemoToggle title={`Active status for ${item.name}`} initial={item.active} onChange={(value) => setTags((current) => current.map((tag) => tag.name === item.name ? { ...tag, active: value } : tag))} /><DemoToggle title={`Custom journey for ${item.name}`} initial={item.customJourney} onChange={(value) => setTags((current) => current.map((tag) => tag.name === item.name ? { ...tag, customJourney: value } : tag))} /><DemoToggle title={`First message for ${item.name}`} initial={item.firstMessage} onChange={(value) => setTags((current) => current.map((tag) => tag.name === item.name ? { ...tag, firstMessage: value } : tag))} /><button className="icon-button" aria-label={`Delete ${item.name}`} onClick={() => setTags((current) => current.filter((tag) => tag.name !== item.name))}><Trash2 size={15} /></button>{item.firstMessage && <small className="tag-first-message">{item.firstMessageText || "First-message text is not configured."}</small>}</div>)}
          <label>Tag status filter<select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}><option>All</option><option>Active</option><option>Inactive</option></select></label>
          <form className="plan-card tool-subcard" onSubmit={addTag}><b>Create tag</b><div className="plan-field-grid"><label>Tag name<input required value={tagName} onChange={(event) => setTagName(event.target.value)} placeholder="Tag name" /></label><label>Category<input value={tagCategory} onChange={(event) => setTagCategory(event.target.value)} placeholder="Category" /></label></div><DemoToggle title="Custom journey" onChange={setTagCustomJourney} /><DemoToggle title="First message" onChange={setTagFirstMessageEnabled} />{tagFirstMessageEnabled && <label>First message text<input value={tagFirstMessage} onChange={(event) => setTagFirstMessage(event.target.value)} placeholder="Optional message for this tag" /></label>}<button className="button button-primary" type="submit"><Plus size={14} />Create tag</button></form>
          <DemoNotice>Journey and first-message switches only change their visible demo state.</DemoNotice>
        </div>}
        {tab === "Analytics" && <div className="tool-section">
          <DemoNotice>Sample analytics only. No live messages or agent activity are measured.</DemoNotice>
          <div className="analytics-grid"><div className="plan-card"><header className="plan-card-heading"><span><b>Messages per day</b><small>User, assistant, and business messages</small></span><BarChart3 size={18} /></header><div className="sample-chart">{[48, 68, 55, 82, 61, 93, 72].map((height, index) => <div className="chart-day" key={index}><span><i style={{ height: `${height}%` }} /><i style={{ height: `${Math.max(22, height - 20)}%` }} /><i style={{ height: `${Math.max(14, height - 36)}%` }} /></span><small>{weekdays[index]}</small></div>)}</div><div className="chart-legend"><span>User messages</span><span>Assistant</span><span>Business</span></div></div><div className="plan-card"><header className="plan-card-heading"><span><b>Agent activity</b><small>Sample daily outcomes</small></span><Clock3 size={18} /></header><div className="activity-meter"><span>Closed conversations <b>68%</b></span><i><b /></i><span>Team interventions <b>32%</b></span><i className="secondary"><b /></i></div></div></div>
        </div>}
        {tab === "Billing and usage" && <div className="tool-section">
          <DemoNotice>Example plan and usage only. No billing, payment, or entitlement is active.</DemoNotice>
          <div className="plan-usage-card"><span className="plan-usage-icon"><Sparkles size={18} /></span><span><small>Current demo plan</small><b>{paidPlanPreview ? "Paid plan preview" : "Free trial"}</b><small>5 of 14 trial days remaining</small></span><button className="button button-secondary" onClick={onPlans}>Compare plans</button></div>
          <DemoToggle title="Preview paid-plan entitlements" detail="Simulates the paid UI only. No subscription is activated." initial={paidPlanPreview} onChange={setPaidPlanPreview} />
          <div className="plan-card"><b>Example usage</b>{[["AI template samples", `${3 - templateRemaining} of 3 used`], ["Contact attributes", `${attributeLists["Contact attributes"].length} of 5`], ["Form attributes", `${attributeLists["Form attributes"].length} of 5`], ["Test numbers", "0 of 3"]].map(([label, value]) => <div className="tool-list-row" key={label}><span>{label}</span><b>{value}</b></div>)}</div>
          <div className="campaign-launch-actions"><button className="campaign-goal-card" onClick={() => notify("WhatsApp Status publishing is unavailable in this demo.")}><span><MessageCircle size={17} /></span><div><b>Launch WhatsApp Status</b><small>Preview only · Nothing will be published</small></div><ArrowRight className="launch-arrow" size={15} /></button><button className="campaign-goal-card" onClick={() => notify("Ad lead launch is unavailable in this demo.")}><span><Users size={17} /></span><div><b>Launch leads from ads</b><small>Preview only · No leads will be transferred</small></div><ArrowRight className="launch-arrow" size={15} /></button></div>
        </div>}
    </>;
  }
}

export type CampaignSection = "Campaigns" | "Template message" | ToolTab;
const campaignSections: CampaignSection[] = ["Campaigns", "Template message", ...toolTabs];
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
            if (toolTabs.includes(item as ToolTab)) setToolTab(item as ToolTab);
          }}><Icon size={15} /><span>{item}</span>{item === "Campaigns" && <i>{campaigns.length}</i>}</button>;
        })}</div>)}
        <div className="campaign-nav-note"><ShieldCheck size={15} /><span><b>Demo mode</b><small>Changes are local to this browser session.</small></span></div>
      </nav>
      <main className="campaign-workspace-main">
        <div className={section === "Campaigns" ? "campaign-section-content" : "campaign-section-hidden"}><CampaignsView campaigns={campaigns} onCreate={() => onCreate()} onSelectType={onCreate} onTemplate={() => setSection("Template message")} onNavigate={onNavigate} notify={notify} /></div>
        <div className={section === "Template message" ? "campaign-section-content" : "campaign-section-hidden"}><TemplateStudio onBack={() => setSection("Campaigns")} onPlans={onPlans} notify={notify} remaining={templateRemaining} setRemaining={setTemplateRemaining} embedded /></div>
        <div className={toolTabs.includes(section as ToolTab) ? "campaign-section-content" : "campaign-section-hidden"}><WorkspaceTools tab={toolTab} setTab={(tab) => { setToolTab(tab); setSection(tab); }} onPlans={onPlans} notify={notify} templateRemaining={templateRemaining} embedded /></div>
      </main>
    </div>
  </div>;
}
