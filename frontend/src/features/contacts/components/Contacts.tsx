import { ChevronRight, MoreHorizontal, Plus, Search, ShieldCheck, Upload } from "lucide-react";
import type { ConsentFilter, Person } from "../types";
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
  onPageChange: (page: number) => void;
  onAdd: () => void;
  onImport: () => void;
  notify: (message: string) => void;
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
  onConsentFilterChange,
  onPageChange,
  onAdd,
  onImport,
  notify,
}: ContactsProps) {
  const filtersActive = search.trim() !== "" || consentFilter !== "All contacts";

  const firstShown = people.length === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastShown = people.length === 0 ? 0 : firstShown + people.length - 1;

  return (
    <>
      <PageHeading
        title="Contacts"
        detail="Manage customer details and review WhatsApp consent before outreach."
        action={
          <>
            <Action secondary icon={Upload} onClick={onImport}>Import CSV</Action>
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
                      onClick={() => notify("Editing and deleting contacts is not available yet.")}
                    >
                      <MoreHorizontal size={16} />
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
    </>
  );
}
