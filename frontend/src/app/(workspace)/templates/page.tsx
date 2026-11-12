"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, ContactRound, FileText, Plus, RefreshCw, Search, Tag, Trash2, X } from "lucide-react";
import { getTemplates, createTemplate, deleteTemplate } from "@/lib/templateApi";
import type { Template } from "@/types/template";
import { createContactAttribute, createContactTag, fetchContactDefinitions } from "@/features/contacts/services/contactApi";
import type { ContactAttributeDefinition, ContactTagDefinition } from "@/features/contacts/types";

type Section = "templates" | "tags" | "attributes";

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [section, setSection] = useState<Section>("templates");
  const [showModal, setShowModal] = useState(false);
  const [tags, setTags] = useState<ContactTagDefinition[]>([]);
  const [attributes, setAttributes] = useState<ContactAttributeDefinition[]>([]);
  const [tagName, setTagName] = useState("");
  const [attributeLabel, setAttributeLabel] = useState("");
  const [attributeType, setAttributeType] = useState<ContactAttributeDefinition["type"]>("text");
  const [savingField, setSavingField] = useState(false);
  const [form, setForm] = useState({ name: "", language: "en_US", category: "MARKETING", body: "" });

  async function loadTemplates() {
    try {
      setLoading(true);
      setError("");
      const data = await getTemplates();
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
    void loadTemplates();
    void loadContactFields();
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setError("");
    setSuccess("");
    try {
      await createTemplate({
        name: form.name.toLowerCase().trim(),
        language: form.language,
        category: form.category,
        components: [{ type: "BODY", text: form.body }],
      });
      setSuccess("Template submitted successfully.");
      setForm({ name: "", language: "en_US", category: "MARKETING", body: "" });
      setShowModal(false);
      await loadTemplates();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Template creation failed");
    } finally {
      setCreating(false);
    }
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

  const filteredTemplates = templates.filter((template) => template.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="templates-route">
      <header className="templates-page-heading">
        <div><span className="eyebrow">WORKSPACE</span><h1>Templates</h1><p>Manage WhatsApp message templates and the fields used to organize contacts.</p></div>
        {section === "templates" && <button className="button button-primary template-action-button" onClick={() => setShowModal(true)}><Plus size={15} />Create template</button>}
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
            <div className="templates-section-heading"><div><h2>WhatsApp templates</h2><p>Create and manage message templates for your business.</p></div><button className="button button-secondary template-refresh-button" onClick={() => void loadTemplates()} disabled={loading}><RefreshCw size={14} />Refresh</button></div>
            <div className="templates-stats-grid">
              <StatCard title="Total templates" value={templates.length} />
              <StatCard title="Approved" value={templates.filter((template) => template.status === "APPROVED").length} />
              <StatCard title="Pending review" value={templates.filter((template) => template.status === "PENDING" || template.status === "SUBMITTED").length} />
            </div>
            <label className="templates-search"><Search size={16} /><input placeholder="Search templates" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
            {loading ? <div className="templates-empty">Loading templates…</div> : filteredTemplates.length === 0 ? <div className="templates-empty"><FileText size={24} /><b>No templates found</b><span>Try another search or create a template.</span></div> : <div className="templates-card-grid">
              {filteredTemplates.map((template) => <article className="whatsapp-template-card" key={template._id}>
                <header><h3>{template.name}</h3><span className={`template-status ${template.status === "APPROVED" ? "approved" : template.status === "REJECTED" ? "rejected" : "pending"}`}>{template.status}</span></header>
                <div className="template-meta"><span>{template.category}</span><i />{template.language}</div>
                <p className="template-body-preview">{template.components?.find((component) => component.type === "BODY")?.text || "No body content"}</p>
                <footer><button className="template-delete-button" onClick={() => void handleDelete(template._id)}><Trash2 size={14} />Delete</button></footer>
              </article>)}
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

      {showModal && <div className="templates-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}><form onSubmit={handleCreate} className="templates-create-modal">
        <header><div><h2>Create WhatsApp template</h2><p>Submit a message template for your business.</p></div><button type="button" className="templates-modal-close" onClick={() => setShowModal(false)} aria-label="Close"><X size={18} /></button></header>
        <label>Template name<input required maxLength={512} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="welcome_message" /></label>
        <div className="templates-modal-fields"><label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option value="MARKETING">Marketing</option><option value="UTILITY">Utility</option><option value="AUTHENTICATION">Authentication</option></select></label><label>Language<select value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })}><option value="en_US">English (US)</option><option value="en_GB">English (UK)</option><option value="hi">Hindi</option></select></label></div>
        <label>Message body<textarea required maxLength={1024} rows={5} value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} placeholder="Hello! Welcome to our business." /></label>
        <footer><button type="button" className="button button-secondary" onClick={() => setShowModal(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={creating}>{creating ? "Submitting…" : "Submit template"}</button></footer>
      </form></div>}
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return <article className="templates-stat-card"><span>{title}</span><b>{value}</b></article>;
}
