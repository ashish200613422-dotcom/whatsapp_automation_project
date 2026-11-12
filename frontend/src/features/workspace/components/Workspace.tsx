"use client";

import Automation from "../../automation/components/Automation";

import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  CheckCircle2,
  ContactRound,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquareText,
  MoreHorizontal,
  Plus,
  Settings,
  ShieldCheck,
  Tag,
  Users,
  X,
  Zap,
  Workflow,
  type LucideIcon,
} from "lucide-react";

import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";

import { useRouter } from "next/navigation";

import { Ads } from "../../ads/components/Ads";
import { Agent } from "../../ai-agent/components/Agent";

import {
  Contacts as ContactsView,
} from "../../contacts/components/Contacts";

import { ContactImport } from "../../contacts/components/ContactImport";

import {
  CONTACT_PAGE_SIZE,
  createContact,
  fetchContacts,
  fetchContactDefinitions,
} from "../../contacts/services/contactApi";

import {
  History as HistoryView,
} from "../../history/components/History";

import {
  LiveChat as LiveChatView,
} from "../../inbox/components/LiveChat";

import { FeatureList } from "../../marketing/components/FeatureList";
import { Pricing } from "../../pricing/components/Pricing";

import { CampaignWorkspace } from "../../campaigns/components/CampaignWorkspace";

import type {
  Campaign,
} from "../../campaigns/types";

import {
  getCampaigns,
} from "../../campaigns/services/campaignApi";

import { TemplatesPage } from "../../templates/components/TemplatesPage";
import { Setup } from "../../whatsapp-setup/components/Setup";

import {
  WorkspaceTools,
  type ToolTab,
} from "./WorkspaceTools";

import type {
  ConsentFilter,
  ContactPagination,
  ContactAttributeDefinition,
  ContactTagDefinition,
  Person,
} from "../../contacts/types";
import type { WorkspacePage } from "../types";

import { workspaceRoutes } from "../routes";

// ==========================================
// NAVIGATION
// ==========================================

const nav: {
  label: WorkspacePage;
  icon: LucideIcon;
}[] = [
  { label: "Automation", icon: Workflow },
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Live chat", icon: MessageCircle },
  { label: "History", icon: Clock3 },
  { label: "AI Agent", icon: Bot },
  { label: "Contacts", icon: Users },
  { label: "Campaigns", icon: Zap },
  { label: "Templates", icon: List },
  { label: "Ads Manager", icon: BarChart3 },
  { label: "Settings", icon: Settings },
];

// ==========================================
// REUSABLE COMPONENTS
// ==========================================

function Avatar({
  person,
  small = false,
}: {
  person?: Person;
  small?: boolean;
}) {
  return (
    <span
      className={`avatar ${person?.tone ?? "gold"} ${
        small ? "avatar-small" : ""
      }`}
    >
      {person?.initials ?? "AK"}
    </span>
  );
}

function Button({
  children,
  onClick,
  secondary = false,
  icon: Icon,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  secondary?: boolean;
  icon?: LucideIcon;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`button ${
        secondary ? "button-secondary" : "button-primary"
      }`}
      onClick={onClick}
    >
      {Icon && <Icon size={16} />}
      {children}
    </button>
  );
}

function Pill({
  children,
  tone = "gray",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className={`pill ${tone}`}>
      <i />
      {children}
    </span>
  );
}

function Modal({
  title,
  detail,
  close,
  children,
}: {
  title: string;
  detail: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="modal-shade"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
      >
        <header>
          <div>
            <h2>{title}</h2>
            <p>{detail}</p>
          </div>

          <button
            className="icon-button"
            onClick={close}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        {children}
      </section>
    </div>
  );
}

// ==========================================
// MAIN WORKSPACE
// ==========================================

export default function Workspace({
  page,
}: {
  page: WorkspacePage;
}) {
  const router = useRouter();

  // ----------------------------------------
  // GENERAL UI STATE
  // ----------------------------------------

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [templateFieldSection, setTemplateFieldSection] = useState<"tags" | "attributes" | "all">("all");
  const [toast, setToast] = useState("");

  const [modal, setModal] = useState<"contact" | "import" | null>(null);

  // ----------------------------------------
  // CONTACT STATE
  // ----------------------------------------

  const [people, setPeople] = useState<Person[]>([]);

  const [contactsLoading, setContactsLoading] = useState(false);

  const [contactPage, setContactPage] = useState(1);

  const [contactPagination, setContactPagination] =
    useState<ContactPagination>({
      page: 1,
      limit: CONTACT_PAGE_SIZE,
      total: 0,
      pages: 1,
    });

  const [consentFilter, setConsentFilter] =
    useState<ConsentFilter>("All contacts");

  // Ignores responses from older requests when the user types or pages quickly
  const contactRequestId = useRef(0);

  const [search, setSearch] = useState("");

  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactSegment, setContactSegment] = useState("");
  const [contactTags, setContactTags] = useState<string[]>([]);
  const [contactAttributes, setContactAttributes] = useState<Record<string, unknown>>({});
  const [contactTagDefinitions, setContactTagDefinitions] = useState<ContactTagDefinition[]>([]);
  const [contactAttributeDefinitions, setContactAttributeDefinitions] = useState<ContactAttributeDefinition[]>([]);
  const [contactConsent, setContactConsent] = useState(false);
  const [contactSaving, setContactSaving] = useState(false);
  const [contactError, setContactError] = useState("");

  // ----------------------------------------
  // CAMPAIGN STATE
  // ----------------------------------------

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const [campaignsLoading, setCampaignsLoading] = useState(false);

  // ----------------------------------------
  // OTHER PAGE STATES
  // ----------------------------------------

  const [agentTab, setAgentTab] = useState("Business profile");

  const [adTab, setAdTab] = useState("AI ad agent");

  const [settingsTab, setSettingsTab] =
    useState<ToolTab>("Opt-in management");

  const [templateRemaining, setTemplateRemaining] = useState(3);

  const [whatsappStatus, setWhatsappStatus] = useState<
    "Not connected" | "Pending" | "Connected"
  >("Not connected");

  // ----------------------------------------
  // NOTIFICATION
  // ----------------------------------------

  const notify = useCallback((message: string) => {
    setToast(message);

    window.setTimeout(() => {
      setToast("");
    }, 3600);
  }, []);

  // ----------------------------------------
  // NAVIGATION
  // ----------------------------------------

  function navTo(next: WorkspacePage) {
    router.push(workspaceRoutes[next]);
    setMenuOpen(false);
  }

  // ----------------------------------------
  // FETCH CAMPAIGNS
  // ----------------------------------------

  const refreshCampaigns = useCallback(async () => {
    try {
      setCampaignsLoading(true);

      const data = await getCampaigns();

      setCampaigns(data);
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to load campaigns."
      );
    } finally {
      setCampaignsLoading(false);
    }
  }, [notify]);

  // ----------------------------------------
  // LOAD CAMPAIGNS ON MOUNT
  // ----------------------------------------

  useEffect(() => {
    void refreshCampaigns();
  }, [refreshCampaigns]);

  useEffect(() => {
    if (page !== "Contacts" && page !== "Templates") return;
    void fetchContactDefinitions().then(({ tags, attributes }) => {
      setContactTagDefinitions(tags);
      setContactAttributeDefinitions(attributes);
    }).catch((error) => {
      notify(error instanceof Error ? error.message : "Unable to load contact fields.");
    });
  }, [page, notify]);

  // ----------------------------------------
  // FETCH CONTACTS
  // ----------------------------------------

  const refreshContacts = useCallback(async () => {
    const requestId = contactRequestId.current + 1;
    contactRequestId.current = requestId;

    try {
      setContactsLoading(true);

      const result = await fetchContacts({
        page: contactPage,
        search: debouncedSearch,
        optedIn:
          consentFilter === "All contacts"
            ? undefined
            : consentFilter === "Opted in",
      });

      if (requestId !== contactRequestId.current) {
        return;
      }

      setPeople(result.contacts);
      setContactPagination(result.pagination);
    } catch (error) {
      if (requestId !== contactRequestId.current) {
        return;
      }

      notify(
        error instanceof Error
          ? error.message
          : "Unable to load contacts."
      );
    } finally {
      if (requestId === contactRequestId.current) {
        setContactsLoading(false);
      }
    }
  }, [contactPage, debouncedSearch, consentFilter, notify]);

  // Wait for the user to stop typing before searching
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setContactPage(1);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [search]);

  // Load contacts on the pages that show them
  useEffect(() => {
    if (page !== "Contacts" && page !== "History") {
      return;
    }

    void refreshContacts();
  }, [page, refreshContacts]);

  function changeConsentFilter(value: ConsentFilter) {
    setConsentFilter(value);
    setContactPage(1);
  }

  // After adding or importing, show the newest contacts (first page)
  function reloadContacts() {
    if (contactPage !== 1) {
      setContactPage(1);
    } else {
      void refreshContacts();
    }
  }

  // ----------------------------------------
  // ADD CONTACT
  // ----------------------------------------

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (contactSaving) {
      return;
    }

    try {
      setContactSaving(true);
      setContactError("");

      await createContact({
        name: contactName.trim(),
        phone: contactPhone.trim(),
        email: contactEmail.trim() || undefined,
        segment: contactSegment.trim() || undefined,
        optedIn: contactConsent,
          tags: contactTags,
          attributes: contactAttributes,
      });

      const hadConsent = contactConsent;

      setModal(null);

      setContactName("");
      setContactPhone("");
      setContactEmail("");
      setContactSegment("");
      setContactTags([]);
      setContactAttributes({});
      setContactConsent(false);

      reloadContacts();

      notify(
        hadConsent
          ? "Contact added."
          : "Contact added without consent. Confirm opt-in before outreach."
      );
    } catch (error) {
      setContactError(
        error instanceof Error
          ? error.message
          : "Unable to add the contact."
      );
    } finally {
      setContactSaving(false);
    }
  }

  // ========================================
  // RENDER
  // ========================================

  return (
    <div className="app-shell">

      {/* ==================================
          SIDEBAR
      ================================== */}

      <aside
        className={`sidebar ${
          menuOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <span className="brand-mark">
            <MessageCircle
              size={19}
              fill="currentColor"
            />
          </span>

          loopline

          <button
            className="icon-button mobile-close"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <button
          className="workspace-switch"
          onClick={() =>
            notify("Workspace switching is a demo control.")
          }
        >
          <Avatar small />

          <span>
            <b>Acme Studio</b>
            <small>Free trial workspace</small>
          </span>

          <ChevronDown size={15} />
        </button>

        <div className="nav-caption">
          WORKSPACE
        </div>

        <nav aria-label="Main navigation">
          {nav.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-link ${
                page === label ? "active" : ""
              }`}
              onClick={() => navTo(label)}
            >
              <Icon size={17} />

              <span>{label}</span>

              {label === "Live chat" && (
                <i className="nav-count">4</i>
              )}
            </button>
          ))}
          {page === "Templates" && (
            <div className="nav-submenu" aria-label="Template settings">
              <span className="nav-submenu-caption">CONTACT FIELDS</span>
              <button className={`nav-sub-link ${templateFieldSection === "tags" ? "active" : ""}`} onClick={() => setTemplateFieldSection("tags")}><Tag size={15} /><span>Tags</span></button>
              <button className={`nav-sub-link ${templateFieldSection === "attributes" ? "active" : ""}`} onClick={() => setTemplateFieldSection("attributes")}><ContactRound size={15} /><span>Attributes</span></button>
            </div>
          )}
        </nav>

        <div className="sidebar-bottom">

          <div className="trial-card">
            <span className="trial-icon">
              <Zap size={15} />
            </span>

            <b>Your trial is underway</b>

            <p>
              Explore the workspace and shape your first
              customer journey.
            </p>

            <Button
              secondary
              onClick={() => navTo("Plans & pricing")}
            >
              Explore plans
              <ArrowRight size={14} />
            </Button>

            <div className="trial-meter">
              <i />
            </div>

            <small>5 of 14 days remaining</small>
          </div>

          <button
            className="nav-link"
            onClick={() =>
              notify("Help center is a demo placeholder.")
            }
          >
            <CircleHelp size={17} />
            <span>Help & support</span>
          </button>

          <button
            className="user-row"
            onClick={() => setProfileOpen(!profileOpen)}
          >
            <Avatar />

            <span>
              <b>Aanya Kapoor</b>
              <small>Owner</small>
            </span>

            <MoreHorizontal size={17} />
          </button>

        </div>
      </aside>

      {menuOpen && (
        <button
          className="scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* ==================================
          MAIN COLUMN
      ================================== */}

      <div className="main-column">

        {/* TOPBAR */}

        <header className="topbar">

          <div className="crumb">
            <button
              className="icon-button mobile-open"
              aria-label="Open menu"
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={19} />
            </button>

            <span>Workspace</span>

            <ChevronRight size={14} />

            <b>{page}</b>
          </div>

          <div className="top-actions">

            <button
              className="top-link"
              onClick={() => navTo("Features")}
            >
              Features
            </button>

            <button
              className="top-link top-plans"
              onClick={() => navTo("Plans & pricing")}
            >
              Buy plans
            </button>

            <span className="demo-dot">
              Demo workspace
            </span>

            <button
              className={`connection-pill connection-${whatsappStatus
                .toLowerCase()
                .replace(" ", "-")}`}
              onClick={() => navTo("WhatsApp setup")}
            >
              <i />
              WhatsApp
              <em>{whatsappStatus}</em>
              <ChevronDown size={13} />
            </button>

            <button
              className="icon-button notification"
              aria-label="Notifications"
              onClick={() => notify("You're all caught up.")}
            >
              <Bell size={18} />
              <i />
            </button>

            <div className="profile-wrap">

              <button
                className="profile-button"
                onClick={() => setProfileOpen(!profileOpen)}
              >
                <Avatar small />
                <ChevronDown size={13} />
              </button>

              {profileOpen && (
                <div className="profile-menu">

                  <b>Aanya Kapoor</b>

                  <span>aanya@acmestudio.co</span>

                  <span>Free trial · 5 days remaining</span>

                  <button
                    onClick={() => navTo("Plans & pricing")}
                  >
                    Plan & subscription
                  </button>

                  <button
                    onClick={() => router.push("/login")}
                  >
                    <LogOut size={14} />
                    Sign out
                  </button>

                </div>
              )}

            </div>

          </div>
        </header>

        {/* ==================================
            PAGE CONTENT
        ================================== */}

        <main className="content">

          {page === "Dashboard" && (
            <Dashboard
              onNavigate={navTo}
              notify={notify}
              campaigns={campaigns}
              whatsappStatus={whatsappStatus}
            />
          )}

          {page === "Live chat" && (
            <LiveChatView notify={notify} />
          )}

          {page === "History" && (
            <HistoryView
              search={search}
              setSearch={setSearch}
              people={people}
              notify={notify}
            />
          )}

          {page === "Automation" && (
            <Automation />
          )}

          {page === "AI Agent" && (
            <Agent
              tab={agentTab}
              setTab={setAgentTab}
              notify={notify}
            />
          )}

          {page === "Contacts" && (
            <ContactsView
              people={people}
              total={contactPagination.total}
              page={contactPagination.page}
              pages={contactPagination.pages}
              pageSize={contactPagination.limit}
              loading={contactsLoading}
              search={search}
              setSearch={setSearch}
              consentFilter={consentFilter}
              onConsentFilterChange={changeConsentFilter}
              onPageChange={setContactPage}
              onAdd={() => {
                setContactError("");
                setModal("contact");
              }}
              onImport={() => setModal("import")}
              notify={notify}
            />
          )}

          {/* CAMPAIGNS */}

          {page === "Campaigns" && (
            <>
              {campaignsLoading && campaigns.length === 0 ? (
                <div className="campaign-loading">
                  Loading campaigns...
                </div>
              ) : (
                <CampaignWorkspace
                  campaigns={campaigns}
                  onCampaignsChange={refreshCampaigns}
                  notify={notify}
                />
              )}
            </>
          )}

          {page === "Templates" && (
            <TemplatesPage contactFieldSection={templateFieldSection} />
          )}

          {page === "Ads Manager" && (
            <Ads
              tab={adTab}
              setTab={setAdTab}
              notify={notify}
            />
          )}

          {page === "WhatsApp setup" && (
            <Setup
              notify={notify}
              status={whatsappStatus}
              setStatus={setWhatsappStatus}
            />
          )}

          {page === "Plans & pricing" && (
            <Pricing notify={notify} />
          )}

          {page === "Features" && (
            <FeatureList onNavigate={navTo} />
          )}

          {page === "Settings" && (
            <WorkspaceTools
              tab={settingsTab}
              setTab={setSettingsTab}
              onPlans={() => navTo("Plans & pricing")}
              notify={notify}
              templateRemaining={templateRemaining}
            />
          )}

        </main>

        {/* FOOTER */}

        <footer className="footer">
          <span>
            Loopline <i>/</i> Customer conversations,
            thoughtfully handled.
          </span>

          <span>
            Demo workspace · No messages are sent
          </span>
        </footer>

      </div>

      {/* ==================================
          ADD CONTACT MODAL
      ================================== */}

      {modal === "contact" && (
        <Modal
          title="Add a contact"
          detail="Saved to your workspace. Only message people who have opted in to WhatsApp."
          close={() => setModal(null)}
        >
          <form
            className="form"
            onSubmit={submitContact}
          >

            <label>
              Name

              <input
                required
                value={contactName}
                onChange={(event) =>
                  setContactName(event.target.value)
                }
                placeholder="Customer name"
              />
            </label>

            <label>
              Phone number

              <input
                required
                value={contactPhone}
                onChange={(event) =>
                  setContactPhone(event.target.value)
                }
                placeholder="+91 98765 43210"
              />

              <small>
                Include the country code. Numbers without one use
                your default country code.
              </small>
            </label>

            <label>
              Email address

              <input
                type="email"
                value={contactEmail}
                onChange={(event) =>
                  setContactEmail(event.target.value)
                }
                placeholder="name@example.com"
              />
            </label>

            <label>
              Segment (optional)

              <input
                value={contactSegment}
                onChange={(event) =>
                  setContactSegment(event.target.value)
                }
                placeholder="e.g. Customers"
                maxLength={50}
              />
            </label>

              <label>
                Tags
                {contactTagDefinitions.length > 0 ? (
                  <select multiple value={contactTags} onChange={(event) => setContactTags(Array.from(event.target.selectedOptions, (option) => option.value))}>
                    {contactTagDefinitions.map((tag) => <option key={tag._id} value={tag.name}>{tag.name}</option>)}
                  </select>
                ) : (
                  <span className="plan-muted">Add reusable tags in Templates → Contact fields.</span>
                )}
              </label>

              {contactAttributeDefinitions.map((attribute) => (
                <label key={attribute.key}>
                  {attribute.label}
                  {attribute.type === "boolean" ? (
                    <select value={String(contactAttributes[attribute.key] ?? "")} onChange={(event) => setContactAttributes((current) => ({ ...current, [attribute.key]: event.target.value === "" ? "" : event.target.value === "true" }))}>
                      <option value="">Not set</option><option value="true">Yes</option><option value="false">No</option>
                    </select>
                  ) : (
                    <input type={attribute.type === "number" ? "number" : attribute.type === "date" ? "date" : "text"} value={String(contactAttributes[attribute.key] ?? "")} onChange={(event) => setContactAttributes((current) => ({ ...current, [attribute.key]: attribute.type === "number" && event.target.value !== "" ? Number(event.target.value) : event.target.value }))} />
                  )}
                </label>
              ))}

            <label className="consent">
              <input
                type="checkbox"
                checked={contactConsent}
                onChange={(event) =>
                  setContactConsent(event.target.checked)
                }
              />

              Customer has explicitly opted in to WhatsApp
              messages
            </label>

            {contactError && (
              <div className="notice" role="alert">
                {contactError}
              </div>
            )}

            <div className="modal-actions">

              <button
                type="button"
                className="button button-secondary"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>

              <Button type="submit" disabled={contactSaving}>
                {contactSaving ? "Saving..." : "Save contact"}
              </Button>

            </div>

          </form>
        </Modal>
      )}

      {/* ==================================
          CSV IMPORT MODAL
      ================================== */}

      {modal === "import" && (
        <Modal
          title="Import contacts from CSV"
          detail="Upload a .csv file to add many contacts at once."
          close={() => setModal(null)}
        >
          <ContactImport
            onClose={() => setModal(null)}
            onImported={reloadContacts}
            notify={notify}
          />
        </Modal>
      )}

      {/* ==================================
          TOAST
      ================================== */}

      {toast && (
        <div className="toast" role="status">

          <CheckCircle2 size={17} />

          <span>{toast}</span>

          <button
            aria-label="Dismiss"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </button>

        </div>
      )}

    </div>
  );
}

// ==========================================
// DASHBOARD
// ==========================================

function Dashboard({
  onNavigate,
  notify,
  campaigns,
  whatsappStatus,
}: {
  onNavigate: (page: WorkspacePage) => void;
  notify: (message: string) => void;
  campaigns: Campaign[];
  whatsappStatus: "Not connected" | "Pending" | "Connected";
}) {

  const metrics = [
    ["Messages sent", "12,486", "+18.4%", MessageSquareText],
    ["Customers engaged", "3,204", "+12.8%", Users],
    ["Reply rate", "68.2%", "+4.6%", Activity],
  ] as const;

  return (
    <>
      <div className="demo-data-banner">
        <ShieldCheck size={14} />
        Demo dashboard · Sample metrics and activity are
        illustrative, not live account data.
      </div>

      <div className="page-title dashboard-title">

        <div>
          <div className="eyebrow">
            MONDAY, OCTOBER 19, 2026
          </div>

          <h1>
            Good morning, Aanya <span>✳</span>
          </h1>

          <p>
            Here's what's happening with your customer
            conversations.
          </p>
        </div>

        <div className="title-actions">

          <Button
            secondary
            icon={CalendarDays}
            onClick={() =>
              notify("Date range is a demo control.")
            }
          >
            Last 30 days
            <ChevronDown size={13} />
          </Button>

          <Button
            icon={Plus}
            onClick={() => onNavigate("Campaigns")}
          >
            Create campaign
          </Button>

        </div>
      </div>

      <div className="dashboard-grid">

        <div className="dashboard-main">

          {/* METRICS */}

          <div className="metric-grid">

            {metrics.map(([label, value, change, Icon]) => (
              <article className="metric" key={label}>

                <div>
                  <span>{label}</span>

                  <i>
                    <Icon size={17} />
                  </i>
                </div>

                <strong>{value}</strong>

                <small>
                  <b>{change}</b> vs. previous 30 days
                </small>

                <div className="sparkline">
                  {[24, 42, 31, 56, 47, 66, 53, 84, 71, 94].map(
                    (height, index) => (
                      <i
                        key={index}
                        style={{ height: `${height}%` }}
                      />
                    )
                  )}
                </div>

              </article>
            ))}

          </div>

          {/* PERFORMANCE */}

          <section className="panel performance">

            <header>
              <div>
                <span className="eyebrow">
                  PERFORMANCE
                </span>

                <h2>Conversations over time</h2>
              </div>

              <button
                className="select"
                onClick={() =>
                  notify("Weekly view selected.")
                }
              >
                Weekly
                <ChevronDown size={13} />
              </button>
            </header>

            <div className="chart-total">
              <strong>8,942</strong>
              <span>conversations</span>
              <b>↗ 16.2%</b>
            </div>

            <div className="chart">

              <div className="chart-labels">
                <span>3k</span>
                <span>2k</span>
                <span>1k</span>
                <span>0</span>
              </div>

              <div className="chart-body">

                <div className="gridlines">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>

                <svg
                  viewBox="0 0 700 180"
                  preserveAspectRatio="none"
                  aria-label="Conversation activity trending upward"
                >
                  <defs>
                    <linearGradient
                      id="fill"
                      x1="0"
                      x2="0"
                      y1="0"
                      y2="1"
                    >
                      <stop
                        offset="0"
                        stopColor="#177c59"
                        stopOpacity=".2"
                      />

                      <stop
                        offset="1"
                        stopColor="#177c59"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  <path
                    d="M0 145 C45 136 50 119 90 128 S137 105 174 113 S218 78 255 97 S296 112 338 83 S378 93 419 68 S470 77 505 54 S554 75 588 43 S641 62 700 20 V180 H0Z"
                    fill="url(#fill)"
                  />

                  <path
                    d="M0 145 C45 136 50 119 90 128 S137 105 174 113 S218 78 255 97 S296 112 338 83 S378 93 419 68 S470 77 505 54 S554 75 588 43 S641 62 700 20"
                    fill="none"
                    stroke="#177c59"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />

                </svg>

                <div className="chart-days">
                  <span>Sep 21</span>
                  <span>Sep 26</span>
                  <span>Oct 1</span>
                  <span>Oct 6</span>
                  <span>Oct 11</span>
                  <span>Oct 16</span>
                  <span>Oct 19</span>
                </div>

              </div>
            </div>
          </section>

          {/* RECENT CAMPAIGNS */}

          <section className="panel recent">

            <header>
              <div>
                <span className="eyebrow">
                  CAMPAIGNS
                </span>

                <h2>Recent activity</h2>
              </div>

              <button
                className="link-button"
                onClick={() => onNavigate("Campaigns")}
              >
                View all
                <ArrowRight size={14} />
              </button>
            </header>

            <CampaignTable
              rows={campaigns.slice(0, 3)}
              compact
            />

          </section>

        </div>

        {/* DASHBOARD SIDEBAR */}

        <aside className="dashboard-aside">

          {/* WHATSAPP CONNECTION */}

          <section className="connect-card">

            <div className="connect-top">

              <span className="wa-symbol">
                <MessageCircle size={20} />
              </span>

              <Pill
                tone={
                  whatsappStatus === "Connected"
                    ? "green"
                    : "amber"
                }
              >
                {whatsappStatus}
              </Pill>

            </div>

            <h2>
              {whatsappStatus === "Connected"
                ? "WhatsApp connected"
                : whatsappStatus === "Pending"
                  ? "Setup in progress"
                  : "Connect your WhatsApp"}
            </h2>

            <p>
              {whatsappStatus === "Connected"
                ? "Connected status shown for this local UI demo."
                : "Connect a business number to start managing customer conversations in one place."}
            </p>

            <div className="connect-steps">

              <span>
                {whatsappStatus === "Connected" ? "✓" : "○"}
                {" "}Business profile
              </span>

              <span>
                {whatsappStatus === "Connected" ? "✓" : "○"}
                {" "}Phone number
              </span>

              <span>
                {whatsappStatus === "Connected" ? "✓" : "○"}
                {" "}Message templates
              </span>

            </div>

            <Button
              onClick={() => onNavigate("WhatsApp setup")}
            >
              {whatsappStatus === "Connected"
                ? "View setup"
                : whatsappStatus === "Pending"
                  ? "Continue setup"
                  : "Set up WhatsApp"}

              <ArrowRight size={14} />
            </Button>

            <small>
              <ShieldCheck size={13} />
              Status is a local demo state, not a real
              connection.
            </small>

          </section>

          {/* CHANNEL */}

          <section className="panel channel">

            <header>
              <div>
                <span className="eyebrow">
                  ENGAGEMENT
                </span>

                <h2>By channel</h2>
              </div>

              <button
                className="icon-button"
                onClick={() =>
                  notify("Channel breakdown is sample data.")
                }
              >
                <MoreHorizontal size={17} />
              </button>
            </header>

            <div className="channel-row">

              <div className="donut">
                <div>
                  <b>3,204</b>
                  <small>people</small>
                </div>
              </div>

              <div className="legend">
                <span>
                  <i />
                  WhatsApp
                  <b>72%</b>
                </span>

                <span>
                  <i />
                  Web chat
                  <b>18%</b>
                </span>

                <span>
                  <i />
                  Other
                  <b>10%</b>
                </span>
              </div>

            </div>

          </section>

          {/* TEAM ACTIVITY */}

          <section className="panel activity-panel">

            <header>
              <div>
                <span className="eyebrow">
                  TEAM
                </span>

                <h2>Recent activity</h2>
              </div>

              <button
                className="icon-button"
                onClick={() => onNavigate("History")}
              >
                <ArrowRight size={15} />
              </button>
            </header>

            <ActivityLine
              initials="AK"
              title="Aanya replied to Olivia"
              detail="Everyday Tote enquiry · 2m ago"
            />

            <ActivityLine
              initials="MR"
              title="Maya updated a campaign"
              detail="October product update · 24m ago"
            />

            <ActivityLine
              initials="AI"
              title="Agent answered a question"
              detail="Shipping & returns · 1h ago"
            />

          </section>

        </aside>

      </div>
    </>
  );
}

// ==========================================
// ACTIVITY LINE
// ==========================================

function ActivityLine({
  initials,
  title,
  detail,
}: {
  initials: string;
  title: string;
  detail: string;
}) {
  return (
    <div className="activity-line">

      <span>{initials}</span>

      <div>
        <b>{title}</b>
        <small>{detail}</small>
      </div>

    </div>
  );
}

// ==========================================
// CAMPAIGN TABLE
// ==========================================

function CampaignTable({
  rows,
  compact = false,
}: {
  rows: Campaign[];
  compact?: boolean;
}) {

  const getStatusTone = (
    status: Campaign["status"]
  ) => {
    switch (status) {
      case "scheduled":
        return "blue";

      case "running":
        return "green";

      case "completed":
        return "green";

      case "paused":
        return "amber";

      case "failed":
        return "red";

      default:
        return "gray";
    }
  };

  if (rows.length === 0) {
    return (
      <div className="campaign-empty">
        <h3>No campaigns yet</h3>

        <p>
          Your campaigns will appear here after you create
          them.
        </p>
      </div>
    );
  }

  return (
    <div className="table-scroll">

      <table className={compact ? "compact-table" : ""}>

        <thead>
          <tr>
            <th>CAMPAIGN</th>
            <th>TYPE</th>
            <th>AUDIENCE</th>
            <th>STATUS</th>
            <th>DATE</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => {

            const campaignId = row._id ?? row.id ?? row.name;

            return (
              <tr key={campaignId}>

                <td>
                  <b>{row.name}</b>
                </td>

                <td>
                  {row.type || "WhatsApp"}
                </td>

                <td>
                  {row.recipients?.length ?? 0}
                  {" "}recipients
                </td>

                <td>
                  <Pill tone={getStatusTone(row.status)}>
                    {row.status}
                  </Pill>
                </td>

                <td>
                  {row.createdAt
                    ? new Date(row.createdAt).toLocaleDateString()
                    : "—"}
                </td>

              </tr>
            );
          })}
        </tbody>

      </table>

    </div>
  );
}
