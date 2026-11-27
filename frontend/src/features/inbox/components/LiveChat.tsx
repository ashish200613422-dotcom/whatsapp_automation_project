"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";

import {
  Check,
  CheckCheck,
  Archive,
  Headphones,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  X,
  Wifi,
  WifiOff,
} from "lucide-react";
import Image from "next/image";

import { io, type Socket } from "socket.io-client";
import type { ContactAttributeDefinition, ContactTagDefinition } from "../../contacts/types";

import {
  PageHeading,
  Pill,
  Avatar,
  Action,
} from "../../../components/ui/ui";

import { apiRequest } from "../../../lib/api";
import { apiFetch, backendOrigin } from "../../../lib/apiUrl";

type Conversation = {
  _id: string;
  customerName?: string;
  customerPhone: string;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount?: number;
  status?: "open" | "closed";
  priority?: "low" | "normal" | "high";
  assignedTo?: string | null;
  contactId?: string | null;
  archived?: boolean;
};

type WorkspaceMember = { _id: string; name: string; email: string; workspaceRole: string; memberStatus: string; availability: string };
type CannedResponse = { _id: string; title: string; body: string };
type CustomerProfile = {
  optedIn: boolean; optedOut?: boolean; suppressed?: boolean; tags?: string[];
  attributes?: Record<string, unknown>; email?: string; source?: string;
  campaigns?: { name: string; status: string; recipientStatus: string; createdAt: string; sentAt?: string; deliveredAt?: string; readAt?: string }[];
  timeline?: { id: string; type: string; occurredAt: string; title: string; detail?: string; status?: string }[];
};

type ChatMessage = {
  _id: string;
  conversationId: string;
  sender: "customer" | "business" | "internal";
  messageType?: string;
  text?: string;
  timestamp?: string;
  status?: "received" | "sent" | "delivered" | "read" | "failed";
  authorName?: string;
  media?: { id?: string; mimeType?: string; filename?: string };
};

function formatTime(value?: string) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function getError(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong";
}

export function LiveChat() {
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [activeId, setActiveId] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [query, setQuery] = useState("");
  const [queue, setQueue] = useState<"all" | "open" | "closed" | "unassigned" | "assigned" | "archived">("all");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [attributeFilter, setAttributeFilter] = useState({ key: "", value: "" });
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [contactTags, setContactTags] = useState<ContactTagDefinition[]>([]);
  const [contactAttributes, setContactAttributes] = useState<ContactAttributeDefinition[]>([]);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [cannedResponses, setCannedResponses] = useState<CannedResponse[]>([]);
  const [responseManagerOpen, setResponseManagerOpen] = useState(false);
  const [editingResponseId, setEditingResponseId] = useState("");
  const [responseTitle, setResponseTitle] = useState("");
  const [responseBody, setResponseBody] = useState("");
  const [responseSaving, setResponseSaving] = useState(false);

  const [reply, setReply] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [composerMode, setComposerMode] = useState<"message" | "note">("message");

  const [loading, setLoading] = useState(true);

  const [messagesLoading, setMessagesLoading] = useState(false);

  const [sending, setSending] = useState(false);

  const [socketConnected, setSocketConnected] = useState(false);

  const [error, setError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

  const activeIdRef = useRef("");

  const conversationQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("search", query.trim());
    if (queue === "open" || queue === "closed") params.set("status", queue);
    if (queue === "archived") params.set("archived", "true");
    if (queue === "unassigned") params.set("assignment", "unassigned");
    if (queue === "assigned") params.set("assignment", "assigned");
    if (assigneeFilter) params.set("assigneeId", assigneeFilter);
    if (tagFilter) params.set("tag", tagFilter);
    if (attributeFilter.key && attributeFilter.value) { params.set("attributeKey", attributeFilter.key); params.set("attributeValue", attributeFilter.value); }
    if (dateFrom) params.set("dateFrom", new Date(`${dateFrom}T00:00:00`).toISOString());
    if (dateTo) params.set("dateTo", new Date(`${dateTo}T23:59:59`).toISOString());
    return params.toString();
  }, [query, queue, assigneeFilter, tagFilter, attributeFilter, dateFrom, dateTo]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    const openConversation = (event: Event) => {
      const conversationId = (event as CustomEvent<string>).detail;
      if (typeof conversationId === "string") setActiveId(conversationId);
    };
    window.addEventListener("loopline:open-conversation", openConversation);
    return () => window.removeEventListener("loopline:open-conversation", openConversation);
  }, []);

  // FETCH CONVERSATIONS

  const loadConversations = useCallback(async () => {
    try {
      const result = await apiRequest(`/api/conversations${conversationQuery ? `?${conversationQuery}` : ""}`);

      setConversations(result.data ?? []);

      setError("");

      return result.data ?? [];
    } catch (error) {
      setError(getError(error));

      return [];
    } finally {
      setLoading(false);
    }
  }, [conversationQuery]);

  useEffect(() => {
    let mounted = true;
    Promise.all([apiRequest("/api/team/members"), apiRequest("/api/contacts/tags"), apiRequest("/api/contacts/attributes")]).then(([memberData, tagData, attributeData]) => {
      if (!mounted) return;
      setMembers(memberData.members ?? []);
      setContactTags(tagData.tags ?? []);
      setContactAttributes(attributeData.attributes ?? []);
    }).catch((error) => { if (mounted) console.error("Unable to load inbox filters:", getError(error)); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    apiRequest("/api/canned-responses").then((result) => {
      if (mounted) setCannedResponses(result.data ?? []);
    }).catch((error) => {
      if (mounted) setError(getError(error));
    });
    return () => { mounted = false; };
  }, []);

  // INITIAL LOAD

  useEffect(() => {
    let mounted = true;
    apiRequest(`/api/conversations${conversationQuery ? `?${conversationQuery}` : ""}`).then((result) => {
      if (!mounted) return;
      setConversations(result.data ?? []);
      const requestedConversation = new URLSearchParams(window.location.search).get("conversation");
      if (requestedConversation && (result.data || []).some((conversation: Conversation) => conversation._id === requestedConversation)) setActiveId(requestedConversation);
      setError("");
    }).catch((error) => { if (mounted) setError(getError(error)); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [conversationQuery]);

  // LOAD SELECTED CONVERSATION

  useEffect(() => {
    if (!activeId) return;
    let mounted = true;
    apiRequest(`/api/conversations/${activeId}/messages?page=1&limit=50`).then(async (result) => {
      if (!mounted) return;
      setMessages(result.data?.messages ?? []);
      setError("");
      await apiRequest(`/api/conversations/${activeId}/read`, { method: "PATCH" });
      if (mounted) setConversations((previous) => previous.map((conversation) => conversation._id === activeId ? { ...conversation, unreadCount: 0 } : conversation));
    }).catch((error) => { if (mounted) setError(getError(error)); })
      .finally(() => { if (mounted) setMessagesLoading(false); });
    return () => { mounted = false; };
  }, [activeId]);

  // SOCKET.IO CONNECTION

  useEffect(() => {
    const socket: Socket = io(backendOrigin(), {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      setSocketConnected(true);

      setError("");

      console.log("Socket connected:", socket.id);
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    socket.on("connect_error", (error) => {
      setSocketConnected(false);

      console.error("Socket connection error:", error.message);

      setError(`Live updates: ${error.message}`);
    });

    // RECEIVE NEW MESSAGES

    socket.on(
      "new_message",
      (payload: {
        conversationId: string;
        message: ChatMessage;
      }) => {
        if (payload.conversationId === activeIdRef.current) {
          setMessages((previous) => {
            const exists = previous.some(
              (message) => message._id === payload.message._id
            );

            if (exists) return previous;

            return [...previous, payload.message];
          });

          if (payload.message.sender === "customer") {
            void apiRequest(
              `/api/conversations/${payload.conversationId}/read`,
              {
                method: "PATCH",
              }
            ).catch(console.error);
          }
        }

        void loadConversations();
      }
    );

    // CONVERSATION UPDATED

    socket.on("conversation_updated", () => {
      void loadConversations();
    });

    return () => {
      socket.disconnect();
    };
  }, [loadConversations]);

  // AUTO SCROLL

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // ACTIVE CONVERSATION

  const active = conversations.find(
    (conversation) => conversation._id === activeId
  );

  useEffect(() => {
    if (!active?.contactId) { setCustomerProfile(null); return; }
    setCustomerProfile(null);
    let mounted = true;
    Promise.all([
      apiRequest(`/api/contacts/${encodeURIComponent(active.contactId)}`),
      apiRequest(`/api/contacts/${encodeURIComponent(active.contactId)}/campaigns`),
      apiRequest(`/api/contacts/${encodeURIComponent(active.contactId)}/timeline`),
    ]).then(([contactResult, campaignResult, timelineResult]) => {
      if (mounted) setCustomerProfile({ ...contactResult.contact, campaigns: campaignResult.campaigns ?? [], timeline: timelineResult.events ?? [] });
    }).catch(() => { if (mounted) setCustomerProfile(null); });
    return () => { mounted = false; };
  }, [active?.contactId]);

  // SEARCH

  const visibleConversations = useMemo(() => {
    return conversations.filter((conversation) => {
      const value = `
        ${conversation.customerName ?? ""}
        ${conversation.customerPhone}
        ${conversation.lastMessage ?? ""}
      `.toLowerCase();

      const matchesQuery = value.includes(query.toLowerCase());
      const matchesQueue = queue === "all"
        || (queue === "open" && conversation.status !== "closed")
        || (queue === "closed" && conversation.status === "closed")
        || (queue === "unassigned" && !conversation.assignedTo)
        || (queue === "assigned" && Boolean(conversation.assignedTo));
      return matchesQuery && matchesQueue;
    });
  }, [conversations, query, queue]);


  // SEND MESSAGE

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = reply.trim();

    if ((!text && !(attachment && composerMode === "message")) || !activeId || sending) return;
    if (composerMode === "message" && attachment?.type.startsWith("audio/") && text) {
      setError("Audio messages cannot include a caption. Remove the text to continue.");
      return;
    }

    setSending(true);

    setError("");

    try {
      const isMediaMessage = composerMode === "message" && Boolean(attachment);
      const payload = isMediaMessage ? new FormData() : null;
      if (payload) {
        payload.append("conversationId", activeId);
        payload.append("file", attachment as File);
        if (text) payload.append("caption", text);
      }
      const result = await apiRequest(
        isMediaMessage ? "/api/messages/media" : composerMode === "note" ? "/api/messages/note" : "/api/messages/send",
        { method: "POST", body: payload || JSON.stringify(composerMode === "note" ? { conversationId: activeId, body: text } : { conversationId: activeId, message: text }) }
      );

      const savedMessage: ChatMessage = result.data;

      setMessages((previous) => {
        const exists = previous.some(
          (message) => message._id === savedMessage._id
        );

        if (exists) return previous;

        return [...previous, savedMessage];
      });

      setReply("");
      setAttachment(null);

      await loadConversations();

    } catch (error) {
      setError(getError(error));
    } finally {
      setSending(false);
    }
  }

  async function saveCannedResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (responseSaving) return;
    setResponseSaving(true);
    try {
      const endpoint = editingResponseId ? `/api/canned-responses/${editingResponseId}` : "/api/canned-responses";
      const result = await apiRequest(endpoint, {
        method: editingResponseId ? "PATCH" : "POST",
        body: JSON.stringify({ title: responseTitle, body: responseBody }),
      });
      setCannedResponses((current) => editingResponseId
        ? current.map((item) => item._id === editingResponseId ? result.data : item).sort((a, b) => a.title.localeCompare(b.title))
        : [...current, result.data].sort((a, b) => a.title.localeCompare(b.title)));
      setEditingResponseId(""); setResponseTitle(""); setResponseBody(""); setError("");
    } catch (error) { setError(getError(error)); }
    finally { setResponseSaving(false); }
  }

  function editCannedResponse(response: CannedResponse) {
    setEditingResponseId(response._id); setResponseTitle(response.title); setResponseBody(response.body);
  }

  async function removeCannedResponse(response: CannedResponse) {
    try {
      await apiRequest(`/api/canned-responses/${response._id}`, { method: "DELETE" });
      setCannedResponses((current) => current.filter((item) => item._id !== response._id));
      if (editingResponseId === response._id) { setEditingResponseId(""); setResponseTitle(""); setResponseBody(""); }
    } catch (error) { setError(getError(error)); }
  }

  async function changeConversationStatus() {
    if (!active) return;
    const status = active.status === "closed" ? "open" : "closed";
    try {
      await apiRequest(`/api/conversations/${active._id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setConversations((current) => current.map((item) => item._id === active._id ? { ...item, status } : item));
    } catch (error) { setError(getError(error)); }
  }

  async function archiveActiveConversation() {
    if (!active) return;
    const archived = !active.archived;
    try {
      await apiRequest(`/api/conversations/${active._id}/archive`, { method: "PATCH", body: JSON.stringify({ archived }) });
      if (archived) { setActiveId(""); setMessages([]); }
      await loadConversations();
    } catch (error) { setError(getError(error)); }
  }

  async function assignConversation(assignedTo: string) {
    if (!active) return;
    try {
      const result = await apiRequest(`/api/conversations/${active._id}/assignment`, { method: "PATCH", body: JSON.stringify({ assignedTo: assignedTo || null }) });
      setConversations((current) => current.map((item) => item._id === active._id ? result.data : item));
    } catch (error) { setError(getError(error)); }
  }

  async function changePriority(priority: "low" | "normal" | "high") {
    if (!active) return;
    try {
      const result = await apiRequest(`/api/conversations/${active._id}/priority`, { method: "PATCH", body: JSON.stringify({ priority }) });
      setConversations((current) => current.map((item) => item._id === active._id ? result.data : item));
    } catch (error) { setError(getError(error)); }
  }

  const customerName =
    active?.customerName || active?.customerPhone || "";

  const selectedPerson = active
    ? {
        initials: getInitials(customerName),
        tone: "blue",
      }
    : undefined;

  return (
    <>
      <PageHeading
        title="Live chat"
        detail="Manage real WhatsApp customer conversations."
        action={
          <Pill tone={socketConnected ? "green" : "amber"}>
            {socketConnected
              ? "Live updates connected"
              : "Connecting..."}
          </Pill>
        }
      />

      {error && (
        <div className="livechat-error" role="alert">
          {error}
        </div>
      )}

      <section className="panel chat-layout livechat-real">

        {/* LEFT SIDEBAR */}

        <aside className="chat-sidebar">

          <header>
            <div>
              <h2>Inbox</h2>

              <small>
                {conversations.length} conversations
              </small>
            </div>

            {socketConnected ? (
              <Wifi size={16} />
            ) : (
              <WifiOff size={16} />
            )}
          </header>

          {/* SEARCH */}

          <label className="search-box">
            <Search size={15} />

            <input
              placeholder="Search conversations"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          <div className="chat-filters">
            {(["all", "open", "closed", "unassigned", "assigned", "archived"] as const).map((filter) => <button key={filter} className={queue === filter ? "filter-active" : ""} onClick={() => setQueue(filter)}>{filter[0].toUpperCase() + filter.slice(1)}{filter === "all" && <b>{conversations.length}</b>}</button>)}
          </div>

          <div className="chat-filter-controls">
            <label>Assignee<select value={assigneeFilter} onChange={(event) => setAssigneeFilter(event.target.value)}><option value="">Any member</option>{members.filter((member) => member.memberStatus === "active").map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label>
            <label>Tag<select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}><option value="">Any tag</option>{contactTags.map((tag) => <option key={tag._id} value={tag.name}>{tag.name}</option>)}</select></label>
            <label>Attribute<select value={attributeFilter.key} onChange={(event) => setAttributeFilter({ key: event.target.value, value: "" })}><option value="">Any attribute</option>{contactAttributes.map((attribute) => <option key={attribute.key} value={attribute.key}>{attribute.label}</option>)}</select></label>
            {attributeFilter.key && <label>Equals<input type={contactAttributes.find((item) => item.key === attributeFilter.key)?.type === "number" ? "number" : contactAttributes.find((item) => item.key === attributeFilter.key)?.type === "date" ? "date" : "text"} value={attributeFilter.value} onChange={(event) => setAttributeFilter((current) => ({ ...current, value: event.target.value }))} /></label>}
            <label>From<input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
            <label>To<input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
          </div>

          {/* CONVERSATION LIST */}

          <div className="chat-people">

            {loading ? (
              <p className="livechat-empty">
                Loading conversations...
              </p>
            ) : visibleConversations.length === 0 ? (
              <p className="livechat-empty">
                No conversations yet.
                Incoming WhatsApp messages will appear here.
              </p>
            ) : (
              visibleConversations.map((conversation) => {
                const name =
                  conversation.customerName ||
                  conversation.customerPhone;

                return (
                  <button
                    key={conversation._id}
                    className={`chat-person ${
                      activeId === conversation._id
                        ? "chat-person-active"
                        : ""
                    }`}
                    onClick={() => {
                      if (activeId === conversation._id) return;
                      setActiveId(conversation._id);
                      setCustomerProfile(null);
                      setMessages([]);
                      setMessagesLoading(true);
                      setReply("");
                    }}
                  >
                    <Avatar
                      person={{
                        initials: getInitials(name),
                        tone: "blue",
                      }}
                    />

                    <span>
                      <b>{name}</b>

                      <small>
                        {conversation.lastMessage ||
                          "No messages yet"}
                      </small>

                      <em>
                        {formatTime(
                          conversation.lastMessageAt
                        )}
                      </em>

                      {!!conversation.unreadCount && (
                        <i className="chat-topic">
                          {conversation.unreadCount} unread
                        </i>
                      )}
                    </span>
                  </button>
                );
              })
            )}

          </div>
        </aside>

        {/* CHAT WINDOW */}

        <section className="chat-thread">

          <header>
            <div className="thread-person">

              <Avatar person={selectedPerson} />

              <span>
                <b>
                  {customerName || "Select a conversation"}
                </b>

                <small>
                  <i />
                  WhatsApp · {active?.customerPhone || "Customer inbox"}
                </small>
              </span>
            </div>

            <div className="thread-actions">

              <Action secondary onClick={() => void changeConversationStatus()} disabled={!active}>
                {active?.status === "closed" ? <RotateCcw size={15} /> : <Check size={15} />}
                {active?.status === "closed" ? "Reopen" : "Close"}
              </Action>

              <button className="icon-button" aria-label={active?.archived ? "Restore conversation" : "Archive conversation"} disabled={!active} onClick={() => void archiveActiveConversation()}><Archive size={16} /></button>

              <label className="thread-assignee"><Headphones size={15} /><select aria-label="Assign conversation" value={active?.assignedTo || ""} disabled={!active} onChange={(event) => void assignConversation(event.target.value)}><option value="">Unassigned</option>{members.filter((member) => member.memberStatus !== "revoked").map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label>
              <label className="thread-priority">Priority<select aria-label="Conversation priority" disabled={!active} value={active?.priority || "normal"} onChange={(event) => void changePriority(event.target.value as "low" | "normal" | "high")}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label>

            </div>
          </header>

          {active && (
            <div className="thread-note">
              WhatsApp conversation · {active.status || "open"}
            </div>
          )}

          {/* MESSAGES */}

          <div className="messages">

            {!active ? (
              <div className="livechat-empty livechat-center">
                Choose a conversation to view messages.
              </div>
            ) : messagesLoading ? (
              <div className="livechat-empty">
                Loading messages...
              </div>
            ) : messages.length === 0 ? (
              <div className="livechat-empty livechat-center">
                No messages in this conversation yet.
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message._id}
                  className={`bubble ${message.sender === "business" ? "outgoing" : ""} ${message.sender === "internal" ? "internal-note" : ""}`}
                >
                  {message.sender === "internal" && <b className="internal-note-author">Internal note · {message.authorName || "Team member"}</b>}
                  {message.media?.id && <MediaAttachment messageId={message._id} media={message.media} />}
                  {message.text ||
                    `[${message.messageType || "message"}]`}

                  <small>
                    {formatTime(message.timestamp)}

                    {message.sender === "business" &&
                      (message.status === "read" ? (
                        <CheckCheck size={12} />
                      ) : (
                        <Check size={12} />
                      ))}
                  </small>
                </div>
              ))
            )}

            <div ref={bottomRef} />

          </div>

          {responseManagerOpen && <section className="canned-response-manager" aria-label="Manage saved replies">
            <header><b>Saved replies</b><button type="button" className="link-button" onClick={() => { setResponseManagerOpen(false); setEditingResponseId(""); setResponseTitle(""); setResponseBody(""); }}>Close</button></header>
            <form onSubmit={saveCannedResponse}>
              <input aria-label="Saved reply title" placeholder="Title" maxLength={80} required value={responseTitle} onChange={(event) => setResponseTitle(event.target.value)} />
              <textarea aria-label="Saved reply text" placeholder="Reply text" maxLength={2000} required value={responseBody} onChange={(event) => setResponseBody(event.target.value)} />
              <button className="button button-primary" disabled={responseSaving}>{responseSaving ? "Saving…" : editingResponseId ? "Update reply" : "Save reply"}</button>
            </form>
            <ul>{cannedResponses.map((response) => <li key={response._id}><div><b>{response.title}</b><span>{response.body}</span></div><button type="button" className="link-button" onClick={() => editCannedResponse(response)}>Edit</button><button type="button" className="link-button" onClick={() => void removeCannedResponse(response)}>Delete</button></li>)}</ul>
          </section>}

          {/* MESSAGE COMPOSER */}

          <form
            className="composer"
            onSubmit={sendMessage}
          >
            <div>
              <div className="composer-modes" role="group" aria-label="Composer mode">
                <button type="button" aria-pressed={composerMode === "message"} className={composerMode === "message" ? "composer-mode-active" : ""} onClick={() => setComposerMode("message")}>WhatsApp message</button>
                <button type="button" aria-pressed={composerMode === "note"} className={composerMode === "note" ? "composer-mode-active" : ""} onClick={() => { setComposerMode("note"); setAttachment(null); }}>Internal note</button>
              </div>
              <select className="quick-reply-select" aria-label="Insert saved reply" value="" onChange={(event) => { const response = cannedResponses.find((item) => item._id === event.target.value); if (response) { setReply(response.body); setComposerMode("message"); } }}>
                <option value="">Insert saved reply…</option>{cannedResponses.map((response) => <option key={response._id} value={response._id}>{response.title}</option>)}
              </select>
              <button type="button" className="manage-replies-button" onClick={() => setResponseManagerOpen((open) => !open)}>{responseManagerOpen ? "Hide replies" : "Manage replies"}</button>
              {composerMode === "message" && <label className="attachment-picker" title="Attach media (16 MB max)"><Paperclip size={14} /><input type="file" accept="image/jpeg,image/png,video/mp4,video/3gpp,audio/aac,audio/amr,audio/mpeg,audio/mp4,audio/ogg,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" onChange={(event) => { setAttachment(event.target.files?.[0] || null); event.currentTarget.value = ""; }} /></label>}
              {active?.status === "closed" && composerMode === "message" && <small>Conversation closed</small>}
            </div>

            {attachment && composerMode === "message" && <div className="composer-attachment"><span>{attachment.name}</span><button type="button" aria-label="Remove attachment" onClick={() => setAttachment(null)}><X size={13} /></button></div>}

            <label>
              <input
                value={reply}
                maxLength={composerMode === "note" ? 5000 : attachment ? 1024 : 4096}
                onChange={(event) =>
                  setReply(event.target.value)
                }
                placeholder={
                  active
                  ? composerMode === "note" ? "Add an internal note for your team..." : "Write a message..."
                    : "Select a conversation first"
                }
                disabled={
                  !active ||
                  (active.status === "closed" && composerMode === "message") ||
                  sending
                }
              />

              <button
                type="submit"
                aria-label={composerMode === "note" ? "Save internal note" : "Send WhatsApp message"}
                disabled={
                  !active ||
                  (active.status === "closed" && composerMode === "message") ||
                  sending ||
                  (!reply.trim() && !attachment)
                }
              >
                <Send size={16} />
              </button>
            </label>
          </form>

        </section>

        {/* CUSTOMER INFORMATION */}

        <aside className="customer-info">

          <div className="customer-center">

            <Avatar person={selectedPerson} />

            <b>{customerName || "Customer details"}</b>

            <small>
              {active?.customerPhone || "Select a conversation"}
            </small>

            <span className="customer-tag">
              WhatsApp contact
            </span>

          </div>

          <h4>CONTACT DETAILS</h4>

          <small>Phone</small>

          <b>{active?.customerPhone || "—"}</b>
          <small>Email</small>
          <b>{customerProfile?.email || "—"}</b>
          <small>Consent</small>
          <Pill tone={customerProfile?.suppressed || customerProfile?.optedOut ? "red" : customerProfile?.optedIn ? "green" : "amber"}>{customerProfile?.suppressed ? "Suppressed" : customerProfile?.optedOut ? "Opted out" : customerProfile?.optedIn ? "Opted in" : "No consent"}</Pill>
          {customerProfile?.tags?.length ? <><small>Tags</small><b>{customerProfile.tags.join(", ")}</b></> : null}
          {customerProfile?.attributes && Object.entries(customerProfile.attributes).map(([key, value]) => <div className="customer-attribute" key={key}><small>{key}</small><b>{String(value)}</b></div>)}
          <h4>CAMPAIGN HISTORY</h4>
          {customerProfile?.campaigns?.length ? customerProfile.campaigns.map((campaign, index) => <div className="customer-campaign" key={`${campaign.name}-${campaign.createdAt}-${index}`}><b>{campaign.name}</b><small>{new Date(campaign.createdAt).toLocaleDateString()}</small><Pill tone={campaign.recipientStatus === "failed" ? "red" : ["sent", "delivered", "read"].includes(campaign.recipientStatus) ? "green" : "amber"}>{campaign.recipientStatus || campaign.status}</Pill></div>) : <small>No campaign history</small>}

          <h4>ACTIVITY</h4>
          <div className="customer-timeline">{customerProfile?.timeline?.length ? customerProfile.timeline.map((event) => <article key={event.id}><b>{event.title}</b><small>{new Date(event.occurredAt).toLocaleString()}</small>{event.detail && <p>{event.detail}</p>}</article>) : <small>No activity recorded</small>}</div>

          <h4>CONVERSATION</h4>

          <small>Last message</small>

          <b>{active?.lastMessage || "—"}</b>

          <small>Status</small>

          <Pill
            tone={
              active?.status === "open"
                ? "green"
                : "gray"
            }
          >
            {active?.status || "—"}
          </Pill>

        </aside>

      </section>
    </>
  );
}

function MediaAttachment({ messageId, media }: { messageId: string; media: NonNullable<ChatMessage["media"]> }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let objectUrl = "";
    apiFetch(`/api/messages/${encodeURIComponent(messageId)}/media`)
      .then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.message || "Media could not be loaded");
        }
        return response.blob();
      }).then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      }).catch((loadError: unknown) => { if (active) setError(loadError instanceof Error ? loadError.message : "Media could not be loaded"); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [messageId]);
  if (error) return <span className="media-error">{error}</span>;
  if (!url) return <span className="media-loading">Loading {media.filename || media.mimeType || "media"}…</span>;
  if (media.mimeType?.startsWith("image/")) return <Image className="message-image" src={url} alt={media.filename || "WhatsApp attachment"} width={480} height={320} unoptimized />;
  if (media.mimeType?.startsWith("video/")) return <video className="message-video" src={url} controls preload="metadata" />;
  if (media.mimeType?.startsWith("audio/")) return <audio className="message-audio" src={url} controls preload="metadata" />;
  return <a className="message-document" href={url} download={media.filename || "whatsapp-attachment"}>{media.filename || "Download attachment"}</a>;
}
