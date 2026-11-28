"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../../../lib/api";

const eventOptions = ["contact.order", "contact.payment", "campaign.conversion", "commerce.cart_abandoned"] as const;
type Endpoint = { _id: string; name: string; url: string; events: string[]; active: boolean; timeoutSeconds: number; createdAt: string };
type ApiKey = { _id: string; name: string; prefix: string; scopes: string[]; expiresAt?: string | null; lastUsedAt?: string | null; revokedAt?: string | null };
type IntegrationLog = { _id: string; direction: string; eventType: string; status: string; message: string; httpStatus?: number | null; createdAt: string };
type ShopifyStore = { _id: string; shopDomain: string; active: boolean; phoneNumberId?: string | null; createdAt: string };
type WhatsAppAccountOption = { phoneNumberId: string; displayPhoneNumber?: string; businessName?: string };
type ContactOption = { _id: string; name?: string; phone: string; email?: string };
type PaymentLink = { _id: string; contactId: string; amount: number; currency: string; description: string; shortUrl: string; status: string; createdAt: string };
type WorkspaceRole = "owner" | "admin" | "manager" | "agent" | "analyst";

export function IntegrationManagement({ notify }: { notify: (message: string) => void }) {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [logs, setLogs] = useState<IntegrationLog[]>([]);
  const [stores, setStores] = useState<ShopifyStore[]>([]);
  const [whatsappAccounts, setWhatsappAccounts] = useState<WhatsAppAccountOption[]>([]);
  const [contacts, setContacts] = useState<ContactOption[]>([]);
  const [paymentLinks, setPaymentLinks] = useState<PaymentLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [secret, setSecret] = useState("");
  const [events, setEvents] = useState<string[]>(["contact.order", "contact.payment"]);
  const [keyName, setKeyName] = useState("");
  const [shopDomain, setShopDomain] = useState("");
  const [shopSecret, setShopSecret] = useState("");
  const [shopPhoneNumberId, setShopPhoneNumberId] = useState("");
  const [paymentContactId, setPaymentContactId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDescription, setPaymentDescription] = useState("");
  const [paymentRequestId, setPaymentRequestId] = useState("");
  const [publicOrigin, setPublicOrigin] = useState("");
  const [newSecret, setNewSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole | "">("");
  const canManageIntegrations = workspaceRole === "owner" || workspaceRole === "admin";
  const canViewIntegrationLogs = canManageIntegrations || workspaceRole === "manager";
  const canCreatePaymentLinks = ["owner", "admin", "manager", "agent"].includes(workspaceRole);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const profile = await apiRequest("/api/auth/me");
      const role = profile.user?.workspaceRole as WorkspaceRole | undefined;
      setWorkspaceRole(role || "");
      const canManage = role === "owner" || role === "admin";
      const canReadLogs = canManage || role === "manager";
      const [endpointResult, keyResult, logResult, storeResult, accountResult, contactResult, paymentResult] = await Promise.all([
        canManage ? apiRequest("/api/integrations/endpoints") : Promise.resolve({ endpoints: [] }),
        canManage ? apiRequest("/api/integrations/keys") : Promise.resolve({ keys: [] }),
        canReadLogs ? apiRequest("/api/integrations/logs?limit=50") : Promise.resolve({ logs: [] }),
        canManage ? apiRequest("/api/integrations/shopify/stores") : Promise.resolve({ stores: [] }),
        apiRequest("/api/whatsapp/accounts"), apiRequest("/api/contacts?limit=100"), apiRequest("/api/payments/links?limit=50"),
      ]);
      setEndpoints(endpointResult.endpoints || []); setKeys(keyResult.keys || []); setLogs(logResult.logs || []); setStores(storeResult.stores || []); setWhatsappAccounts(accountResult.accounts || []); setContacts(contactResult.contacts || []); setPaymentLinks(paymentResult.paymentLinks || []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load integrations."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { setPublicOrigin(window.location.origin); void refresh(); }, [refresh]);

  async function createEndpoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      await apiRequest("/api/integrations/endpoints", { method: "POST", body: JSON.stringify({ name, url, signingSecret: secret, events }) });
      setName(""); setUrl(""); setSecret(""); await refresh(); notify("Webhook endpoint created.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to create endpoint."); }
    finally { setBusy(false); }
  }

  async function mutateEndpoint(endpoint: Endpoint, changes: Record<string, unknown>) {
    try { await apiRequest(`/api/integrations/endpoints/${endpoint._id}`, { method: "PATCH", body: JSON.stringify(changes) }); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update endpoint."); }
  }

  async function deleteEndpoint(endpoint: Endpoint) {
    try { await apiRequest(`/api/integrations/endpoints/${endpoint._id}`, { method: "DELETE" }); await refresh(); notify("Webhook endpoint removed."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to remove endpoint."); }
  }

  async function testEndpoint(endpoint: Endpoint) {
    try { await apiRequest(`/api/integrations/endpoints/${endpoint._id}/test`, { method: "POST", body: JSON.stringify({}) }); notify("Test delivery queued."); await refresh(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to queue test delivery."); }
  }

  async function createKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try {
      const result = await apiRequest("/api/integrations/keys", { method: "POST", body: JSON.stringify({ name: keyName, scopes: ["events:write"] }) });
      setKeyName(""); setNewSecret(result.secret); await refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to create API key."); }
    finally { setBusy(false); }
  }

  async function revokeKey(key: ApiKey) {
    try { await apiRequest(`/api/integrations/keys/${key._id}`, { method: "DELETE" }); await refresh(); notify("API key revoked."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to revoke API key."); }
  }

  async function connectShopify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true);
    try { await apiRequest("/api/integrations/shopify/stores", { method: "POST", body: JSON.stringify({ shopDomain, webhookSecret: shopSecret, phoneNumberId: shopPhoneNumberId || undefined }) }); setShopDomain(""); setShopSecret(""); setShopPhoneNumberId(""); await refresh(); notify("Shopify webhook connection created."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to connect Shopify store."); }
    finally { setBusy(false); }
  }

  async function createPaymentLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paymentRequestId) setPaymentRequestId(crypto.randomUUID());
    const externalId = paymentRequestId || crypto.randomUUID();
    setPaymentRequestId(externalId); setBusy(true);
    try {
      await apiRequest("/api/payments/links", { method: "POST", body: JSON.stringify({ contactId: paymentContactId, amount: Number(paymentAmount), description: paymentDescription, externalId }) });
      setPaymentAmount(""); setPaymentDescription(""); setPaymentRequestId(""); await refresh(); notify("Razorpay payment link created.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to create payment link."); }
    finally { setBusy(false); }
  }

  return <div className="tool-section">
    {error && <div className="notice" role="alert">{error}</div>}
    <p className="plan-muted">Send signed order, payment and campaign conversion events to HTTPS endpoints. Secrets are encrypted at rest and API keys are shown once.</p>
    <section className="plan-card tool-subcard"><b>Razorpay payment links</b><p className="plan-muted">Create provider-hosted INR payment links. Payments are confirmed through the signed Razorpay webhook at {publicOrigin}/api/payments/razorpay/webhook. Configure its signing secret in RAZORPAY_WEBHOOK_SECRET.</p>{canCreatePaymentLinks && <form className="plan-field-grid" onSubmit={createPaymentLink}><label>Contact<select required value={paymentContactId} onChange={(event) => setPaymentContactId(event.target.value)}><option value="">Choose a contact</option>{contacts.map((contact) => <option key={contact._id} value={contact._id}>{contact.name || contact.phone} · {contact.phone}</option>)}</select></label><label>Amount in INR<input required type="number" min="0.01" step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></label><label>Description<input maxLength={200} value={paymentDescription} onChange={(event) => setPaymentDescription(event.target.value)} /></label><button className="button button-primary" type="submit" disabled={busy}>Create payment link</button></form>}{paymentLinks.map((link) => <div className="tool-list-row" key={link._id}><span><b>₹{link.amount.toFixed(2)} · {link.status}</b><small>{link.description || link.createdAt}</small><small>{link.shortUrl}</small></span>{link.shortUrl && <a className="button button-secondary" href={link.shortUrl} target="_blank" rel="noreferrer">Open link</a>}</div>)}</section>
    {canManageIntegrations && <form className="plan-card tool-subcard" onSubmit={connectShopify}><b>Connect Shopify webhooks</b><p className="plan-muted">Create Shopify webhooks for order create, paid, fulfilled and cancelled topics using the callback URL and Shopify app signing secret.</p><label>Shop domain<input required pattern="[a-zA-Z0-9][a-zA-Z0-9-]*\.myshopify\.com" placeholder="store.myshopify.com" value={shopDomain} onChange={(event) => setShopDomain(event.target.value)} /></label><label>Shopify webhook signing secret<input required minLength={16} maxLength={256} type="password" autoComplete="new-password" value={shopSecret} onChange={(event) => setShopSecret(event.target.value)} /></label><label>WhatsApp account for order workflows<select value={shopPhoneNumberId} onChange={(event) => setShopPhoneNumberId(event.target.value)}><option value="">Do not trigger WhatsApp workflows</option>{whatsappAccounts.map((account) => <option key={account.phoneNumberId} value={account.phoneNumberId}>{account.businessName || "WhatsApp account"} · {account.displayPhoneNumber || account.phoneNumberId}</option>)}</select></label><button className="button button-primary" type="submit" disabled={busy}>Connect store</button></form>}
    {canManageIntegrations && stores.length > 0 && <section className="plan-card tool-subcard"><b>Shopify stores</b>{stores.map((store) => <div className="tool-list-row" key={store._id}><span><b>{store.shopDomain}</b><small>Webhook URL: {publicOrigin}/api/integrations/shopify/webhooks/{store._id}</small><small>Subscribe to orders/create, orders/paid, orders/fulfilled and orders/cancelled</small></span><label className="flex items-center gap-2"><input type="checkbox" checked={store.active} onChange={async (event) => { try { await apiRequest(`/api/integrations/shopify/stores/${store._id}`, { method: "PATCH", body: JSON.stringify({ active: event.target.checked }) }); await refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update store."); } }} />Active</label><select aria-label={`WhatsApp account for ${store.shopDomain}`} value={store.phoneNumberId || ""} onChange={async (event) => { try { await apiRequest(`/api/integrations/shopify/stores/${store._id}`, { method: "PATCH", body: JSON.stringify({ phoneNumberId: event.target.value || null }) }); await refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update workflow account."); } }}><option value="">No workflows</option>{whatsappAccounts.map((account) => <option key={account.phoneNumberId} value={account.phoneNumberId}>{account.displayPhoneNumber || account.phoneNumberId}</option>)}</select><button className="button button-secondary" type="button" onClick={async () => { try { await apiRequest(`/api/integrations/shopify/stores/${store._id}`, { method: "DELETE" }); await refresh(); } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to remove store."); } }}>Disconnect</button></div>)}</section>}
    {canManageIntegrations && <form className="plan-card tool-subcard" onSubmit={createEndpoint}>
      <b>Add webhook endpoint</b>
      <div className="plan-field-grid"><label>Name<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label><label>HTTPS URL<input required type="url" placeholder="https://example.com/webhooks/loopline" value={url} onChange={(event) => setUrl(event.target.value)} /></label></div>
      <label>Signing secret<input required minLength={16} maxLength={256} type="password" autoComplete="new-password" value={secret} onChange={(event) => setSecret(event.target.value)} /></label>
      <div className="flex flex-wrap gap-3">{eventOptions.map((eventName) => <label className="flex items-center gap-2" key={eventName}><input type="checkbox" checked={events.includes(eventName)} onChange={(event) => setEvents((current) => event.target.checked ? [...current, eventName] : current.filter((item) => item !== eventName))} />{eventName}</label>)}</div>
      <button className="button button-primary" type="submit" disabled={busy || events.length === 0}>Create endpoint</button>
    </form>}
    {canManageIntegrations && <section className="plan-card tool-subcard"><header className="plan-card-heading"><span><b>Webhook endpoints</b><small>Delivery status and subscriptions</small></span><button className="button button-secondary" type="button" onClick={() => void refresh()}>Refresh</button></header>
      {loading ? <p>Loading integrations…</p> : endpoints.length ? endpoints.map((endpoint) => <article className="tool-list-row" key={endpoint._id}><span><b>{endpoint.name}</b><small>{endpoint.url}</small><small>{endpoint.events.join(" · ")}</small><small>{endpoint.timeoutSeconds}s timeout</small></span><label className="flex items-center gap-2"><input type="checkbox" checked={endpoint.active} onChange={(event) => void mutateEndpoint(endpoint, { active: event.target.checked })} />Active</label><details><summary>Configure events</summary><div className="flex flex-col gap-2">{eventOptions.map((eventName) => <label className="flex items-center gap-2" key={eventName}><input type="checkbox" checked={endpoint.events.includes(eventName)} onChange={(event) => void mutateEndpoint(endpoint, { events: event.target.checked ? [...endpoint.events, eventName] : endpoint.events.filter((item) => item !== eventName) })} />{eventName}</label>)}</div><label>Delivery timeout (seconds)<input type="number" min={1} max={120} defaultValue={endpoint.timeoutSeconds} onBlur={(event) => { const value = Number(event.target.value); if (Number.isInteger(value) && value !== endpoint.timeoutSeconds) void mutateEndpoint(endpoint, { timeoutSeconds: value }); }} /></label></details><button className="button button-secondary" type="button" disabled={!endpoint.active} onClick={() => void testEndpoint(endpoint)}>Send test</button><button className="button button-secondary" type="button" onClick={() => void deleteEndpoint(endpoint)}>Delete</button></article>) : <p>No webhook endpoints configured.</p>}
    </section>}
    {canManageIntegrations && <section className="plan-card tool-subcard"><b>Scoped API keys</b><p className="plan-muted">Keys can write commerce and campaign conversion events for this workspace.</p>
      <form className="plan-inline-form" onSubmit={createKey}><input required maxLength={80} placeholder="Key name" value={keyName} onChange={(event) => setKeyName(event.target.value)} /><button className="button button-secondary" type="submit" disabled={busy}>Create API key</button></form>
      {newSecret && <div className="notice" role="status"><b>Copy this key now. It cannot be retrieved again.</b><code className="block break-all">{newSecret}</code><button className="button button-secondary" type="button" onClick={() => { void navigator.clipboard?.writeText(newSecret); notify("API key copied."); }}>Copy key</button><button className="button button-secondary" type="button" onClick={() => setNewSecret("")}>Dismiss</button></div>}
      {keys.map((key) => <div className="tool-list-row" key={key._id}><span><b>{key.name}</b><small>{key.prefix}… · {key.scopes.join(", ")} {key.revokedAt ? "· Revoked" : ""}</small></span>{!key.revokedAt && <button className="button button-secondary" type="button" onClick={() => void revokeKey(key)}>Revoke</button>}</div>)}
    </section>}
    {canViewIntegrationLogs && <section className="plan-card tool-subcard"><header className="plan-card-heading"><span><b>Integration logs</b><small>Latest 50 inbound, outbound and configuration events</small></span></header>
      {logs.length ? <div className="table-scroll"><table><thead><tr><th>Time</th><th>Direction</th><th>Event</th><th>Status</th><th>Details</th></tr></thead><tbody>{logs.map((log) => <tr key={log._id}><td>{new Date(log.createdAt).toLocaleString()}</td><td>{log.direction}</td><td>{log.eventType || "—"}</td><td>{log.status}{log.httpStatus ? ` (${log.httpStatus})` : ""}</td><td>{log.message}</td></tr>)}</tbody></table></div> : <p>No integration activity recorded.</p>}
    </section>}
  </div>;
}
