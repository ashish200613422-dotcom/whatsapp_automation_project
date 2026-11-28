"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../../lib/api";

type Page = { pageId: string; name: string; leadgenSubscribed: boolean };
type Connection = { metaUserId: string; pages: Page[]; adAccounts: { adAccountId: string; name: string; currency: string }[]; leadTagNames: string[]; leadRoutingGroupId?: string | null };
type LeadRow = { externalLeadId: string; pageId: string; campaignId: string; campaignName: string; adId: string; adName: string; createdAtMeta: string; linked: boolean };

export function MetaAdsManagement() {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [tags, setTags] = useState<{ name: string }[]>([]);
  const [groups, setGroups] = useState<{ _id: string; name: string }[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [routingGroupId, setRoutingGroupId] = useState("");
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [performance, setPerformance] = useState<Record<string, unknown>[]>([]);
  const [summary, setSummary] = useState<{ leads: number; spendByCurrency: Record<string, number>; costPerLead: Record<string, number | null>; spendAvailable: boolean; spendUnavailableReason: string } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [canManageAds, setCanManageAds] = useState(false);
  const [publicOrigin, setPublicOrigin] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      const [profile, connectionResult, tagResult, routingResult] = await Promise.all([apiRequest("/api/auth/me"), apiRequest("/api/ads/connection"), apiRequest("/api/contacts/tags"), apiRequest("/api/team/routing")]);
      setCanManageAds(["owner", "admin"].includes(profile.user?.workspaceRole));
      setConnection(connectionResult.connection); setTags(tagResult.tags || []); setGroups(routingResult.routing.groups || []);
      setSelectedTags(connectionResult.connection?.leadTagNames || []); setRoutingGroupId(connectionResult.connection?.leadRoutingGroupId || "");
      const to = new Date(); const from = new Date(to.getTime() - 29 * 86_400_000);
      const report = await apiRequest(`/api/ads/leads?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&limit=50`);
      setLeads(report.rows || []); setPerformance(report.adPerformance || []); setSummary(report.summary || null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load Meta Ads connection."); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    setPublicOrigin(window.location.origin);
    const query = new URLSearchParams(window.location.search);
    if (query.has("metaAdsError")) setError(query.get("metaAdsError") || "Meta connection failed.");
    if (query.get("metaAds") === "connected") setNotice("Meta assets connected. Configure lead rules and confirm each Page is subscribed.");
  }, []);

  async function subscribe(page: Page) {
    setBusy(true); setError("");
    try { await apiRequest(`/api/ads/pages/${encodeURIComponent(page.pageId)}/subscribe`, { method: "POST", body: JSON.stringify({}) }); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to subscribe Page leads."); }
    finally { setBusy(false); }
  }
  async function saveRules() {
    setBusy(true); setError("");
    try { await apiRequest("/api/ads/lead-rules", { method: "PATCH", body: JSON.stringify({ tagNames: selectedTags, routingGroupId: routingGroupId || null }) }); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save lead rules."); }
    finally { setBusy(false); }
  }
  async function disconnect() {
    setBusy(true); setError("");
    try { await apiRequest("/api/ads/connection", { method: "DELETE" }); setConnection(null); setLeads([]); setPerformance([]); setSummary(null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to disconnect Meta."); }
    finally { setBusy(false); }
  }

  return <div className="ads-sample-view">
    {error && <div className="notice" role="alert">{error}</div>}
    {notice && <div className="notice" role="status">{notice}</div>}
    {!connection && <div className="panel p-5"><b>Connect Meta Business</b><p>Authorize Page lead retrieval and read access to linked ad account insights. Loopline does not create or edit ads.</p>{canManageAds ? <a className="button button-primary" href="/api/ads/connect">Connect Facebook and Meta Ads</a> : <p className="plan-muted">Ask a workspace owner or admin to connect Meta assets.</p>}<p className="mt-3 text-xs">Webhook callback: {publicOrigin}/api/ads/webhook. Add this URL in the Meta app dashboard, subscribe to Page → leadgen, and set the webhook verify token to the backend WEBHOOK_VERIFY_TOKEN.</p></div>}
    {connection && <>
      <div className="plan-card tool-subcard"><header className="plan-card-heading"><span><b>Connected Meta assets</b><small>Meta user {connection.metaUserId} · {connection.adAccounts.length} ad accounts</small></span>{canManageAds && <button className="button button-secondary" type="button" disabled={busy} onClick={() => void disconnect()}>Disconnect</button>}</header>
        {connection.pages.map((page) => <div className="tool-list-row" key={page.pageId}><span><b>{page.name}</b><small>Page {page.pageId} · leadgen {page.leadgenSubscribed ? "subscribed" : "not subscribed"}</small></span>{canManageAds && !page.leadgenSubscribed && <button className="button button-secondary" type="button" disabled={busy} onClick={() => void subscribe(page)}>Subscribe leads</button>}</div>)}
        {connection.adAccounts.map((account) => <div className="tool-list-row" key={account.adAccountId}><span><b>{account.name || account.adAccountId}</b><small>{account.adAccountId} · {account.currency}</small></span></div>)}
      </div>
      {canManageAds ? <div className="plan-card tool-subcard"><b>New lead rules</b><p>Apply contact tags and route future conversations into this group when workspace automatic routing is enabled. Consent is never inferred from an ad lead.</p><div className="flex flex-wrap gap-3">{tags.map((tag) => <label className="flex items-center gap-2" key={tag.name}><input type="checkbox" checked={selectedTags.includes(tag.name)} onChange={(event) => setSelectedTags((current) => event.target.checked ? [...current, tag.name] : current.filter((item) => item !== tag.name))} />{tag.name}</label>)}</div><label>Routing group<select value={routingGroupId} onChange={(event) => setRoutingGroupId(event.target.value)}><option value="">Workspace routing default</option>{groups.map((group) => <option key={group._id} value={group._id}>{group.name}</option>)}</select></label><button className="button button-primary" type="button" disabled={busy} onClick={() => void saveRules()}>Save lead rules</button></div> : <p className="plan-muted">Lead rules can be changed by a workspace owner or admin.</p>}
    </>}
    {summary && <div className="analytics-grid"><article className="plan-card"><small>Leads in period</small><b>{summary.leads.toLocaleString()}</b></article>{Object.entries(summary.spendByCurrency).map(([currency, spend]) => <article className="plan-card" key={currency}><small>Ad spend · {currency}</small><b>{spend.toLocaleString()}</b><small>Cost per lead: {summary.costPerLead[currency] == null ? "—" : summary.costPerLead[currency].toFixed(2)}</small></article>)}</div>}
    {summary && !summary.spendAvailable && <p className="plan-muted">{summary.spendUnavailableReason}</p>}
    <section className="plan-card tool-subcard"><b>Performance by ad</b>{performance.length ? <div className="table-scroll"><table><thead><tr><th>Campaign</th><th>Ad</th><th>Leads</th><th>Spend</th><th>Currency</th></tr></thead><tbody>{performance.map((row, index) => <tr key={`${String(row.campaignId)}:${String(row.adId)}:${index}`}><td>{String(row.campaignName || row.campaignId || "—")}</td><td>{String(row.adName || row.adId || "—")}</td><td>{String(row.leads || 0)}</td><td>{row.spend == null ? "—" : String(row.spend)}</td><td>{String(row.currency || "—")}</td></tr>)}</tbody></table></div> : <p>No ad performance records for this date range.</p>}</section>
    <section className="plan-card tool-subcard"><b>Recent leads</b>{leads.length ? <div className="table-scroll"><table><thead><tr><th>Received</th><th>Campaign</th><th>Ad</th><th>Linked contact</th></tr></thead><tbody>{leads.map((lead) => <tr key={lead.externalLeadId}><td>{lead.createdAtMeta ? new Date(lead.createdAtMeta).toLocaleString() : "—"}</td><td>{lead.campaignName || lead.campaignId || "—"}</td><td>{lead.adName || lead.adId || "—"}</td><td>{lead.linked ? "Yes" : "No phone match"}</td></tr>)}</tbody></table></div> : <p>No lead events have been received.</p>}</section>
  </div>;
}
