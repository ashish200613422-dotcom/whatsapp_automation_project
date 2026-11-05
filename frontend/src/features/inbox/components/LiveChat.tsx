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
  Headphones,
  MoreHorizontal,
  Search,
  Send,
  Wifi,
  WifiOff,
} from "lucide-react";

import { io, type Socket } from "socket.io-client";

import {
  PageHeading,
  Pill,
  Avatar,
  Action,
} from "../../../components/ui/ui";

import { apiRequest } from "../../../lib/api";

type Conversation = {
  _id: string;
  customerName?: string;
  customerPhone: string;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount?: number;
  status?: "open" | "closed";
};

type ChatMessage = {
  _id: string;
  conversationId: string;
  sender: "customer" | "business";
  messageType?: string;
  text?: string;
  timestamp?: string;
  status?: "received" | "sent" | "delivered" | "read" | "failed";
};

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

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

export function LiveChat({
  notify,
}: {
  notify: (message: string) => void;
}) {
  const [conversations, setConversations] = useState<Conversation[]>([]);

  const [activeId, setActiveId] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [query, setQuery] = useState("");

  const [reply, setReply] = useState("");

  const [loading, setLoading] = useState(true);

  const [messagesLoading, setMessagesLoading] = useState(false);

  const [sending, setSending] = useState(false);

  const [socketConnected, setSocketConnected] = useState(false);

  const [error, setError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

  const activeIdRef = useRef("");

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  // FETCH CONVERSATIONS

  const loadConversations = useCallback(async () => {
    try {
      const result = await apiRequest("/api/conversations");

      setConversations(result.data ?? []);

      setError("");

      return result.data ?? [];
    } catch (error) {
      setError(getError(error));

      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // FETCH MESSAGES

  const loadMessages = useCallback(
    async (conversationId: string) => {
      if (!conversationId) {
        setMessages([]);
        return;
      }

      setMessagesLoading(true);

      try {
        const result = await apiRequest(
          `/api/conversations/${conversationId}/messages?page=1&limit=50`
        );

        setMessages(result.data?.messages ?? []);

        setError("");

        // MARK CONVERSATION AS READ

        await apiRequest(
          `/api/conversations/${conversationId}/read`,
          {
            method: "PATCH",
          }
        );

        setConversations((previous) =>
          previous.map((conversation) =>
            conversation._id === conversationId
              ? { ...conversation, unreadCount: 0 }
              : conversation
          )
        );
      } catch (error) {
        setError(getError(error));
      } finally {
        setMessagesLoading(false);
      }
    },
    []
  );

  // INITIAL LOAD

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  // LOAD SELECTED CONVERSATION

  useEffect(() => {
    if (activeId) {
      void loadMessages(activeId);
    } else {
      setMessages([]);
    }
  }, [activeId, loadMessages]);

  // SOCKET.IO CONNECTION

  useEffect(() => {
    const socket: Socket = io(API_URL, {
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

  // SEARCH

  const visibleConversations = useMemo(() => {
    return conversations.filter((conversation) => {
      const value = `
        ${conversation.customerName ?? ""}
        ${conversation.customerPhone}
        ${conversation.lastMessage ?? ""}
      `.toLowerCase();

      return value.includes(query.toLowerCase());
    });
  }, [conversations, query]);

  // SEND MESSAGE

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = reply.trim();

    if (!text || !activeId || sending) return;

    setSending(true);

    setError("");

    try {
      const result = await apiRequest("/api/messages/send", {
        method: "POST",

        body: JSON.stringify({
          conversationId: activeId,
          message: text,
        }),
      });

      const savedMessage: ChatMessage = result.data;

      setMessages((previous) => {
        const exists = previous.some(
          (message) => message._id === savedMessage._id
        );

        if (exists) return previous;

        return [...previous, savedMessage];
      });

      setReply("");

      await loadConversations();

    } catch (error) {
      setError(getError(error));
    } finally {
      setSending(false);
    }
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
            <button className="filter-active">
              All <b>{conversations.length}</b>
            </button>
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
                      setActiveId(conversation._id);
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

              <Action
                secondary
                onClick={() =>
                  notify("Team assignment is not configured yet.")
                }
              >
                <Headphones size={15} />
                Assign
              </Action>

              <button
                className="icon-button"
                aria-label="More conversation actions"
                onClick={() =>
                  notify("More actions will be added later.")
                }
              >
                <MoreHorizontal size={17} />
              </button>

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
                  className={`bubble ${
                    message.sender === "business"
                      ? "outgoing"
                      : ""
                  }`}
                >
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

          {/* MESSAGE COMPOSER */}

          <form
            className="composer"
            onSubmit={sendMessage}
          >
            <div>
              <small>
                {active?.status === "closed"
                  ? "Conversation closed"
                  : "WhatsApp message"}
              </small>
            </div>

            <label>
              <input
                value={reply}
                onChange={(event) =>
                  setReply(event.target.value)
                }
                placeholder={
                  active
                    ? "Write a message..."
                    : "Select a conversation first"
                }
                disabled={
                  !active ||
                  active.status === "closed" ||
                  sending
                }
              />

              <button
                type="submit"
                aria-label="Send WhatsApp message"
                disabled={
                  !active ||
                  active.status === "closed" ||
                  sending ||
                  !reply.trim()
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
