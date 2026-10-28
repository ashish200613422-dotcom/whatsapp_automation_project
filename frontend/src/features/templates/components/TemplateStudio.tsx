"use client";

import { useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, FileText, Globe2, MessageCircle, Plus, ShieldCheck, Sparkles, Users, X } from "lucide-react";
import { PageHeading } from "../../../components/ui/ui";
import { PlanNotice } from "../../../components/ui/PlanNotice";

const templateTypes = ["Text", "Image", "Video", "Document", "Location", "Carousel"];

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
    <PlanNotice>This is a local preview. Nothing is sent, submitted, or approved.</PlanNotice>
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
          <PlanNotice>Preview only. WhatsApp template approval is not represented.</PlanNotice>
        </div>
      </aside>
    </form>
  </div>;
}
