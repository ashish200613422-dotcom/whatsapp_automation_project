"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Eye, Loader2, Pencil, Plus, Search, Trash2, Users, X } from "lucide-react";
import {
  deleteContactSegment,
  fetchContactSegments,
  fetchContacts,
  fetchSegmentContacts,
  saveContactSegment,
  type ContactSegment,
} from "../services/contactApi";
import type { ContactAttributeDefinition, Person } from "../types";

type Condition = { field: string; operator: string; value: string };
type Preview = { name: string; total: number; contacts: { _id: string; name: string; phone: string }[] };

const defaultCondition: Condition = { field: "optedIn", operator: "equals", value: "true" };

export function ContactSegments({ attributes, notify }: { attributes: ContactAttributeDefinition[]; notify: (message: string) => void }) {
  const [segments, setSegments] = useState<ContactSegment[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState<"static" | "dynamic">("dynamic");
  const [logic, setLogic] = useState<"and" | "or">("and");
  const [conditions, setConditions] = useState<Condition[]>([{ ...defaultCondition }]);
  const [contactIds, setContactIds] = useState<string[]>([]);
  const [selectedContacts, setSelectedContacts] = useState<Record<string, { name: string; phone: string }>>({});
  const [contactSearch, setContactSearch] = useState("");
  const [contactPage, setContactPage] = useState(1);
  const [contactPages, setContactPages] = useState(1);
  const [contactChoices, setContactChoices] = useState<Person[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setSegments(await fetchContactSegments());
  }

  useEffect(() => {
    let mounted = true;
    fetchContactSegments()
      .then((items) => { if (mounted) setSegments(items); })
      .catch((err) => { if (mounted) setError(err instanceof Error ? err.message : "Unable to load segments."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!editing || type !== "static") return;
    let mounted = true;
    const timeout = window.setTimeout(() => {
      setContactsLoading(true);
      fetchContacts({ page: contactPage, limit: 25, search: contactSearch.trim() || undefined })
        .then(({ contacts, pagination }) => {
          if (!mounted) return;
          setContactChoices(contacts);
          setContactPages(Math.max(1, pagination.pages));
        })
        .catch((err) => { if (mounted) setError(err instanceof Error ? err.message : "Unable to find contacts."); })
        .finally(() => { if (mounted) setContactsLoading(false); });
    }, 200);
    return () => { mounted = false; window.clearTimeout(timeout); };
  }, [editing, type, contactPage, contactSearch]);

  function openBuilder(segment?: ContactSegment) {
    setEditingId(segment?._id);
    setName(segment?.name || "");
    setType(segment?.type || "dynamic");
    setLogic(segment?.logic || "and");
    setConditions(segment?.conditions.map((item) => ({ field: item.field, operator: item.operator, value: String(item.value ?? "") })) || [{ ...defaultCondition }]);
    setContactIds(segment?.contactIds || []);
    setSelectedContacts({});
    setContactSearch("");
    setContactPage(1);
    setContactChoices([]);
    setError("");
    setEditing(true);
    if (segment?.type === "static") {
      void fetchSegmentContacts(segment._id).then(({ contacts }) => {
        setSelectedContacts(Object.fromEntries(contacts.map((contact) => [contact._id, { name: contact.name || "Unnamed contact", phone: contact.phone }])));
      }).catch(() => {});
    }
  }

  const isBooleanField = (field: string) => ["optedIn", "optedOut", "suppressed"].includes(field)
    || attributes.some((item) => `attributes.${item.key}` === field && item.type === "boolean");

  const fields = useMemo(() => [
    ["name", "Name"], ["email", "Email"], ["phone", "Phone"], ["segment", "Legacy segment"], ["tags", "Tag"],
    ["optedIn", "Opted in"], ["optedOut", "Opted out"], ["suppressed", "Suppressed"],
    ...attributes.map((item) => [`attributes.${item.key}`, item.label]),
  ], [attributes]);

  function toggleContact(person: Person) {
    if (!person.id) return;
    const alreadySelected = contactIds.includes(person.id);
    setContactIds((current) => alreadySelected ? current.filter((id) => id !== person.id) : [...current, person.id!]);
    setSelectedContacts((current) => {
      if (alreadySelected) {
        const next = { ...current };
        delete next[person.id!];
        return next;
      }
      return { ...current, [person.id!]: { name: person.name, phone: person.phone } };
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    try {
      setSaving(true);
      const normalized = type === "dynamic" ? conditions.map((condition) => ({
        field: condition.field,
        operator: condition.operator,
        value: condition.operator === "exists" ? condition.value === "true"
          : isBooleanField(condition.field) ? condition.value === "true"
          : attributes.find((item) => `attributes.${item.key}` === condition.field)?.type === "number" ? Number(condition.value)
          : condition.value,
      })) : [];
      await saveContactSegment({ id: editingId, name: name.trim(), type, logic, conditions: normalized, contactIds: type === "static" ? contactIds : [] });
      await refresh();
      setEditing(false);
      notify("Segment saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save segment."); }
    finally { setSaving(false); }
  }

  async function showPreview(segment: ContactSegment) {
    try {
      const result = await fetchSegmentContacts(segment._id);
      setPreview({ name: segment.name, total: result.total, contacts: result.contacts.slice(0, 10).map(({ _id, name, phone }) => ({ _id, name, phone })) });
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to preview segment."); }
  }

  async function removeSegment(segment: ContactSegment) {
    if (!window.confirm(`Delete “${segment.name}”? Contacts and campaign history will not be deleted.`)) return;
    try {
      await deleteContactSegment(segment._id);
      await refresh();
      notify("Segment deleted.");
    } catch (err) { notify(err instanceof Error ? err.message : "Unable to delete segment."); }
  }

  const operatorsFor = (field: string) => {
    const definition = attributes.find((item) => `attributes.${item.key}` === field);
    const options = ["equals", "not_equals", "exists"];
    if (!isBooleanField(field)) options.splice(2, 0, "contains");
    if (definition?.type === "number" || definition?.type === "date") options.splice(2, 0, "gt", "gte", "lt", "lte");
    return options;
  };

  return <>
    <section className="panel contact-segments-panel">
      <header className="templates-section-heading">
        <div><span className="eyebrow">AUDIENCE BUILDER</span><h2>Saved segments</h2><p>Maintain reusable static lists or live audiences based on contact data.</p></div>
        <button className="button button-primary" onClick={() => openBuilder()}><Plus size={15} />Create segment</button>
      </header>
      {error && <div className="notice" role="alert">{error}</div>}
      {loading ? <p className="plan-muted">Loading saved segments…</p> : segments.length ? (
        <div className="contact-tags-grid">
          {segments.map((segment) => <article className="contact-tag-item contact-saved-segment" key={segment._id}>
            <Users size={16} /><b>{segment.name}</b><span>{segment.count.toLocaleString()} contacts</span>
            <small className="segment-type-pill">{segment.type || "dynamic"}{segment.type !== "static" ? ` · ${segment.logic || "and"}` : ""}</small>
            <button type="button" className="link-button" onClick={() => void showPreview(segment)}><Eye size={14} />Preview</button>
            <button type="button" className="icon-button" aria-label={`Edit ${segment.name}`} onClick={() => openBuilder(segment)}><Pencil size={14} /></button>
            <button type="button" className="icon-button danger-icon" aria-label={`Delete ${segment.name}`} onClick={() => void removeSegment(segment)}><Trash2 size={14} /></button>
          </article>)}
        </div>
      ) : <div className="segment-empty"><Users size={24} /><b>No saved segments yet</b><span>Create a static contact list or a dynamic audience that updates with contact data.</span></div>}
    </section>

    {editing && <div className="modal-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(false); }}>
      <section className="modal segment-builder-modal" role="dialog" aria-modal="true" aria-labelledby="segment-title">
        <header><div><h2 id="segment-title">{editingId ? "Edit segment" : "Create segment"}</h2><p>Segments stay within your current workspace.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setEditing(false)}><X size={18} /></button></header>
        <form className="form" onSubmit={submit}>
          <label>Segment name<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. VIP customers" /></label>
          <label>Segment type<select value={type} onChange={(event) => setType(event.target.value as "static" | "dynamic")}><option value="dynamic">Dynamic · updates from contact data</option><option value="static">Static · fixed contact membership</option></select></label>
          {type === "dynamic" ? <>
            <label>Match conditions<select value={logic} onChange={(event) => setLogic(event.target.value as "and" | "or")}><option value="and">Match all conditions (AND)</option><option value="or">Match any condition (OR)</option></select></label>
            {conditions.map((condition, index) => {
              const attribute = attributes.find((item) => `attributes.${item.key}` === condition.field);
              const isExists = condition.operator === "exists";
              const inputType = attribute?.type === "number" ? "number" : attribute?.type === "date" ? "date" : "text";
              return <div className="segment-condition-row" key={index}>
                <select aria-label="Field" value={condition.field} onChange={(event) => setConditions((current) => current.map((row, rowIndex) => rowIndex === index ? { field: event.target.value, operator: "equals", value: "" } : row))}>{fields.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                <select aria-label="Operator" value={condition.operator} onChange={(event) => setConditions((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, operator: event.target.value, value: event.target.value === "exists" ? "true" : "" } : row))}>{operatorsFor(condition.field).map((operator) => <option value={operator} key={operator}>{({ equals: "is", not_equals: "is not", contains: "contains", gt: "greater than", gte: "at least", lt: "less than", lte: "at most", exists: "is set" } as Record<string, string>)[operator]}</option>)}</select>
                {isExists || isBooleanField(condition.field) ? <select aria-label="Value" value={condition.value || "true"} onChange={(event) => setConditions((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, value: event.target.value } : row))}><option value="true">Yes</option><option value="false">No</option></select>
                  : <input aria-label="Value" type={inputType} required value={condition.value} onChange={(event) => setConditions((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, value: event.target.value } : row))} placeholder="Enter a value" />}
                <button className="icon-button" type="button" aria-label="Remove condition" disabled={conditions.length === 1} onClick={() => setConditions((current) => current.filter((_, rowIndex) => rowIndex !== index))}><X size={14} /></button>
              </div>;
            })}
            <button className="button button-secondary segment-add-condition" type="button" disabled={conditions.length >= 20} onClick={() => setConditions((current) => [...current, { field: "tags", operator: "contains", value: "" }])}><Plus size={14} />Add condition</button>
            <small className="plan-muted">Tag and custom attribute filters use current contact records. Dynamic membership is evaluated whenever the audience is previewed or used.</small>
          </> : <div className="segment-contact-picker">
            <label>Find contacts<div className="segment-search"><Search size={15} /><input value={contactSearch} onChange={(event) => { setContactSearch(event.target.value); setContactPage(1); }} placeholder="Search name, email or phone" /></div></label>
            <p className="segment-selected-count">{contactIds.length.toLocaleString()} contacts selected</p>
            {Object.keys(selectedContacts).length > 0 && <div className="segment-selected-chips">{Object.entries(selectedContacts).slice(0, 12).map(([id, contact]) => <span key={id}>{contact.name}<button type="button" aria-label={`Remove ${contact.name}`} onClick={() => { setContactIds((current) => current.filter((item) => item !== id)); setSelectedContacts((current) => { const next = { ...current }; delete next[id]; return next; }); }}><X size={11} /></button></span>)}{Object.keys(selectedContacts).length > 12 && <small>+{Object.keys(selectedContacts).length - 12} more</small>}</div>}
            <div className="segment-contact-results" aria-busy={contactsLoading}>
              {contactsLoading ? <span><Loader2 size={16} className="spin" /> Loading contacts…</span> : contactChoices.length ? contactChoices.map((person) => <label className="segment-contact-choice" key={person.id}><input type="checkbox" checked={Boolean(person.id && contactIds.includes(person.id))} onChange={() => toggleContact(person)} /><span><b>{person.name}</b><small>{person.phone}{person.email !== "No email" ? ` · ${person.email}` : ""}</small></span></label>) : <span>No matching contacts.</span>}
            </div>
            <div className="segment-picker-pagination"><button type="button" className="button button-secondary" disabled={contactPage <= 1 || contactsLoading} onClick={() => setContactPage((page) => page - 1)}>Previous</button><span>Page {contactPage} of {contactPages}</span><button type="button" className="button button-secondary" disabled={contactPage >= contactPages || contactsLoading} onClick={() => setContactPage((page) => page + 1)}>Next</button></div>
          </div>}
          {error && <div className="notice" role="alert">{error}</div>}
          <div className="modal-actions"><button className="button button-secondary" type="button" onClick={() => setEditing(false)}>Cancel</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save segment"}</button></div>
        </form>
      </section>
    </div>}

    {preview && <div className="modal-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(null); }}><section className="modal segment-preview-modal" role="dialog" aria-modal="true"><header><div><h2>{preview.name}</h2><p>{preview.total.toLocaleString()} matching contacts</p></div><button className="icon-button" aria-label="Close preview" onClick={() => setPreview(null)}><X size={18} /></button></header><div className="segment-preview-contacts">{preview.contacts.map((contact) => <div key={contact._id}><b>{contact.name || "Unnamed contact"}</b><span>{contact.phone}</span></div>)}</div>{preview.total > preview.contacts.length && <p className="plan-muted">Showing first {preview.contacts.length} contacts.</p>}</section></div>}
  </>;
}
