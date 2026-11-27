"use client";

import { useEffect, useState } from "react";
import { Archive, ArrowRight, Download, RotateCcw, Search } from "lucide-react";
import { Action, PageHeading, Pill } from "../../../components/ui/ui";
import { apiRequest } from "../../../lib/api";

type HistoryConversation = {
  _id: string;
  customerName?: string;
  customerPhone: string;
  lastMessage?: string;
  lastMessageAt?: string;
  status: "open" | "closed";
  archived?: boolean;
};
type HistoryMessage = { _id: string; sender: "customer" | "business"; text?: string; messageType?: string; timestamp?: string };
type HistoryPage = { items: HistoryConversation[]; pagination: { page: number; pages: number; total: number } };
type Props = { search: string; setSearch: (value: string) => void; notify: (message: string) => void };

const PAGE_SIZE = 25;

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

export function History({ search, setSearch, notify }: Props) {
  const [rows, setRows] = useState<HistoryConversation[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("");
  const [archived, setArchived] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, HistoryMessage[]>>({});
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), archived: String(archived) });
    if (search.trim()) params.set("search", search.trim());
    if (status) params.set("status", status);
    void apiRequest(`/api/conversations/history?${params}`).then((result: { data: HistoryPage }) => {
      if (!active) return;
      setRows(result.data.items);
      setTotal(result.data.pagination.total);
      setPages(Math.max(1, result.data.pagination.pages));
    }).catch((error: unknown) => {
      if (active) notify(error instanceof Error ? error.message : "Unable to load conversation history.");
    });
    return () => { active = false; };
  }, [archived, notify, page, refreshKey, search, status]);

  async function toggleMessages(conversationId: string) {
    if (expandedId === conversationId) { setExpandedId(null); return; }
    setExpandedId(conversationId);
    if (messages[conversationId]) return;
    try {
      const result = await apiRequest(`/api/conversations/${conversationId}/messages?page=1&limit=30`) as { data: { messages: HistoryMessage[] } };
      setMessages((current) => ({ ...current, [conversationId]: result.data.messages }));
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to load messages."); }
  }

  async function updateConversation(conversation: HistoryConversation, action: "archive" | "status") {
    const endpoint = action === "archive" ? "archive" : "status";
    const body = action === "archive" ? { archived: !archived } : { status: conversation.status === "open" ? "closed" : "open" };
    try {
      await apiRequest(`/api/conversations/${conversation._id}/${endpoint}`, { method: "PATCH", body: JSON.stringify(body) });
      setRefreshKey((value) => value + 1);
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to update conversation."); }
  }

  async function exportHistory() {
    try {
      const exported: HistoryConversation[] = [];
      const params = new URLSearchParams({ page: "1", limit: "100", archived: String(archived) });
      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      const firstPage = await apiRequest(`/api/conversations/history?${params}`) as { data: HistoryPage };
      exported.push(...firstPage.data.items);
      for (let currentPage = 2; currentPage <= firstPage.data.pagination.pages; currentPage += 1) {
        params.set("page", String(currentPage));
        const result = await apiRequest(`/api/conversations/history?${params}`) as { data: HistoryPage };
        exported.push(...result.data.items);
      }
      const lines = [["Customer", "Phone", "Last message", "Last message at", "Status", "Archived"], ...exported.map((row) => [row.customerName || "Unknown Customer", row.customerPhone, row.lastMessage || "", row.lastMessageAt || "", row.status, String(Boolean(row.archived))])];
      const blob = new Blob([lines.map((line) => line.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "conversation-history.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to export history."); }
  }

  return <>
    <PageHeading title="Conversation history" detail="Search saved conversations, review messages, and manage archived threads." action={<Action icon={Download} onClick={() => void exportHistory()}>Export CSV</Action>} />
    <section className="panel history-panel">
      <div className="list-toolbar">
        <label className="search-box"><Search size={15} /><input placeholder="Search by name or phone" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
        <label className="history-filter">Status <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All</option><option value="open">Open</option><option value="closed">Closed</option></select></label>
        <label className="history-filter">Queue <select value={String(archived)} onChange={(event) => { setArchived(event.target.value === "true"); setPage(1); }}><option value="false">Active</option><option value="true">Archived</option></select></label>
        <span>Showing {rows.length} of {total}</span>
      </div>
      {rows.length === 0 && <p className="history-empty">No conversations match these filters.</p>}
      {rows.map((conversation) => <article className="history-row" key={conversation._id}>
        <span className="avatar avatar-small">{(conversation.customerName || "?").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
        <div className="history-conversation">
          <header><b>{conversation.customerName || "Unknown Customer"}</b><small>{conversation.customerPhone} · {conversation.lastMessageAt ? new Date(conversation.lastMessageAt).toLocaleString() : "No date"}</small></header>
          <p>{conversation.lastMessage || "No message text"}</p>
          <Pill tone={conversation.status === "closed" ? "green" : "gold"}>{conversation.status === "closed" ? "Resolved" : "Open"}</Pill>
          {expandedId === conversation._id && <div className="history-messages">{messages[conversation._id] ? messages[conversation._id].map((message) => <p key={message._id}><b>{message.sender === "customer" ? "Customer" : "Team"}:</b> {message.text || `[${message.messageType || "message"}]`}<small>{message.timestamp ? new Date(message.timestamp).toLocaleString() : ""}</small></p>) : <p>Loading messages…</p>}</div>}
        </div>
        <div className="history-actions"><button className="link-button" onClick={() => void toggleMessages(conversation._id)}>{expandedId === conversation._id ? "Hide" : "Messages"} <ArrowRight size={14} /></button><button className="link-button" onClick={() => void updateConversation(conversation, "status")}>{conversation.status === "open" ? "Resolve" : "Reopen"}</button><button className="link-button" onClick={() => void updateConversation(conversation, "archive")}>{archived ? <><RotateCcw size={14} /> Restore</> : <><Archive size={14} /> Archive</>}</button></div>
      </article>)}
      <div className="history-pagination"><button className="button button-secondary" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="button button-secondary" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div>
    </section>
  </>;
}
