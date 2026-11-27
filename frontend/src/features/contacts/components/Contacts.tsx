import { ChevronRight, Download, Pencil, Plus, Search, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { ConsentFilter, ContactAttributeDefinition, Person } from "../types";
import { PageHeading, Action, Avatar, Pill } from "../../../components/ui/ui";

type ContactsProps = {
  people: Person[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
  loading: boolean;
  search: string;
  setSearch: (value: string) => void;
  consentFilter: ConsentFilter;
  onConsentFilterChange: (value: ConsentFilter) => void;
  tagFilter: string;
  sourceFilter: string;
  segmentFilter: string;
  attributeFilter: { key: string; value: string };
  attributes: ContactAttributeDefinition[];
  segments: { _id: string; name: string }[];
  tags: string[];
  onTagFilterChange: (value: string) => void;
  onSourceFilterChange: (value: string) => void;
  onSegmentFilterChange: (value: string) => void;
  onAttributeFilterChange: (value: { key: string; value: string }) => void;
  onPageChange: (page: number) => void;
  onAdd: () => void;
  onImport: () => void;
  onExport: () => void;
  notify: (message: string) => void;
  onUpdate: (id: string, patch: { name: string; email: string; segment: string; tags: string[]; attributes: Record<string, unknown> }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onConsent: (id: string, optedIn: boolean) => Promise<void>;
  onAddNote: (id: string, body: string) => Promise<{ body: string; createdAt: string; createdBy?: string }[]>;
  onSuppression: (id: string, list: string, suppressed: boolean) => Promise<string[]>;
};

export function Contacts({
  people,
  total,
  page,
  pages,
  pageSize,
  loading,
  search,
  setSearch,
  consentFilter,
  tagFilter,
  sourceFilter,
  segmentFilter,
  attributeFilter,
  attributes,
  segments,
  tags,
  onTagFilterChange,
  onSourceFilterChange,
  onSegmentFilterChange,
  onAttributeFilterChange,
  onConsentFilterChange,
  onPageChange,
  onAdd,
  onImport,
  onExport,
  notify,
  onUpdate,
  onDelete,
  onConsent,
  onAddNote,
  onSuppression,
}: ContactsProps) {
  const [editing, setEditing] = useState<Person | null>(null);
  const [draft, setDraft] = useState({ name: "", email: "", segment: "", tags: "", attributes: "{}", optedIn: false });
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [suppressionDraft, setSuppressionDraft] = useState("");
  const filtersActive = search.trim() !== "" || consentFilter !== "All contacts" || tagFilter !== "" || sourceFilter !== "" || segmentFilter !== "" || attributeFilter.key !== "";

  const firstShown = people.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastShown = people.length === 0 ? 0 : firstShown + people.length - 1;

  function startEditing(person: Person) {
    setEditing(person);
    setDraft({ name: person.name === "Unnamed contact" ? "" : person.name, email: person.email === "No email" ? "" : person.email, segment: person.segment, tags: person.tags.join(", "), attributes: JSON.stringify(person.attributes || {}, null, 2), optedIn: person.consent });
    setEditError("");
    setNoteDraft("");
    setSuppressionDraft("");
  }

  async function changeSuppression(list: string, suppressed: boolean) {
    if (!editing?.id) return;
    try {
      const suppressionLists = await onSuppression(editing.id, list, suppressed);
      setEditing({ ...editing, suppressionLists, suppressed: suppressionLists.length > 0 });
    } catch (error) { setEditError(error instanceof Error ? error.message : "Could not update suppression list."); }
  }

  async function saveNote() {
    if (!editing?.id || !noteDraft.trim()) return;
    try {
      const notes = await onAddNote(editing.id, noteDraft.trim());
      setEditing({ ...editing, notes });
      setNoteDraft("");
      notify("Note added to contact timeline.");
    } catch (error) { setEditError(error instanceof Error ? error.message : "Could not add note."); }
  }

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing?.id || saving) return;
    try {
      setSaving(true);
      setEditError("");
      const attributes = JSON.parse(draft.attributes);
      if (!attributes || Array.isArray(attributes) || typeof attributes !== "object") throw new Error("Attributes must be a JSON object.");
      await onUpdate(editing.id, { name: draft.name.trim(), email: draft.email.trim(), segment: draft.segment.trim(), tags: [...new Set(draft.tags.split(",").map((tag) => tag.trim()).filter(Boolean))], attributes });
      if (draft.optedIn !== editing.consent) await onConsent(editing.id, draft.optedIn);
      setEditing(null);
      notify("Contact updated.");
    } catch (error) {
      setEditError(error instanceof Error ? error.message : "Could not update contact.");
    } finally { setSaving(false); }
  }

  async function removeContact() {
    if (!editing?.id || !window.confirm(`Delete ${editing.name}? This cannot be undone.`)) return;
    try { await onDelete(editing.id); setEditing(null); notify("Contact deleted."); }
    catch (error) { setEditError(error instanceof Error ? error.message : "Could not delete contact."); }
  }

  return (
    <>
      <PageHeading
        title="Contacts"
        detail="Manage customer details and review WhatsApp consent before outreach."
        action={
          <>
            <Action secondary icon={Upload} onClick={onImport}>Import CSV</Action>
            <Action secondary icon={Download} onClick={onExport}>Export CSV</Action>
            <Action icon={Plus} onClick={onAdd}>Add contact</Action>
          </>
        }
      />

      <section className="panel contacts-panel">
        <div className="contacts-summary">
          <b>{total} <small>{total === 1 ? "contact" : "contacts"}{filtersActive ? " match these filters" : ""}</small></b>
          <span><ShieldCheck size={15} /> Consent is visible on every contact</span>
        </div>

        <div className="list-toolbar">
          <label className="search-box">
            <Search size={15} />
            <input
              placeholder="Search name, phone, or email"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <label className="contact-consent-filter">
            Consent
            <select
              value={consentFilter}
              onChange={(event) => onConsentFilterChange(event.target.value as ConsentFilter)}
            >
              <option>All contacts</option>
              <option>Opted in</option>
              <option>No consent</option>
            </select>
          </label>
          <label className="contact-consent-filter">Tag<select value={tagFilter} onChange={(event) => onTagFilterChange(event.target.value)}><option value="">All tags</option>{tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}</select></label>
          <label className="contact-consent-filter">Source<select value={sourceFilter} onChange={(event) => onSourceFilterChange(event.target.value)}><option value="">All sources</option><option value="manual">Manual</option><option value="csv_import">CSV import</option><option value="bulk_api">Bulk API</option><option value="whatsapp_inbound">WhatsApp</option></select></label>
          <label className="contact-consent-filter">Saved segment<select value={segmentFilter} onChange={(event) => onSegmentFilterChange(event.target.value)}><option value="">All contacts</option>{segments.map((segment) => <option key={segment._id} value={segment._id}>{segment.name}</option>)}</select></label>
          <label className="contact-consent-filter">Attribute<select value={attributeFilter.key} onChange={(event) => onAttributeFilterChange({ key: event.target.value, value: "" })}><option value="">Any attribute</option>{attributes.map((attribute) => <option key={attribute.key} value={attribute.key}>{attribute.label}</option>)}</select></label>
          {attributeFilter.key && <label className="contact-consent-filter">Value<input value={attributeFilter.value} type={attributes.find((item) => item.key === attributeFilter.key)?.type === "number" ? "number" : attributes.find((item) => item.key === attributeFilter.key)?.type === "date" ? "date" : "text"} onChange={(event) => onAttributeFilterChange({ ...attributeFilter, value: event.target.value })} /></label>}
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>NAME</th>
                <th>PHONE</th>
                <th>EMAIL</th>
                <th>SEGMENT</th>
                <th>TAGS</th>
                <th>WHATSAPP CONSENT</th>
                <th />
              </tr>
            </thead>

            <tbody>
              {people.map((person) => (
                <tr key={person.id ?? person.phone}>
                  <td>
                    <span className="table-person">
                      <Avatar person={person} small />
                      <b>{person.name}</b>
                    </span>
                  </td>
                  <td>{person.phone}</td>
                  <td>{person.email}</td>
                  <td><span className="segment">{person.segment}</span></td>
                  <td>{person.tags.length ? person.tags.join(", ") : "—"}</td>
                  <td>
                    <Pill tone={person.suppressed || person.optedOut ? "red" : person.consent ? "green" : "amber"}>
                      {person.suppressed ? "Suppressed" : person.optedOut ? "Opted out" : person.consent ? "Opted in" : "No consent"}
                    </Pill>
                  </td>
                  <td>
                    <button
                      className="icon-button"
                      aria-label={`Actions for ${person.name}`}
                      onClick={() => startEditing(person)}
                    >
                      <Pencil size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {loading && people.length === 0 && (
            <div className="empty-state">Loading contacts...</div>
          )}

          {!loading && people.length === 0 && (
            <div className="empty-state">
              {filtersActive
                ? "No contacts match these filters. Try another search or consent status."
                : "No contacts yet. Add one manually or import a CSV file."}
            </div>
          )}
        </div>

        <div className="pagination">
          Showing {firstShown}-{lastShown} of {total} contacts
          <span>
            <button disabled={loading || page <= 1} onClick={() => onPageChange(page - 1)}>
              Previous
            </button>
            <button disabled={loading || page >= pages} onClick={() => onPageChange(page + 1)}>
              Next <ChevronRight size={13} />
            </button>
          </span>
        </div>
      </section>
      {editing && <div className="modal-shade" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="contact-edit-title">
          <header><div><h2 id="contact-edit-title">Edit contact</h2><p>{editing.phone}</p></div><button className="icon-button" type="button" aria-label="Close" onClick={() => setEditing(null)}><X size={18} /></button></header>
          <form className="form" onSubmit={saveContact}>
            <label>Name<input required maxLength={100} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
            <label>Email<input type="email" maxLength={254} value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></label>
            <label>Segment<input maxLength={50} value={draft.segment} onChange={(event) => setDraft({ ...draft, segment: event.target.value })} /></label>
            <label>Tags (comma separated)<input value={draft.tags} onChange={(event) => setDraft({ ...draft, tags: event.target.value })} /></label>
            <label>Attributes (JSON)<textarea rows={5} value={draft.attributes} onChange={(event) => setDraft({ ...draft, attributes: event.target.value })} /></label>
            <label className="consent"><input type="checkbox" checked={draft.optedIn} onChange={(event) => setDraft({ ...draft, optedIn: event.target.checked })} />Customer has confirmed WhatsApp opt-in</label>
            <section><b>Consent history</b>{editing.consentHistory?.length ? <ul>{[...editing.consentHistory].reverse().map((entry, index) => <li key={`${entry.at}-${index}`}>{entry.status.replaceAll("_", " ")} · {new Date(entry.at).toLocaleString()} · {entry.source}{entry.note ? ` · ${entry.note}` : ""}</li>)}</ul> : <p>No consent history recorded.</p>}</section>
            <section><b>Suppression lists</b>{editing.suppressionLists?.length ? <ul>{editing.suppressionLists.map((list) => <li key={list}>{list} <button type="button" className="link-button" onClick={() => void changeSuppression(list, false)}>Remove</button></li>)}</ul> : <p>Not on a suppression list.</p>}<label>Add to named list<input maxLength={80} value={suppressionDraft} onChange={(event) => setSuppressionDraft(event.target.value)} placeholder="e.g. Do not contact" /></label><button type="button" className="button button-secondary" disabled={!suppressionDraft.trim()} onClick={() => { const list = suppressionDraft.trim(); void changeSuppression(list, true).then(() => setSuppressionDraft("")); }}>Add to list</button></section>
            <section><b>Activity and notes</b>{editing.notes?.length ? <ul>{[...editing.notes].reverse().map((note, index) => <li key={note._id || `${note.createdAt}-${index}`}>{note.body} · {new Date(note.createdAt).toLocaleString()}</li>)}</ul> : <p>No notes yet.</p>}<label>Add note<textarea rows={3} maxLength={2000} value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} /></label><button type="button" className="button button-secondary" disabled={!noteDraft.trim()} onClick={() => void saveNote()}>Add note</button></section>
            {editError && <div className="notice" role="alert">{editError}</div>}
            <div className="modal-actions"><button type="button" className="button button-secondary" onClick={removeContact}><Trash2 size={14} />Delete</button><button type="button" className="button button-secondary" onClick={() => setEditing(null)}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button></div>
          </form>
        </section>
      </div>}
    </>
  );
}
