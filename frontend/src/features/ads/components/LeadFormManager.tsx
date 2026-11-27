"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../../../lib/api";

type FormField = { key: string; label: string; type: "text" | "email" | "phone" | "select" | "date" | "consent"; required: boolean; options?: string[]; mapsTo: string };
type LeadForm = { _id: string; name: string; slug: string; kind: "lead" | "feedback" | "appointment"; active: boolean; fields: FormField[]; createdAt: string };
type Submission = { _id: string; values: Record<string, unknown>; createdAt: string; appointmentAt?: string | null; contactId?: { name?: string; phone?: string; email?: string } };

const starterFields: FormField[] = [
  { key: "name", label: "Name", type: "text", required: true, mapsTo: "name" },
  { key: "phone", label: "Phone number", type: "phone", required: true, mapsTo: "phone" },
  { key: "email", label: "Email", type: "email", required: false, mapsTo: "email" },
  { key: "consent", label: "I agree to receive WhatsApp messages", type: "consent", required: false, mapsTo: "consent" },
];

export function LeadFormManager({ notify }: { notify: (message: string) => void }) {
  const [forms, setForms] = useState<LeadForm[]>([]);
  const [formName, setFormName] = useState("");
  const [kind, setKind] = useState<LeadForm["kind"]>("lead");
  const [fields, setFields] = useState<FormField[]>(starterFields);
  const [rows, setRows] = useState<Record<string, Submission[]>>({});
  const [attributes, setAttributes] = useState<{ key: string; label: string; type: string }[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try { const [result, definitions] = await Promise.all([apiRequest("/api/forms"), apiRequest("/api/contacts/attributes")]); setForms(result.forms); setAttributes(definitions.attributes); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load forms."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  function changeKind(next: LeadForm["kind"]) {
    setKind(next);
    setFields(next === "appointment" ? [...starterFields, { key: "appointment_at", label: "Preferred appointment date and time", type: "date", required: true, mapsTo: "appointmentAt" }] : starterFields);
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { await apiRequest("/api/forms", { method: "POST", body: JSON.stringify({ name: formName, kind, fields }) }); setFormName(""); await refresh(); notify("Form published."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to create form."); }
  }

  async function toggle(form: LeadForm) {
    try { await apiRequest(`/api/forms/${form._id}`, { method: "PATCH", body: JSON.stringify({ active: !form.active }) }); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update form."); }
  }

  async function remove(form: LeadForm) {
    try { await apiRequest(`/api/forms/${form._id}`, { method: "DELETE" }); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to delete form."); }
  }

  async function loadSubmissions(form: LeadForm) {
    try { const result = await apiRequest(`/api/forms/submissions?formId=${encodeURIComponent(form._id)}&limit=50`); setRows((current) => ({ ...current, [form._id]: result.rows })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load form submissions."); }
  }
  function updateField(index: number, patch: Partial<FormField>) { setFields((current) => current.map((field, itemIndex) => itemIndex === index ? { ...field, ...patch } : field)); }

  return <div className="ads-sample-view">
    {error && <div className="notice" role="alert">{error}</div>}
    <form className="plan-card tool-subcard" onSubmit={create}><b>Create a lead, feedback or appointment form</b><label>Form name<input required maxLength={100} value={formName} onChange={(event) => setFormName(event.target.value)} /></label><label>Form type<select value={kind} onChange={(event) => changeKind(event.target.value as LeadForm["kind"])}><option value="lead">Lead capture</option><option value="feedback">Feedback</option><option value="appointment">Appointment request</option></select></label>
      <div className="tool-list">{fields.map((field, index) => <div className="plan-card tool-subcard" key={field.key}><div className="plan-field-grid"><label>Question<input required maxLength={80} value={field.label} onChange={(event) => updateField(index, { label: event.target.value })} /></label><label>Answer type<select value={field.type} onChange={(event) => { const type = event.target.value as FormField["type"]; updateField(index, { type, options: type === "select" ? field.options : [], mapsTo: type === "consent" ? "consent" : type === "date" && kind === "appointment" ? "appointmentAt" : "" }); }}><option value="text">Text</option><option value="email">Email</option><option value="phone">Phone</option><option value="select">Choice list</option><option value="date">Date</option><option value="consent">Consent checkbox</option></select></label></div><div className="plan-field-grid"><label>Save answer to<select value={field.mapsTo} onChange={(event) => updateField(index, { mapsTo: event.target.value })}><option value="">Submission only</option><option value="name">Contact name</option><option value="email">Contact email</option><option value="phone">Contact phone</option>{field.type === "consent" && <option value="consent">WhatsApp consent</option>}{field.type === "date" && kind === "appointment" && <option value="appointmentAt">Requested appointment time</option>}{attributes.map((attribute) => <option value={`attribute:${attribute.key}`} key={attribute.key}>Attribute: {attribute.label} ({attribute.type})</option>)}</select></label><label className="flex items-center gap-2"><input type="checkbox" checked={field.required} onChange={(event) => updateField(index, { required: event.target.checked })} />Required</label></div>{field.type === "select" && <label>Options, one per line<textarea rows={3} value={(field.options || []).join("\n")} onChange={(event) => updateField(index, { options: event.target.value.split("\n").map((item) => item.trim()).filter(Boolean) })} /></label>}<button type="button" className="button button-secondary" disabled={field.mapsTo === "phone" || field.mapsTo === "email" || field.mapsTo === "appointmentAt" || (field.type === "consent" && field.mapsTo === "consent")} onClick={() => setFields((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove question</button></div>)}</div>
      <button className="button button-secondary" type="button" onClick={() => { const key = `field_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`; setFields((current) => [...current, { key, label: `Question ${current.length + 1}`, type: "text", required: false, mapsTo: "" }]); }}>Add question</button><button className="button button-primary" type="submit">Create form</button>
    </form>
    <section className="plan-card tool-subcard"><b>Forms and responses</b>{loading ? <p>Loading forms…</p> : forms.length ? forms.map((form) => <article key={form._id} className="tool-list-row"><span><b>{form.name}</b><small>{form.kind} · {form.active ? "Published" : "Paused"}</small><small><a href={`/forms/${form.slug}`} target="_blank" rel="noreferrer">Open public form</a></small></span><button type="button" className="button button-secondary" onClick={() => void toggle(form)}>{form.active ? "Pause" : "Publish"}</button><button type="button" className="button button-secondary" onClick={() => void loadSubmissions(form)}>View responses</button><button type="button" className="button button-secondary" onClick={() => void remove(form)}>Delete</button>{rows[form._id] && <div className="table-scroll"><table><thead><tr><th>Contact</th><th>Submitted</th><th>Response</th></tr></thead><tbody>{rows[form._id].map((row) => <tr key={row._id}><td>{row.contactId?.name || row.contactId?.phone || row.contactId?.email || "Contact"}</td><td>{new Date(row.createdAt).toLocaleString()}</td><td>{JSON.stringify(row.values)}</td></tr>)}</tbody></table></div>}</article>) : <p>No forms created.</p>}</section>
  </div>;
}
