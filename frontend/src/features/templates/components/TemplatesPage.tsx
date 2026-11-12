"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, ContactRound, Hash, Plus, Tag } from "lucide-react";
import { PageHeading, Pill } from "../../../components/ui/ui";
import { createContactAttribute, createContactTag, fetchContactDefinitions } from "../../contacts/services/contactApi";
import type { ContactAttributeDefinition, ContactTagDefinition } from "../../contacts/types";

const templates = [
  { id: "welcome-message", name: "Welcome message", category: "Utility", status: "Approved", updated: "Oct 18, 2026" },
  { id: "product-update", name: "Product update", category: "Marketing", status: "Draft", updated: "Oct 16, 2026" },
  { id: "order-confirmation", name: "Order confirmation", category: "Utility", status: "Approved", updated: "Oct 14, 2026" },
];

export function TemplatesPage({ contactFieldSection = "all" }: { contactFieldSection?: "all" | "tags" | "attributes" }) {
  const [tags, setTags] = useState<ContactTagDefinition[]>([]);
  const [attributes, setAttributes] = useState<ContactAttributeDefinition[]>([]);
  const [tagName, setTagName] = useState("");
  const [attributeLabel, setAttributeLabel] = useState("");
  const [attributeType, setAttributeType] = useState<ContactAttributeDefinition["type"]>("text");
  const [fieldMessage, setFieldMessage] = useState("");

  async function refreshFields() {
    const definitions = await fetchContactDefinitions();
    setTags(definitions.tags);
    setAttributes(definitions.attributes);
  }

  useEffect(() => {
    void refreshFields().catch((error) => setFieldMessage(error instanceof Error ? error.message : "Could not load contact fields."));
  }, []);

  async function addTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await createContactTag(tagName.trim());
      setTagName("");
      setFieldMessage("Tag saved. It is now available in Add Contact.");
      await refreshFields();
    } catch (error) { setFieldMessage(error instanceof Error ? error.message : "Could not save tag."); }
  }

  async function addAttribute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await createContactAttribute({ label: attributeLabel.trim(), type: attributeType });
      setAttributeLabel("");
      setFieldMessage("Attribute saved. It is now available in Add Contact.");
      await refreshFields();
    } catch (error) { setFieldMessage(error instanceof Error ? error.message : "Could not save attribute."); }
  }

  return <>
    <PageHeading title="WhatsApp templates" detail="Review sample templates and create local drafts." action={<Link className="button button-primary" href="/templates/create"><Plus size={15} />Create template</Link>} />
    <section className="panel history-panel">
      <div className="list-toolbar"><b>Template library</b><span>{templates.length} sample templates</span></div>
      {templates.map((template) => <article className="history-row" key={template.id}>
        <div className="template-list-icon"><span>{template.name.slice(0, 1)}</span></div>
        <div><header><b>{template.name}</b><small>{template.category} · Updated {template.updated}</small></header><p>Preview and manage this sample WhatsApp message template.</p><Pill tone={template.status === "Approved" ? "green" : "gray"}>{template.status}</Pill></div>
        <Link className="link-button" href={`/templates/${template.id}`}>View <ArrowRight size={13} /></Link>
      </article>)}
      <p className="plan-muted">Sample data only. No templates are submitted to WhatsApp or Meta.</p>
    </section>
    <section className="contact-field-panel panel">
      <header className="contact-field-heading">
        <div><span className="eyebrow">CONTACT MANAGEMENT</span><h2>{contactFieldSection === "tags" ? "Contact tags" : contactFieldSection === "attributes" ? "Contact attributes" : "Contact fields"}</h2><p>{contactFieldSection === "tags" ? "Create reusable labels for organizing contacts." : contactFieldSection === "attributes" ? "Add custom details that fit your business." : "Set up reusable tags and customer details for your contacts."}</p></div>
        <span className="contact-field-total">{contactFieldSection === "tags" ? `${tags.length} tags` : contactFieldSection === "attributes" ? `${attributes.length} attributes` : `${tags.length + attributes.length} configured`}</span>
      </header>
      {fieldMessage && <div className="contact-field-feedback" role="status"><Check size={15} />{fieldMessage}</div>}
      <div className={`contact-field-grid ${contactFieldSection !== "all" ? "single-field-section" : ""}`}>
        {(contactFieldSection === "all" || contactFieldSection === "tags") && <>
        <article className="contact-definition-card">
          <header className="contact-definition-heading"><span className="contact-definition-icon tag-icon"><Tag size={18} /></span><div><h3>Tags</h3><p>Group contacts by status, interest, or relationship.</p></div><span className="contact-definition-count">{tags.length}</span></header>
          <form className="contact-definition-form" onSubmit={addTag}><label htmlFor="new-contact-tag">Tag name</label><div className="contact-definition-controls"><input id="new-contact-tag" required maxLength={50} value={tagName} onChange={(event) => setTagName(event.target.value)} placeholder="For example, VIP" /><button className="button button-primary" type="submit"><Plus size={15} />Add tag</button></div></form>
          <div className="contact-definition-list" aria-label="Configured tags">{tags.length ? tags.map((tag) => <span className="contact-definition-chip" key={tag._id}><i />{tag.name}</span>) : <div className="contact-definition-empty"><Tag size={17} /><span>No tags yet. Add your first tag above.</span></div>}</div>
        </article>
        </>}
        {(contactFieldSection === "all" || contactFieldSection === "attributes") && <>
        <article className="contact-definition-card">
          <header className="contact-definition-heading"><span className="contact-definition-icon attribute-icon"><ContactRound size={18} /></span><div><h3>Custom attributes</h3><p>Capture details unique to your business and customers.</p></div><span className="contact-definition-count">{attributes.length}</span></header>
          <form className="contact-definition-form" onSubmit={addAttribute}><label htmlFor="new-contact-attribute">Attribute name</label><div className="contact-definition-controls"><input id="new-contact-attribute" required maxLength={80} value={attributeLabel} onChange={(event) => setAttributeLabel(event.target.value)} placeholder="For example, Order value" /><select aria-label="Attribute type" value={attributeType} onChange={(event) => setAttributeType(event.target.value as ContactAttributeDefinition["type"])}><option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="boolean">Yes / No</option></select><button className="button button-primary" type="submit"><Plus size={15} />Add</button></div></form>
          <div className="contact-attribute-list" aria-label="Configured custom attributes">{attributes.length ? attributes.map((attribute) => <div className="contact-attribute-row" key={attribute._id}><span className="contact-attribute-name"><Hash size={14} />{attribute.label}</span><span className="contact-attribute-type">{attribute.type === "boolean" ? "Yes / No" : attribute.type}</span></div>) : <div className="contact-definition-empty"><ContactRound size={17} /><span>No attributes yet. Add a field your team needs.</span></div>}</div>
        </article>
        </>}
      </div>
      <p className="contact-field-footnote">These fields will be available in the contact form and saved to each contact record.</p>
    </section>
  </>;
}
