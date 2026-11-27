"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, ContactRound, FileText, Image as ImageIcon, Plus, RefreshCw, Search, Tag, Trash2, Video, X } from "lucide-react";
import { getTemplates, getConnectedWhatsAppAccounts, createTemplate, deleteTemplate, updateTemplate, uploadTemplateMediaSample, type WhatsAppBusinessAccount } from "@/lib/templateApi";
import type { Template } from "@/types/template";
import { createContactAttribute, createContactTag, fetchContactDefinitions } from "@/features/contacts/services/contactApi";
import type { ContactAttributeDefinition, ContactTagDefinition } from "@/features/contacts/types";
import { WorkspaceRoute } from "@/features/workspace/components/WorkspaceRoute";

type Section = "templates" | "tags" | "attributes";
type ButtonType = "NONE" | "URL" | "PHONE_NUMBER" | "QUICK_REPLY";
type HeaderFormat = "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";
type ButtonDraft = { type: Exclude<ButtonType, "NONE">; text: string; value: string; example?: string[] };

const templateVariables = (text: string) => [...new Set(Array.from(text.matchAll(/\{\{(\d+)\}\}/g), (match) => match[1]))];
const canEditTemplate = (template: Template) => {
  const header = template.components.find((component) => component.type === "HEADER");
  const buttons = template.components.find((component) => component.type === "BUTTONS")?.buttons || [];
  const quickReplies = buttons.every((button) => button.type.toUpperCase() === "QUICK_REPLY");
  const callsToAction = buttons.every((button) => ["URL", "PHONE_NUMBER"].includes(button.type.toUpperCase()));
  const supportedButtons = buttons.length === 0 || (quickReplies && buttons.length <= 3) || (callsToAction && buttons.length <= 2 && buttons.filter((button) => button.type.toUpperCase() === "PHONE_NUMBER").length <= 1);
  return Boolean(template.metaTemplateId) && (!header || !header.format || header.format === "TEXT") && supportedButtons && buttons.every((button) => ["URL", "PHONE_NUMBER", "QUICK_REPLY"].includes(button.type.toUpperCase()));
};

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [accounts, setAccounts] = useState<WhatsAppBusinessAccount[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaSampleName, setMediaSampleName] = useState("");
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [section, setSection] = useState<Section>("templates");
  const [showModal, setShowModal] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState("");
  const [tags, setTags] = useState<ContactTagDefinition[]>([]);
  const [attributes, setAttributes] = useState<ContactAttributeDefinition[]>([]);
  const [tagName, setTagName] = useState("");
  const [attributeLabel, setAttributeLabel] = useState("");
  const [attributeType, setAttributeType] = useState<ContactAttributeDefinition["type"]>("text");
  const [savingField, setSavingField] = useState(false);
  const [form, setForm] = useState({ name: "", language: "en_US", category: "MARKETING", headerFormat: "NONE" as HeaderFormat, header: "", headerHandle: "", body: "", footer: "", buttons: [] as ButtonDraft[] });
  const [variableExamples, setVariableExamples] = useState<Record<string, string>>({});

  useEffect(() => () => { if (mediaPreviewUrl) URL.revokeObjectURL(mediaPreviewUrl); }, [mediaPreviewUrl]);
  useEffect(() => { if (!showModal) { setMediaPreviewUrl(""); setMediaSampleName(""); } }, [showModal]);

  async function loadTemplates(wabaId = selectedWabaId) {
    try {
      setLoading(true);
      setError("");
      const data = await getTemplates(wabaId || undefined);
      setTemplates(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch templates");
    } finally {
      setLoading(false);
    }
  }

  async function loadContactFields() {
    try {
      const data = await fetchContactDefinitions();
      setTags(data.tags);
      setAttributes(data.attributes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch contact fields");
    }
  }

  useEffect(() => {
    let mounted = true;
    getConnectedWhatsAppAccounts().then(async (connectedAccounts) => {
      if (!mounted) return;
      setAccounts(connectedAccounts);
      const initialWabaId = connectedAccounts[0]?.wabaId || "";
      setSelectedWabaId(initialWabaId);
      if (initialWabaId) {
        const data = await getTemplates(initialWabaId);
        if (mounted) setTemplates(data);
      } else if (mounted) {
        setTemplates([]);
        setError("Connect a WhatsApp Business account to manage templates.");
      }
    }).catch((err) => { if (mounted) setError(err instanceof Error ? err.message : "Unable to load WhatsApp accounts."); })
      .finally(() => { if (mounted) setLoading(false); });
    fetchContactDefinitions().then((data) => {
      if (!mounted) return;
      setTags(data.tags);
      setAttributes(data.attributes);
    }).catch((err) => { if (mounted) setError(err instanceof Error ? err.message : "Unable to fetch contact fields"); });
    return () => { mounted = false; };
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setError("");
    setSuccess("");
    try {
      if (!/^[a-z0-9_]{1,512}$/.test(form.name.trim().toLowerCase())) throw new Error("Use lowercase letters, numbers, and underscores in the template name.");
      const bodyVariables = templateVariables(form.body);
      const headerVariables = form.headerFormat === "TEXT" ? templateVariables(form.header) : [];
      if (form.headerFormat !== "NONE" && form.headerFormat !== "TEXT" && !form.headerHandle) throw new Error("Upload a sample file for the media header.");
      if (headerVariables.length > 1) throw new Error("Text headers support at most one variable.");
      for (const [label, variables] of [["body", bodyVariables], ["header", headerVariables]] as const) {
        if (variables.some((variable, index) => variable !== String(index + 1))) throw new Error(`The ${label} variables must be numbered sequentially from {{1}}.`);
        if (variables.some((variable) => !variableExamples[`${label}-${variable}`]?.trim())) throw new Error(`Add an example value for every ${label} variable.`);
      }
      if (form.buttons.length > 3) throw new Error("Add up to three quick reply buttons or two call-to-action buttons.");
      if (form.buttons.some((button) => !button.text.trim() || button.text.trim().length > 25)) throw new Error("Button labels must contain 1 to 25 characters.");
      const quickReplies = form.buttons.every((button) => button.type === "QUICK_REPLY");
      if (form.buttons.length > 0 && !quickReplies && form.buttons.some((button) => button.type === "QUICK_REPLY")) throw new Error("Quick replies cannot be mixed with call-to-action buttons.");
      const callsToAction = form.buttons.filter((button) => button.type !== "QUICK_REPLY");
      if (callsToAction.length > 2 || callsToAction.filter((button) => button.type === "PHONE_NUMBER").length > 1) throw new Error("Use up to two call-to-action buttons with at most one phone button.");
      for (const button of form.buttons) {
        if (button.type === "URL") {
          const trackingUrl = `${window.location.origin}/r/{{1}}`;
          if (!/^https:\/\//i.test(button.value) || (button.value.includes("{{") && button.value !== trackingUrl)) throw new Error(`Use a static HTTPS URL or the tracked URL template ${trackingUrl}.`);
        }
        if (button.type === "PHONE_NUMBER" && !/^\+[1-9]\d{7,14}$/.test(button.value.trim())) throw new Error("Enter each phone number in international format, such as +14155552671.");
      }
      const components: Template["components"] = [];
      if (form.headerFormat === "TEXT" && form.header.trim()) components.push({ type: "HEADER", format: "TEXT", text: form.header.trim(), ...(headerVariables.length ? { example: { header_text: [headerVariables.map((variable) => variableExamples[`header-${variable}`].trim()).join(" ")] } } : {}) });
      if (["IMAGE", "VIDEO", "DOCUMENT"].includes(form.headerFormat)) components.push({ type: "HEADER", format: form.headerFormat, example: { header_handle: [form.headerHandle] } });
      components.push({ type: "BODY", text: form.body.trim(), ...(bodyVariables.length ? { example: { body_text: [bodyVariables.map((variable) => variableExamples[`body-${variable}`].trim())] } } : {}) });
      if (form.footer.trim()) components.push({ type: "FOOTER", text: form.footer.trim() });
      if (form.buttons.length) components.push({ type: "BUTTONS", buttons: form.buttons.map((button) => button.type === "URL" ? { type: "URL", text: button.text.trim(), url: button.value.trim(), ...(button.value.includes("{{1}}") ? { example: button.example?.length ? button.example : [`${window.location.origin}/r/sample-token`] } : {}) } : button.type === "PHONE_NUMBER" ? { type: "PHONE_NUMBER", text: button.text.trim(), phone_number: button.value.trim() } : { type: "QUICK_REPLY", text: button.text.trim() }) });
      if (editingTemplateId) {
        if (!window.confirm("Submit these changes to Meta? The template may be unavailable while Meta reviews it again.")) return;
        await updateTemplate(editingTemplateId, { category: form.category, components });
        setSuccess("Template changes submitted to Meta for review.");
      } else {
        await createTemplate({ name: form.name.toLowerCase().trim(), language: form.language, category: form.category, components, wabaId: selectedWabaId });
        setSuccess("Template submitted successfully.");
      }
      setForm({ name: "", language: "en_US", category: "MARKETING", headerFormat: "NONE", header: "", headerHandle: "", body: "", footer: "", buttons: [] });
      setVariableExamples({});
      setMediaSampleName("");
      setEditingTemplateId("");
      setShowModal(false);
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Template creation failed");
    } finally {
      setCreating(false);
    }
  }

  function openTemplateEditor(template: Template) {
    const header = template.components.find((component) => component.type === "HEADER");
    const body = template.components.find((component) => component.type === "BODY");
    const footer = template.components.find((component) => component.type === "FOOTER");
    const buttons = template.components.find((component) => component.type === "BUTTONS")?.buttons || [];
    setEditingTemplateId(template._id);
    setForm({
      name: template.name,
      language: template.language,
      category: template.category,
      header: header?.text || "",
      headerFormat: header ? "TEXT" : "NONE",
      headerHandle: "",
      body: body?.text || "",
      footer: footer?.text || "",
      buttons: buttons.map((item) => ({ type: item.type.toUpperCase() as Exclude<ButtonType, "NONE">, text: item.text || "", value: item.url || item.phone_number || "", ...(item.example ? { example: item.example } : {}) })),
    });
    const examples: Record<string, string> = {};
    const headerExamples = Array.isArray(header?.example?.header_text) ? header.example.header_text as unknown[] : [];
    templateVariables(header?.text || "").forEach((variable, index) => { examples[`header-${variable}`] = String(headerExamples[index] ?? ""); });
    const bodyExamples = Array.isArray(body?.example?.body_text) && Array.isArray(body.example.body_text[0]) ? body.example.body_text[0] as unknown[] : [];
    templateVariables(body?.text || "").forEach((variable, index) => { examples[`body-${variable}`] = String(bodyExamples[index] ?? ""); });
    setVariableExamples(examples);
    setMediaSampleName("");
    setShowModal(true);
    setError("");
    setMediaPreviewUrl("");
  }

  function openCreateTemplate() {
    setEditingTemplateId("");
    setForm({ name: "", language: "en_US", category: "MARKETING", headerFormat: "NONE", header: "", headerHandle: "", body: "", footer: "", buttons: [] });
    setVariableExamples({});
    setMediaSampleName("");
    setMediaPreviewUrl("");
    setShowModal(true);
  }

  function addTemplateButton(type: Exclude<ButtonType, "NONE">) {
    const quickReply = form.buttons.some((button) => button.type === "QUICK_REPLY");
    const callToAction = form.buttons.some((button) => button.type !== "QUICK_REPLY");
    if ((type === "QUICK_REPLY" && callToAction) || (type !== "QUICK_REPLY" && quickReply)) {
      setError("Quick replies cannot be mixed with call-to-action buttons.");
      return;
    }
    const limit = type === "QUICK_REPLY" ? 3 : 2;
    if (form.buttons.length >= limit || (type === "PHONE_NUMBER" && form.buttons.some((button) => button.type === "PHONE_NUMBER"))) {
      setError(type === "PHONE_NUMBER" ? "A template can contain only one phone button." : `This template supports up to ${limit} buttons of this type.`);
      return;
    }
    setError("");
    setForm((current) => ({ ...current, buttons: [...current.buttons, { type, text: "", value: "" }] }));
  }

  function updateTemplateButton(index: number, patch: Partial<ButtonDraft>) {
    setForm((current) => ({ ...current, buttons: current.buttons.map((button, buttonIndex) => buttonIndex === index ? { ...button, ...patch } : button) }));
  }

  async function uploadHeaderSample(file: File, format: "IMAGE" | "VIDEO" | "DOCUMENT") {
    if (!selectedWabaId) { setError("Select a connected WhatsApp account first."); return; }
    setMediaUploading(true);
    setError("");
    setMediaSampleName("");
    setMediaPreviewUrl("");
    setForm((current) => ({ ...current, headerHandle: "" }));
    const previewUrl = URL.createObjectURL(file);
    try {
      const result = await uploadTemplateMediaSample(file, selectedWabaId, format);
      setForm((current) => ({ ...current, headerHandle: result.data.handle }));
      setMediaSampleName(file.name);
      setMediaPreviewUrl(previewUrl);
    } catch (err) { URL.revokeObjectURL(previewUrl); setError(err instanceof Error ? err.message : "Unable to upload the template media sample."); }
    finally { setMediaUploading(false); }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this WhatsApp template?")) return;
    try {
      setError("");
      await deleteTemplate(id);
      setSuccess("Template deleted.");
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete template");
    }
  }

  async function handleAddTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingField(true);
    setError("");
    try {
      await createContactTag(tagName.trim());
      setTagName("");
      setSuccess("Tag added. It is available in the contact form.");
      await loadContactFields();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add tag");
    } finally {
      setSavingField(false);
    }
  }

  async function handleAddAttribute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingField(true);
    setError("");
    try {
      await createContactAttribute({ label: attributeLabel.trim(), type: attributeType });
      setAttributeLabel("");
      setSuccess("Attribute added. It is available in the contact form.");
      await loadContactFields();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add attribute");
    } finally {
      setSavingField(false);
    }
  }

  const filteredTemplates = templates.filter((template) => template.name.toLowerCase().includes(search.toLowerCase()) && (!categoryFilter || template.category === categoryFilter) && (!statusFilter || template.status === statusFilter));

  return (
    <WorkspaceRoute page="Templates">
    <div className="templates-route">
      <header className="templates-page-heading">
        <div><span className="eyebrow">WORKSPACE</span><h1>Templates</h1><p>Manage WhatsApp message templates and the fields used to organize contacts.</p></div>
        {section === "templates" && <button className="button button-primary template-action-button" onClick={openCreateTemplate}><Plus size={15} />Create template</button>}
      </header>

      {error && <div className="templates-alert error-alert" role="alert">{error}</div>}
      {success && <div className="templates-alert success-alert" role="status"><Check size={15} />{success}<button aria-label="Dismiss" onClick={() => setSuccess("")}><X size={14} /></button></div>}

      <div className="templates-layout">
        <aside className="templates-settings-sidebar">
          <span className="templates-sidebar-label">TEMPLATE LIBRARY</span>
          <button className={`templates-side-link ${section === "templates" ? "active" : ""}`} onClick={() => setSection("templates")}><FileText size={16} />WhatsApp templates</button>
          <span className="templates-sidebar-label contact-fields-label">CONTACT FIELDS</span>
          <button className={`templates-side-link ${section === "tags" ? "active" : ""}`} onClick={() => setSection("tags")}><Tag size={16} />Tags<span className="templates-side-count">{tags.length}</span></button>
          <button className={`templates-side-link ${section === "attributes" ? "active" : ""}`} onClick={() => setSection("attributes")}><ContactRound size={16} />Attributes<span className="templates-side-count">{attributes.length}</span></button>
          <div className="templates-sidebar-note">Tags and attributes you create here are available when adding a contact.</div>
        </aside>

        <main className="templates-main-panel">
          {section === "templates" && <>
            <div className="templates-section-heading"><div><h2>WhatsApp templates</h2><p>Create and manage message templates for your business.</p></div><div className="template-account-controls">{accounts.length > 1 && <label>WhatsApp account<select value={selectedWabaId} onChange={(event) => { setSelectedWabaId(event.target.value); void loadTemplates(event.target.value); }}>{accounts.map((account) => <option key={account.wabaId} value={account.wabaId}>{account.businessName || account.displayPhoneNumber || account.wabaId}</option>)}</select></label>}<button className="button button-secondary template-refresh-button" onClick={() => void loadTemplates()} disabled={loading}><RefreshCw size={14} />Refresh</button></div></div>
            <div className="templates-stats-grid">
              <StatCard title="Total templates" value={templates.length} />
              <StatCard title="Approved" value={templates.filter((template) => template.status === "APPROVED").length} />
              <StatCard title="Pending review" value={templates.filter((template) => template.status === "PENDING" || template.status === "SUBMITTED").length} />
            </div>
            <div className="template-filters"><label className="templates-search"><Search size={16} /><input placeholder="Search templates" value={search} onChange={(event) => setSearch(event.target.value)} /></label><select aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option><option value="MARKETING">Marketing</option><option value="UTILITY">Utility</option><option value="AUTHENTICATION">Authentication</option></select><select aria-label="Filter by approval status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option><option value="APPROVED">Approved</option><option value="PENDING">Pending</option><option value="SUBMITTED">Submitted</option><option value="REJECTED">Rejected</option><option value="PAUSED">Paused</option><option value="DISABLED">Disabled</option></select></div>
            {loading ? <div className="templates-empty">Loading templates…</div> : filteredTemplates.length === 0 ? <div className="templates-empty"><FileText size={24} /><b>No templates found</b><span>Try another search or create a template.</span></div> : <div className="templates-card-grid">
              {filteredTemplates.map((template) => {
                const header = template.components?.find((component) => component.type === "HEADER");
                const body = template.components?.find((component) => component.type === "BODY");
                const footer = template.components?.find((component) => component.type === "FOOTER");
                const buttons = template.components?.find((component) => component.type === "BUTTONS")?.buttons || [];
                const quality = typeof template.qualityScore === "string" ? template.qualityScore : template.qualityScore?.score;
                return <article className="whatsapp-template-card" key={template._id}>
                <header><h3>{template.name}</h3><span className={`template-status ${template.status === "APPROVED" ? "approved" : template.status === "REJECTED" ? "rejected" : "pending"}`}>{template.status}</span></header>
                <div className="template-meta"><span>{template.category}</span><i />{template.language}{quality && <> <i />Quality {quality}</>}</div>
                <div className="template-live-preview">{header?.text && <b>{header.text}</b>}{header?.format && header.format !== "TEXT" && <div className="template-remote-media-preview">{header.format === "IMAGE" ? <ImageIcon size={22} /> : header.format === "VIDEO" ? <Video size={22} /> : <FileText size={22} />}<b>{header.format} header</b><small>Media sample attached</small></div>}<p>{body?.text || "No body content"}</p>{footer?.text && <small>{footer.text}</small>}{buttons.map((button, index) => <span key={`${button.type}-${index}`}>{button.text}</span>)}</div>
                {template.rejectedReason && <p className="template-rejection-reason">{template.rejectedReason}</p>}
                <footer><button className="template-edit-button" disabled={!canEditTemplate(template)} title={canEditTemplate(template) ? "Edit and resubmit this template" : "This template uses components the editor cannot preserve"} onClick={() => openTemplateEditor(template)}>Edit</button><button className="template-delete-button" onClick={() => void handleDelete(template._id)}><Trash2 size={14} />Delete</button></footer>
              </article>;
              })}
            </div>}
          </>}

          {section === "tags" && <>
            <div className="templates-section-heading"><div><h2>Contact tags</h2><p>Create reusable labels to organize and filter your contacts.</p></div><span className="template-section-count">{tags.length} {tags.length === 1 ? "tag" : "tags"}</span></div>
            <form className="contact-field-create-form" onSubmit={handleAddTag}><label htmlFor="template-tag-name">New tag</label><div className="contact-field-create-row"><input id="template-tag-name" required maxLength={50} value={tagName} onChange={(event) => setTagName(event.target.value)} placeholder="For example, VIP or New Lead" /><button className="button button-primary template-action-button" type="submit" disabled={savingField}><Plus size={14} />Add tag</button></div></form>
            <div className="contact-field-results-heading">Your tags <span>{tags.length}</span></div>
            {tags.length ? <div className="contact-tags-grid">{tags.map((tag) => <div className="contact-tag-item" key={tag._id}><span className="contact-tag-dot" />{tag.name}</div>)}</div> : <div className="templates-empty compact-empty"><Tag size={21} /><b>No tags yet</b><span>Add a tag above. It will appear as a choice in Add Contact.</span></div>}
          </>}

          {section === "attributes" && <>
            <div className="templates-section-heading"><div><h2>Contact attributes</h2><p>Define customer details that are specific to your business.</p></div><span className="template-section-count">{attributes.length} {attributes.length === 1 ? "attribute" : "attributes"}</span></div>
            <form className="contact-field-create-form" onSubmit={handleAddAttribute}><label htmlFor="template-attribute-name">New attribute</label><div className="contact-field-create-row attribute-create-row"><input id="template-attribute-name" required maxLength={80} value={attributeLabel} onChange={(event) => setAttributeLabel(event.target.value)} placeholder="For example, Order value" /><select aria-label="Attribute type" value={attributeType} onChange={(event) => setAttributeType(event.target.value as ContactAttributeDefinition["type"])}><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="boolean">Yes / No</option></select><button className="button button-primary template-action-button" type="submit" disabled={savingField}><Plus size={14} />Add attribute</button></div><small>Choose a type to get the right input when entering contact details.</small></form>
            <div className="contact-field-results-heading">Your attributes <span>{attributes.length}</span></div>
            {attributes.length ? <div className="contact-attributes-table"><div className="contact-attributes-table-head"><span>ATTRIBUTE</span><span>TYPE</span></div>{attributes.map((attribute) => <div className="contact-attributes-table-row" key={attribute._id}><span><ContactRound size={15} />{attribute.label}</span><span className="attribute-type-pill">{attribute.type === "boolean" ? "Yes / No" : attribute.type}</span></div>)}</div> : <div className="templates-empty compact-empty"><ContactRound size={21} /><b>No attributes yet</b><span>Add a custom field above. It will appear in the Add Contact form.</span></div>}
          </>}
        </main>
      </div>

      {showModal && <div className="templates-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}><form onSubmit={handleCreate} className="templates-create-modal template-builder-modal">
        <header><div><h2>{editingTemplateId ? "Edit WhatsApp template" : "Create WhatsApp template"}</h2><p>{editingTemplateId ? "Meta will review the updated components." : "Compose the template and submit it to Meta for review."}</p></div><button type="button" className="templates-modal-close" onClick={() => setShowModal(false)} aria-label="Close"><X size={18} /></button></header>
        <label>Template name<input required maxLength={512} disabled={Boolean(editingTemplateId)} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="welcome_message" /></label>
        <div className="templates-modal-fields"><label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option value="MARKETING">Marketing</option><option value="UTILITY">Utility</option><option value="AUTHENTICATION">Authentication</option></select></label><label>Language<select disabled={Boolean(editingTemplateId)} value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })}><option value="en_US">English (US)</option><option value="en_GB">English (UK)</option><option value="hi">Hindi</option></select></label></div>
        <label>Header format<select disabled={Boolean(editingTemplateId)} value={form.headerFormat} onChange={(event) => { setForm({ ...form, headerFormat: event.target.value as HeaderFormat, headerHandle: "", header: "" }); setMediaSampleName(""); }}><option value="NONE">No header</option><option value="TEXT">Text</option><option value="IMAGE">Image</option><option value="VIDEO">Video</option><option value="DOCUMENT">PDF document</option></select></label>
        {form.headerFormat === "TEXT" && <label>Text header<input maxLength={60} value={form.header} onChange={(event) => setForm({ ...form, header: event.target.value })} placeholder="Hello {{1}}" /></label>}
        {form.headerFormat === "TEXT" && templateVariables(form.header).map((variable) => <label key={`header-${variable}`}>Header example for {`{{${variable}}}`}<input required value={variableExamples[`header-${variable}`] || ""} onChange={(event) => setVariableExamples((values) => ({ ...values, [`header-${variable}`]: event.target.value }))} /></label>)}
        {["IMAGE", "VIDEO", "DOCUMENT"].includes(form.headerFormat) && <label>Sample {form.headerFormat.toLowerCase()} file<input type="file" accept={form.headerFormat === "IMAGE" ? "image/jpeg,image/png" : form.headerFormat === "VIDEO" ? "video/mp4" : "application/pdf"} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadHeaderSample(file, form.headerFormat as "IMAGE" | "VIDEO" | "DOCUMENT"); event.currentTarget.value = ""; }} />{mediaUploading ? <small>Uploading sample to Meta…</small> : mediaSampleName ? <small>Uploaded: {mediaSampleName}</small> : <small>Upload one sample file ({form.headerFormat === "IMAGE" ? "5" : "16"} MB max) for Meta review.</small>}</label>}
        <label>Body<textarea required maxLength={1024} rows={5} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} placeholder="Hello {{1}}, your order {{2}} is ready." /></label>
        {templateVariables(form.body).map((variable) => <label key={`body-${variable}`}>Body example for {`{{${variable}}}`}<input required value={variableExamples[`body-${variable}`] || ""} onChange={(event) => setVariableExamples((values) => ({ ...values, [`body-${variable}`]: event.target.value }))} /></label>)}
        <label>Optional footer<input maxLength={60} value={form.footer} onChange={(event) => setForm({ ...form, footer: event.target.value })} placeholder="Reply STOP to opt out" /></label>
        <div className="template-button-builder"><div><b>Buttons</b><span>{form.buttons.length} / {form.buttons.some((button) => button.type === "QUICK_REPLY") ? 3 : 2}</span></div>
          {form.buttons.map((button, index) => <div className="template-button-row" key={`button-${index}`}><label>Type<select value={button.type} disabled={Boolean(editingTemplateId)} onChange={(event) => updateTemplateButton(index, { type: event.target.value as ButtonDraft["type"], value: "" })}><option value="QUICK_REPLY">Quick reply</option><option value="URL">Website URL</option><option value="PHONE_NUMBER">Phone number</option></select></label><label>Button label<input required maxLength={25} value={button.text} onChange={(event) => updateTemplateButton(index, { text: event.target.value })} /></label>{button.type !== "QUICK_REPLY" && <label>{button.type === "URL" ? "HTTPS URL" : "Phone number"}<input required value={button.value} onChange={(event) => updateTemplateButton(index, { value: event.target.value })} placeholder={button.type === "URL" ? `https://example.com or ${typeof window !== "undefined" ? window.location.origin : "https://your-app.example"}/r/{{1}}` : "+14155552671"} />{button.type === "URL" && <small>Use the `/r/{"{{1}}"}` suffix to track clicks in campaigns.</small>}</label>}<button type="button" className="template-delete-button" disabled={Boolean(editingTemplateId)} aria-label={`Remove button ${index + 1}`} onClick={() => setForm((current) => ({ ...current, buttons: current.buttons.filter((_, buttonIndex) => index !== buttonIndex) }))}><Trash2 size={14} /></button></div>)}
          {!editingTemplateId && <div className="template-button-add-actions"><button type="button" className="button button-secondary" onClick={() => addTemplateButton("QUICK_REPLY")} disabled={form.buttons.length >= 3 || form.buttons.some((button) => button.type !== "QUICK_REPLY")}>Add quick reply</button><button type="button" className="button button-secondary" onClick={() => addTemplateButton("URL")} disabled={form.buttons.length >= 2 || form.buttons.some((button) => button.type === "QUICK_REPLY")}>Add URL</button><button type="button" className="button button-secondary" onClick={() => addTemplateButton("PHONE_NUMBER")} disabled={form.buttons.length >= 2 || form.buttons.some((button) => button.type === "QUICK_REPLY" || button.type === "PHONE_NUMBER")}>Add phone</button></div>}
          {editingTemplateId && <small>Existing button types are kept fixed during edits so the submitted component shape remains supported.</small>}
        </div>
        <div className="template-preview-box"><span>PREVIEW</span>{form.headerFormat === "TEXT" && form.header && <b>{form.header.replace(/\{\{(\d+)\}\}/g, (_match, variable: string) => variableExamples[`header-${variable}`] || `{{${variable}}}`)}</b>}{["IMAGE", "VIDEO", "DOCUMENT"].includes(form.headerFormat) && <><b>{form.headerFormat} header{mediaSampleName ? ` · ${mediaSampleName}` : ""}</b>{mediaPreviewUrl && form.headerFormat === "IMAGE" && <img className="template-media-preview" src={mediaPreviewUrl} alt="Uploaded template header sample" />}{mediaPreviewUrl && form.headerFormat === "VIDEO" && <video className="template-media-preview" src={mediaPreviewUrl} controls aria-label="Uploaded template video header sample" />}{mediaPreviewUrl && form.headerFormat === "DOCUMENT" && <a href={mediaPreviewUrl} target="_blank" rel="noreferrer">Preview uploaded PDF sample</a>}</>}<p>{form.body.replace(/\{\{(\d+)\}\}/g, (_match, variable: string) => variableExamples[`body-${variable}`] || `{{${variable}}}`) || "Your message appears here."}</p>{form.footer && <small>{form.footer}</small>}{form.buttons.map((button, index) => <span key={`preview-button-${index}`}>{button.text || "Button"}</span>)}</div>
        <footer><button type="button" className="button button-secondary" onClick={() => { setShowModal(false); setEditingTemplateId(""); }}>Cancel</button><button type="submit" className="button button-primary" disabled={creating || mediaUploading}>{creating ? "Submitting…" : editingTemplateId ? "Submit edits" : "Submit template"}</button></footer>
      </form></div>}
    </div>
    </WorkspaceRoute>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return <article className="templates-stat-card"><span>{title}</span><b>{value}</b></article>;
}
