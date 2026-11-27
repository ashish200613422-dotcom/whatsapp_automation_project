"use client";

import Automation from "../../automation/components/Automation";

import {
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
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
import Image from "next/image";
import { io } from "socket.io-client";

import { Ads } from "../../ads/components/Ads";
import { Agent } from "../../ai-agent/components/Agent";

import {
  Contacts as ContactsView,
} from "../../contacts/components/Contacts";

import { ContactImport } from "../../contacts/components/ContactImport";
import { ContactSegments } from "../../contacts/components/ContactSegments";

import {
  CONTACT_PAGE_SIZE,
  createContact,
  updateContact as updateContactApi,
  updateContactConsent as updateContactConsentApi,
  deleteContact as deleteContactApi,
  fetchContacts,
  fetchContactDefinitions,
  fetchContactSegments,
  downloadContactsExport,
  addContactNote,
  setContactSuppression,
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
import { apiRequest } from "../../../lib/api";
import { backendOrigin } from "../../../lib/apiUrl";
import { useAuthenticatedUser } from "../../auth/context/AuthenticatedUserContext";

type InboxNotification = { _id: string; type: string; title: string; body: string; conversationId?: string; readAt?: string | null; createdAt: string };
type NotificationPreferences = { inAppMessages: boolean; inAppAssignments: boolean; emailMessages: boolean; emailAssignments: boolean };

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
  imageUrl,
}: {
  person?: Person;
  small?: boolean;
  imageUrl?: string | null;
}) {
  return (
    <span
      className={`avatar ${person?.tone ?? "gold"} ${
        small ? "avatar-small" : ""
      }`}
    >
      {imageUrl ? <Image src={imageUrl} width={36} height={36} alt="" unoptimized /> : person?.initials ?? "?"}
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
  children,
}: {
  page: WorkspacePage;
  children?: ReactNode;
}) {
  const router = useRouter();
  const { user } = useAuthenticatedUser();
  const userInitials = user?.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
  const userPerson: Person = { initials: userInitials, tone: "gold", name: user?.name || "Account", phone: "", email: user?.email || "", segment: "", consent: false, tags: [] };

  // ----------------------------------------
  // GENERAL UI STATE
  // ----------------------------------------

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<InboxNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>({ inAppMessages: true, inAppAssignments: true, emailMessages: false, emailAssignments: false });
  const [emailNotificationsConfigured, setEmailNotificationsConfigured] = useState(false);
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
  const [contactTagFilter, setContactTagFilter] = useState("");
  const [contactSourceFilter, setContactSourceFilter] = useState("");
  const [contactSegmentFilter, setContactSegmentFilter] = useState("");
  const [contactAttributeFilter, setContactAttributeFilter] = useState({ key: "", value: "" });
  const [savedContactSegments, setSavedContactSegments] = useState<{ _id: string; name: string }[]>([]);
  const [contactSection, setContactSection] = useState<"contacts" | "segments">("contacts");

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

  const [campaignsLoading, setCampaignsLoading] = useState(true);

  // ----------------------------------------
  // OTHER PAGE STATES
  // ----------------------------------------

  const [agentTab, setAgentTab] = useState("Business profile");

  const [adTab, setAdTab] = useState("AI ad agent");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("metaAds") || params.has("metaAdsError")) setAdTab("Leads");
  }, []);

  const [settingsTab, setSettingsTab] =
    useState<ToolTab>("Opt-in management");

  useEffect(() => {
    if (page === "Settings" && new URLSearchParams(window.location.search).get("tab") === "profile") {
      setSettingsTab("My profile");
    }
  }, [page]);

  const templateRemaining = 3;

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

  const refreshNotifications = useCallback(async () => {
    const result = await apiRequest("/api/notifications?limit=20");
    setNotifications(result.notifications || []);
    setUnreadNotifications(result.unread || 0);
  }, []);

  useEffect(() => {
    let mounted = true;
    void refreshNotifications().catch(() => {});
    const socket = io(backendOrigin(), { withCredentials: true, transports: ["websocket", "polling"] });
    socket.on("notification_created", (payload: { notification: InboxNotification }) => {
      if (!mounted || !payload?.notification) return;
      setNotifications((current) => [payload.notification, ...current.filter((item) => item._id !== payload.notification._id)].slice(0, 20));
      setUnreadNotifications((count) => count + 1);
    });
    return () => { mounted = false; socket.disconnect(); };
  }, [refreshNotifications]);

  async function toggleNotifications() {
    const nextOpen = !notificationsOpen;
    setNotificationsOpen(nextOpen);
    if (!nextOpen) return;
    try {
      const [feed, preferenceResult] = await Promise.all([apiRequest("/api/notifications?limit=20"), apiRequest("/api/notifications/preferences")]);
      setNotifications(feed.notifications || []);
      setUnreadNotifications(feed.unread || 0);
      setNotificationPreferences({ inAppMessages: true, inAppAssignments: true, emailMessages: false, emailAssignments: false, ...preferenceResult.preferences });
      setEmailNotificationsConfigured(preferenceResult.emailConfigured === true);
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to load notifications."); }
  }

  async function markNotificationRead(notification: InboxNotification) {
    if (notification.readAt) return;
    try {
      await apiRequest(`/api/notifications/${encodeURIComponent(notification._id)}/read`, { method: "PATCH" });
      setNotifications((items) => items.map((item) => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item));
      setUnreadNotifications((count) => Math.max(0, count - 1));
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to update notification."); }
  }

  async function markAllNotificationsRead() {
    try {
      await apiRequest("/api/notifications/all/read", { method: "PATCH" });
      setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
      setUnreadNotifications(0);
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to update notifications."); }
  }

  async function updateNotificationPreference(key: keyof NotificationPreferences, value: boolean) {
    try {
      const result = await apiRequest("/api/notifications/preferences", { method: "PATCH", body: JSON.stringify({ [key]: value }) });
      setNotificationPreferences((current) => ({ ...current, ...result.preferences }));
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to save notification preference."); }
  }

  // ----------------------------------------
  // NAVIGATION
  // ----------------------------------------

  function navTo(next: WorkspacePage) {
    router.push(workspaceRoutes[next]);
    setMenuOpen(false);
  }

  async function signOut() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // The local session still needs to leave the protected workspace even if
      // the server is temporarily unavailable to clear its cookie.
    } finally {
      router.replace("/login");
    }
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
    let mounted = true;
    apiRequest("/api/whatsapp/accounts").then((result) => {
      if (mounted) setWhatsappStatus(result.accounts?.length ? "Connected" : "Not connected");
    }).catch(() => { if (mounted) setWhatsappStatus("Not connected"); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    getCampaigns().then((data) => { if (mounted) setCampaigns(data); })
      .catch((error) => { if (mounted) notify(error instanceof Error ? error.message : "Unable to load campaigns."); })
      .finally(() => { if (mounted) setCampaignsLoading(false); });
    return () => { mounted = false; };
  }, [notify]);

  useEffect(() => {
    if (page !== "Contacts" && page !== "Templates") return;
    void fetchContactDefinitions().then(({ tags, attributes }) => {
      setContactTagDefinitions(tags);
      setContactAttributeDefinitions(attributes);
    }).catch((error) => {
      notify(error instanceof Error ? error.message : "Unable to load contact fields.");
    });
  }, [page, notify]);

  useEffect(() => {
    if (page !== "Contacts") return;
    void fetchContactSegments().then(setSavedContactSegments).catch((error) => {
      notify(error instanceof Error ? error.message : "Unable to load saved segments.");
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
        tag: contactTagFilter,
        source: contactSourceFilter,
        segmentId: contactSegmentFilter,
        attributeKey: contactAttributeFilter.key,
        attributeValue: contactAttributeFilter.value,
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
  }, [contactPage, debouncedSearch, consentFilter, contactTagFilter, contactSourceFilter, contactSegmentFilter, contactAttributeFilter, notify]);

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
    if (page !== "Contacts") {
      return;
    }
    let mounted = true;
    const requestId = contactRequestId.current + 1;
    contactRequestId.current = requestId;
    fetchContacts({
      page: contactPage,
      search: debouncedSearch,
      optedIn: consentFilter === "All contacts" ? undefined : consentFilter === "Opted in",
      tag: contactTagFilter,
      source: contactSourceFilter,
      segmentId: contactSegmentFilter,
      attributeKey: contactAttributeFilter.key,
      attributeValue: contactAttributeFilter.value,
    }).then((result) => {
      if (!mounted || requestId !== contactRequestId.current) return;
      setPeople(result.contacts);
      setContactPagination(result.pagination);
    }).catch((error) => {
      if (!mounted || requestId !== contactRequestId.current) return;
      notify(error instanceof Error ? error.message : "Unable to load contacts.");
    }).finally(() => {
      if (mounted && requestId === contactRequestId.current) setContactsLoading(false);
    });
    return () => { mounted = false; };
  }, [page, contactPage, debouncedSearch, consentFilter, contactTagFilter, contactSourceFilter, contactSegmentFilter, contactAttributeFilter, notify]);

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
          <Avatar person={userPerson} small imageUrl={user?.profilePicture} />

          <span>
            <b>{user?.name || "Your account"}</b>
            <small>{user?.workspaceRole === "owner" ? "Workspace owner" : "Workspace member"}</small>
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
            <Avatar person={userPerson} imageUrl={user?.profilePicture} />

            <span>
              <b>{user?.name || "Your account"}</b>
              <small>{user?.workspaceRole || "Member"}</small>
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
              {user?.name || user?.email}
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
              aria-expanded={notificationsOpen}
              onClick={() => void toggleNotifications()}
            >
              <Bell size={18} />
              {unreadNotifications > 0 && <i />}
            </button>

            {notificationsOpen && <div className="notification-panel" role="dialog" aria-label="Notifications">
              <header><b>Notifications {unreadNotifications > 0 && <span>({unreadNotifications} unread)</span>}</b><button type="button" className="top-link" disabled={!unreadNotifications} onClick={() => void markAllNotificationsRead()}>Mark all read</button></header>
              <div className="notification-list">{notifications.length ? notifications.map((notification) => <button type="button" key={notification._id} className={`notification-item${notification.readAt ? " is-read" : ""}`} onClick={() => { void markNotificationRead(notification); setNotificationsOpen(false); if (notification.conversationId) { window.dispatchEvent(new CustomEvent("loopline:open-conversation", { detail: notification.conversationId })); router.push(`/inbox?conversation=${encodeURIComponent(notification.conversationId)}`); } }}><b>{notification.title}</b>{notification.body && <span>{notification.body}</span>}<small>{new Date(notification.createdAt).toLocaleString()}</small></button>) : <p>No notifications yet.</p>}</div>
              <div className="notification-preferences"><b>In-app alerts</b><label><input type="checkbox" checked={notificationPreferences.inAppMessages} onChange={(event) => void updateNotificationPreference("inAppMessages", event.target.checked)} />New messages</label><label><input type="checkbox" checked={notificationPreferences.inAppAssignments} onChange={(event) => void updateNotificationPreference("inAppAssignments", event.target.checked)} />Assignments</label><b>Email alerts</b><label><input type="checkbox" checked={notificationPreferences.emailMessages} disabled={!emailNotificationsConfigured} onChange={(event) => void updateNotificationPreference("emailMessages", event.target.checked)} />New messages</label><label><input type="checkbox" checked={notificationPreferences.emailAssignments} disabled={!emailNotificationsConfigured} onChange={(event) => void updateNotificationPreference("emailAssignments", event.target.checked)} />Assignments</label>{!emailNotificationsConfigured && <small>Configure SMTP in the backend to enable email delivery.</small>}</div>
            </div>}

            <div className="profile-wrap">

              <button
                className="profile-button"
                onClick={() => setProfileOpen(!profileOpen)}
              >
                <Avatar person={userPerson} small imageUrl={user?.profilePicture} />
                <ChevronDown size={13} />
              </button>

              {profileOpen && (
                <div className="profile-menu">

                  <b>{user?.name || "Your account"}</b>

                  <span>{user?.email}</span>

                  <span>{user?.workspaceRole || "Workspace member"}</span>

                  <button onClick={() => { setProfileOpen(false); router.push(`${workspaceRoutes.Settings}?tab=profile`); }}>Account profile</button>

                  <button
                    onClick={() => navTo("Plans & pricing")}
                  >
                    Plan & subscription
                  </button>

                  <button
                    onClick={() => void signOut()}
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
              userName={user?.name || ""}
            />
          )}

          {page === "Live chat" && (
            <LiveChatView />
          )}

          {page === "History" && (
            <HistoryView
              search={search}
              setSearch={setSearch}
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
            <div className="contacts-workspace">
              <div className="contacts-section-tabs" role="tablist" aria-label="Contact views">
                <button type="button" role="tab" aria-selected={contactSection === "contacts"} className={contactSection === "contacts" ? "active" : ""} onClick={() => setContactSection("contacts")}>Contacts</button>
                <button type="button" role="tab" aria-selected={contactSection === "segments"} className={contactSection === "segments" ? "active" : ""} onClick={() => setContactSection("segments")}>Segments<span>{savedContactSegments.length}</span></button>
              </div>
            {contactSection === "contacts" ? <ContactsView
              people={people}
              total={contactPagination.total}
              page={contactPagination.page}
              pages={contactPagination.pages}
              pageSize={contactPagination.limit}
              loading={contactsLoading}
              search={search}
              setSearch={setSearch}
              consentFilter={consentFilter}
              tagFilter={contactTagFilter}
              sourceFilter={contactSourceFilter}
              segmentFilter={contactSegmentFilter}
              attributeFilter={contactAttributeFilter}
              attributes={contactAttributeDefinitions}
              segments={savedContactSegments}
              tags={contactTagDefinitions.map((tag) => tag.name)}
              onTagFilterChange={(tag) => { setContactTagFilter(tag); setContactPage(1); }}
              onSourceFilterChange={(source) => { setContactSourceFilter(source); setContactPage(1); }}
              onSegmentFilterChange={(segmentId) => { setContactSegmentFilter(segmentId); setContactPage(1); }}
              onAttributeFilterChange={(attributeFilter) => { setContactAttributeFilter(attributeFilter); setContactPage(1); }}
              onConsentFilterChange={changeConsentFilter}
              onPageChange={setContactPage}
              onAdd={() => {
                setContactError("");
                setModal("contact");
              }}
              onImport={() => setModal("import")}
              onExport={() => void downloadContactsExport().catch((error) => notify(error instanceof Error ? error.message : "Unable to export contacts."))}
              notify={notify}
              onUpdate={async (id, patch) => {
                await updateContactApi(id, patch);
                await refreshContacts();
              }}
              onDelete={async (id) => {
                await deleteContactApi(id);
                await refreshContacts();
              }}
              onConsent={async (id, optedIn) => {
                await updateContactConsentApi(id, { optedIn, source: "manual" });
                await refreshContacts();
              }}
              onAddNote={async (id, body) => {
                const notes = await addContactNote(id, body);
                await refreshContacts();
                return notes;
              }}
              onSuppression={async (id, list, suppressed) => {
                const contact = await setContactSuppression(id, { list, suppressed });
                await refreshContacts();
                return contact.suppressionLists || [];
              }}
            /> : <ContactSegments attributes={contactAttributeDefinitions} notify={notify} />}
            </div>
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
            children ?? <TemplatesPage contactFieldSection={templateFieldSection} />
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
  userName,
}: {
  onNavigate: (page: WorkspacePage) => void;
  notify: (message: string) => void;
  campaigns: Campaign[];
  whatsappStatus: "Not connected" | "Pending" | "Connected";
  userName: string;
}) {
  const [rangeDays, setRangeDays] = useState("30");
  const [dashboardData, setDashboardData] = useState<{
    metrics: { outboundMessages: number; inboundMessages: number; activeConversations: number; optedInContacts: number };
    dailyConversations: { date: string; count: number }[];
  } | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const to = new Date();
    const from = new Date(to.getTime() - (Number(rangeDays) - 1) * 86400000);
    apiRequest(`/api/analytics/dashboard?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`)
      .then((result) => { if (mounted) setDashboardData(result.data); })
      .catch((error) => { if (mounted) notify(error instanceof Error ? error.message : "Unable to load dashboard analytics."); })
      .finally(() => { if (mounted) setAnalyticsLoading(false); });
    return () => { mounted = false; };
  }, [rangeDays, notify]);

  const metrics = [
    ["Outbound messages", dashboardData?.metrics.outboundMessages, MessageSquareText, "Selected date range"],
    ["Active conversations", dashboardData?.metrics.activeConversations, Users, "Selected date range"],
    ["Current opted-in contacts", dashboardData?.metrics.optedInContacts, ShieldCheck, "Current contact state"],
  ] as const;
  const chartValues = dashboardData?.dailyConversations || [];
  const chartMax = Math.max(1, ...chartValues.map((item) => item.count));

  return (
    <>
      <div className="demo-data-banner">
        <ShieldCheck size={14} />
        Live workspace metrics · Computed from saved messages, contacts, conversations, and campaigns.
      </div>

      <div className="page-title dashboard-title">

        <div>
          <div className="eyebrow">WORKSPACE OVERVIEW</div>

          <h1>
            {userName ? `Welcome, ${userName.split(/\s+/)[0]}` : "Customer operations"}
          </h1>

          <p>
            Track recent conversations, messaging, and consented contacts.
          </p>
        </div>

        <div className="title-actions">

          <label className="select dashboard-range">Date range<select value={rangeDays} onChange={(event) => { setAnalyticsLoading(true); setRangeDays(event.target.value); }}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></label>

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

            {metrics.map(([label, value, Icon, detail]) => (
              <article className="metric" key={label}>

                <div>
                  <span>{label}</span>

                  <i>
                    <Icon size={17} />
                  </i>
                </div>

                <strong>{analyticsLoading ? "…" : (value ?? 0).toLocaleString()}</strong>
                <small>{detail}</small>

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

              <span className="select">Daily · UTC</span>
            </header>

            <div className="chart-total">
              <strong>{chartValues.reduce((total, item) => total + item.count, 0).toLocaleString()}</strong>
              <span>conversations</span>
              <small>in the selected range</small>
            </div>

            <div className="chart">

              <div className="chart-labels">
                <span>{chartMax}</span>
                <span>{Math.round(chartMax * 0.66)}</span>
                <span>{Math.round(chartMax * 0.33)}</span>
                <span>0</span>
              </div>

              <div className="chart-body">

                <div className="gridlines">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>

                {analyticsLoading ? <div className="livechat-empty">Loading analytics…</div> : chartValues.length ? <div className="analytics-bars" aria-label="Daily conversations">{chartValues.map((item) => <span key={item.date} title={`${item.date}: ${item.count} conversations`} style={{ height: `${Math.max(3, item.count / chartMax * 100)}%` }} />)}</div> : <div className="livechat-empty">No conversations in this date range.</div>}

                <div className="chart-days">
                  <span>{chartValues[0]?.date || ""}</span>
                  <span>{chartValues[Math.floor(chartValues.length / 2)]?.date || ""}</span>
                  <span>{chartValues.at(-1)?.date || ""}</span>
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
              ? "Your WhatsApp account is connected and ready for customer messaging."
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
              Connection status is based on your saved WhatsApp account.
            </small>

          </section>

          <section className="panel channel">
            <header><div><span className="eyebrow">MESSAGING</span><h2>Message volume</h2></div></header>
            <div className="message-volume">
              <div><span>Inbound</span><b>{analyticsLoading ? "—" : (dashboardData?.metrics.inboundMessages ?? 0).toLocaleString()}</b></div>
              <div><span>Outbound</span><b>{analyticsLoading ? "—" : (dashboardData?.metrics.outboundMessages ?? 0).toLocaleString()}</b></div>
              <small>Messages in the selected date range</small>
            </div>
          </section>

        </aside>

      </div>
    </>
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
