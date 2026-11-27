"use client";

import { useEffect, useState, type FormEvent } from "react";

import {
  Plus,
  Copy,
  RefreshCw,
  Play,
  Pause,
  Trash2,
  BarChart3,
  X,
  Send,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { getConnectedWhatsAppAccounts, getTemplates, type WhatsAppBusinessAccount } from "../../../lib/templateApi";
import type { Template } from "../../../types/template";
import { fetchContactDefinitions, fetchContactSegments, type ContactSegment } from "../../contacts/services/contactApi";
import type { ContactAttributeDefinition, ContactTagDefinition } from "../../contacts/types";

import type {
  Campaign,
  CampaignAnalytics,
  CreateCampaignPayload,
  CampaignStatus,
} from "../types";

import {
  createCampaign,
  startCampaign,
  pauseCampaign,
  resumeCampaign,
  deleteCampaign,
  getCampaignAnalytics,
  cancelScheduledCampaign,
  previewCampaign,
  duplicateCampaign,
  retryFailedCampaign,
  type CampaignPreview,
} from "../services/campaignApi";

interface Props {
  campaigns: Campaign[];
  onCampaignsChange: () => Promise<void>;
  notify: (message: string) => void;
}

const initialForm = {
  name: "",
  description: "",
  type: "marketing",
  templateName: "",
  language: "en",
  phoneNumberId: "",
  recipients: "",
  scheduledAt: "",
  components: "[]",
};

type CampaignVariableSlot = { key: string; componentType: "HEADER" | "BODY"; number: string };
type TrackedButtonSlot = { key: string; buttonIndex: number; label: string; templateUrl: string };
const getTemplateVariableSlots = (template?: Template): CampaignVariableSlot[] => (template?.components || []).flatMap((component) => {
  const componentType = String(component.type).toUpperCase();
  if (!["HEADER", "BODY"].includes(componentType) || (componentType === "HEADER" && String(component.format || "TEXT").toUpperCase() !== "TEXT")) return [];
  return [...new Set(Array.from(String(component.text || "").matchAll(/\{\{(\d+)\}\}/g), (match) => match[1]))]
    .map((number) => ({ key: `${componentType}.${number}`, componentType: componentType as "HEADER" | "BODY", number }));
});
const getTrackedButtonSlots = (template?: Template): TrackedButtonSlot[] => (template?.components || []).flatMap((component) => {
  if (String(component.type).toUpperCase() !== "BUTTONS") return [];
  return (component.buttons || []).flatMap((button, buttonIndex) => String(button.type).toUpperCase() === "URL" && /\/r\/\{\{1\}\}$/.test(button.url || "")
    ? [{ key: `button:${buttonIndex}`, buttonIndex, label: button.text || `URL button ${buttonIndex + 1}`, templateUrl: button.url || "" }]
    : []);
});

function getCampaignId(campaign: Campaign): string {
  return String(campaign._id || campaign.id || "");
}

function formatDate(value?: string): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString();
}

function StatusBadge({ status }: { status: CampaignStatus }) {
  return (
    <span className={`campaign-status status-${status}`}>
      <i />
      {status}
    </span>
  );
}

export function CampaignWorkspace({
  campaigns,
  onCampaignsChange,
  notify,
}: Props) {
  const [createOpen, setCreateOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [campaignPreview, setCampaignPreview] = useState<CampaignPreview | null>(null);

  const [form, setForm] = useState(initialForm);
  const [accounts, setAccounts] = useState<WhatsAppBusinessAccount[]>([]);
  const [approvedTemplates, setApprovedTemplates] = useState<Template[]>([]);
  const [selectedWabaId, setSelectedWabaId] = useState("");
  const [accountLoading, setAccountLoading] = useState(false);
  const [audienceType, setAudienceType] = useState<"manual" | "all" | "tag" | "segment" | "campaign">("manual");
  const [audienceCampaignFilter, setAudienceCampaignFilter] = useState<"sent" | "delivered" | "read" | "failed" | "clicked" | "replied">("sent");
  const [audienceValue, setAudienceValue] = useState("");
  const [audienceTags, setAudienceTags] = useState<ContactTagDefinition[]>([]);
  const [audienceAttributes, setAudienceAttributes] = useState<ContactAttributeDefinition[]>([]);
  const [audienceSegments, setAudienceSegments] = useState<ContactSegment[]>([]);
  const [variableMappings, setVariableMappings] = useState<Record<string, string>>({});
  const [trackingTargets, setTrackingTargets] = useState<Record<string, string>>({});


  const [analyticsOpen, setAnalyticsOpen] = useState(false);

  const [analytics, setAnalytics] =
    useState<CampaignAnalytics | null>(null);

  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [selectedCampaign, setSelectedCampaign] =
    useState<Campaign | null>(null);

  useEffect(() => {
    if (!selectedWabaId) return;
    let mounted = true;
    getTemplates(selectedWabaId).then((items) => {
      if (mounted) setApprovedTemplates(items.filter((template) => template.status.toUpperCase() === "APPROVED"));
    }).catch((error) => {
      if (mounted) notify(error instanceof Error ? error.message : "Unable to load approved templates.");
    });
    return () => { mounted = false; };
  }, [selectedWabaId, notify]);

  function updateForm(
    field: keyof typeof initialForm,
    value: string,
  ) {
    setCampaignPreview(null);
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function openCreateCampaign() {
    setCampaignPreview(null);
    setForm(initialForm);
    setAudienceType("manual");
    setAudienceValue("");
    setAudienceCampaignFilter("sent");
    setVariableMappings({});
    setTrackingTargets({});
    setCreateOpen(true);
    setAccountLoading(true);
    try {
      const [items, definitions, segments] = await Promise.all([
        getConnectedWhatsAppAccounts(),
        fetchContactDefinitions(),
        fetchContactSegments(),
      ]);
      setAccounts(items);
      setAudienceTags(definitions.tags);
      setAudienceAttributes(definitions.attributes);
      setAudienceSegments(segments);
      if (items.length === 1) {
        setSelectedWabaId(items[0].wabaId);
        setForm((current) => ({ ...current, phoneNumberId: items[0].phoneNumberId }));
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to load campaign setup data.");
    } finally { setAccountLoading(false); }
  }

  function buildCampaignPayload(): CreateCampaignPayload {
    const recipientPhones = audienceType === "manual" ? form.recipients.split(/[\n,;]+/).map((phone) => phone.trim()).filter(Boolean) : [];
    if (audienceType === "manual" && recipientPhones.length === 0) throw new Error("Add at least one saved contact phone number.");
    if ((audienceType === "tag" || audienceType === "segment") && !audienceValue) throw new Error("Choose a tag or saved segment for the campaign audience.");
    let components: unknown[];
    try {
      const parsed: unknown = JSON.parse(form.components || "[]");
      if (!Array.isArray(parsed)) throw new Error("Components must be a JSON array.");
      components = parsed;
    } catch { throw new Error("Components must contain valid JSON array data."); }
    return {
      name: form.name.trim(), description: form.description.trim(), type: form.type,
      templateName: form.templateName.trim(), language: form.language.trim(), phoneNumberId: form.phoneNumberId.trim(),
      components, variableMappings, trackingTargets, recipients: recipientPhones.map((phone) => ({ phone })),
      audience: {
        type: audienceType,
        ...(audienceType === "tag" || audienceType === "segment" ? { value: audienceValue } : {}),
        ...(audienceType === "campaign" ? { campaignId: audienceValue, filter: audienceCampaignFilter } : {}),
      },
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      ...(form.scheduledAt ? { scheduledAt: new Date(form.scheduledAt).toISOString() } : {}),
    };
  }

  async function handlePreviewCampaign() {
    try {
      setPreviewLoading(true);
      setCampaignPreview(await previewCampaign(buildCampaignPayload()));
    } catch (error) { notify(error instanceof Error ? error.message : "Unable to preview campaign."); }
    finally { setPreviewLoading(false); }
  }

  // CREATE CAMPAIGN
  async function handleCreateCampaign(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!campaignPreview) { notify("Preview and confirm the eligible audience before creating this campaign."); return; }
    let payload: CreateCampaignPayload;
    try { payload = buildCampaignPayload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Campaign fields are invalid."); return; }

    try {
      setSaving(true);

      await createCampaign(payload);

      await onCampaignsChange();

      setForm(initialForm);
      setCampaignPreview(null);
      setCreateOpen(false);

      notify("Campaign created successfully.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to create campaign.",
      );
    } finally {
      setSaving(false);
    }
  }

  // START CAMPAIGN
  async function handleStart(id: string) {
    try {
      setLoading(true);

      await startCampaign(id);

      await onCampaignsChange();

      notify("Campaign started successfully.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to start campaign.",
      );
    } finally {
      setLoading(false);
    }
  }

  // PAUSE CAMPAIGN
  async function handlePause(id: string) {
    try {
      setLoading(true);

      await pauseCampaign(id);

      await onCampaignsChange();

      notify("Campaign paused.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to pause campaign.",
      );
    } finally {
      setLoading(false);
    }
  }

  // RESUME CAMPAIGN
  async function handleResume(id: string) {
    try {
      setLoading(true);

      await resumeCampaign(id);

      await onCampaignsChange();

      notify("Campaign resumed.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to resume campaign.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelScheduled(id: string) {
    try {
      setLoading(true);
      await cancelScheduledCampaign(id);
      await onCampaignsChange();
      notify("Scheduled campaign cancelled.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to cancel campaign.");
    } finally { setLoading(false); }
  }

  async function handleDuplicate(id: string) {
    try {
      setLoading(true);
      await duplicateCampaign(id);
      await onCampaignsChange();
      notify("Campaign duplicated as a new draft. Review it before starting.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to duplicate campaign.");
    } finally { setLoading(false); }
  }

  async function handleRetryFailed(id: string) {
    try {
      setLoading(true);
      await retryFailedCampaign(id);
      await onCampaignsChange();
      notify("Eligible failed recipients were added to a retry draft. Review it before starting.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to retry failed recipients.");
    } finally { setLoading(false); }
  }

  // DELETE CAMPAIGN
  async function handleDelete(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this campaign?",
    );

    if (!confirmed) return;

    try {
      setLoading(true);

      await deleteCampaign(id);

      await onCampaignsChange();

      notify("Campaign deleted.");
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to delete campaign.",
      );
    } finally {
      setLoading(false);
    }
  }

  // ANALYTICS
  async function handleAnalytics(campaign: Campaign) {
    const id = getCampaignId(campaign);

    if (!id) {
      notify("Campaign ID is missing.");
      return;
    }

    try {
      setAnalyticsLoading(true);

      setSelectedCampaign(campaign);
      setAnalyticsOpen(true);
      setAnalytics(null);

      const result = await getCampaignAnalytics(id);

      setAnalytics(result);
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Unable to load analytics.",
      );

      setAnalyticsOpen(false);
    } finally {
      setAnalyticsLoading(false);
    }
  }

  const totalRecipients = campaigns.reduce(
    (total, campaign) =>
      total + (campaign.stats?.total ?? campaign.recipients?.length ?? 0),
    0,
  );

  const runningCount = campaigns.filter(
    (campaign) => campaign.status === "running",
  ).length;

  const completedCount = campaigns.filter(
    (campaign) => campaign.status === "completed",
  ).length;

  const selectedTemplate = approvedTemplates.find((template) => template.name === form.templateName && template.language === form.language);
  const variableSlots = getTemplateVariableSlots(selectedTemplate);
  const trackedButtonSlots = getTrackedButtonSlots(selectedTemplate);

  return (
    <div className="campaign-workspace">

      {/* PAGE HEADING */}

      <div className="page-title campaign-page-title">
        <div>
          <span className="eyebrow">CUSTOMER ENGAGEMENT</span>

          <h1>Campaigns</h1>

          <p>
            Create, manage and monitor your WhatsApp campaigns.
          </p>
        </div>

        <div className="title-actions">
          <button
            className="button button-secondary"
            onClick={onCampaignsChange}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="button button-primary"
            onClick={() => void openCreateCampaign()}
          >
            <Plus size={16} />
            Create campaign
          </button>
        </div>
      </div>

      {/* METRICS */}

      <div className="campaign-metrics">

        <div className="campaign-metric">
          <span>Total campaigns</span>
          <strong>{campaigns.length}</strong>
          <small>
            <Send size={14} />
            All campaigns
          </small>
        </div>

        <div className="campaign-metric">
          <span>Running campaigns</span>
          <strong>{runningCount}</strong>
          <small>
            <Play size={14} />
            Currently active
          </small>
        </div>

        <div className="campaign-metric">
          <span>Total recipients</span>
          <strong>{totalRecipients}</strong>
          <small>
            <Users size={14} />
            Across campaigns
          </small>
        </div>

        <div className="campaign-metric">
          <span>Completed campaigns</span>
          <strong>{completedCount}</strong>
          <small>
            <CheckCircle2 size={14} />
            Successfully completed
          </small>
        </div>

      </div>

      {/* CAMPAIGN TABLE */}

      <section className="panel campaign-list-panel">

        <header>
          <div>
            <span className="eyebrow">CAMPAIGN MANAGEMENT</span>
            <h2>Your campaigns</h2>
          </div>

          <span className="campaign-count">
            {campaigns.length} campaigns
          </span>
        </header>

        {campaigns.length === 0 ? (
          <div className="campaign-empty">

            <div className="campaign-empty-icon">
              <Send size={24} />
            </div>

            <h3>No campaigns yet</h3>

            <p>
              Create your first campaign to start engaging with
              opted-in customers.
            </p>

            <button
              className="button button-primary"
              onClick={() => void openCreateCampaign()}
            >
              <Plus size={16} />
              Create your first campaign
            </button>

          </div>
        ) : (
          <div className="table-scroll">

            <table>
              <thead>
                <tr>
                  <th>CAMPAIGN</th>
                  <th>TYPE</th>
                  <th>RECIPIENTS</th>
                  <th>STATUS</th>
                  <th>CREATED</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {campaigns.map((campaign) => {
                  const id = getCampaignId(campaign);

                  return (
                    <tr key={id || campaign.name}>

                      <td>
                        <div className="campaign-name-cell">
                          <strong>{campaign.name}</strong>

                          <small>
                            {campaign.templateName || "WhatsApp template"}
                          </small>
                        </div>
                      </td>

                      <td>
                        {campaign.type || "—"}
                      </td>

                      <td>
                        {campaign.stats?.total ?? campaign.recipients?.length ?? 0}
                      </td>

                      <td>
                        <StatusBadge status={campaign.status} />
                      </td>

                      <td>
                        {formatDate(campaign.createdAt)}
                      </td>

                      <td>
                        <div className="campaign-actions">

                          <button title="Duplicate as a new draft" onClick={() => void handleDuplicate(id)} disabled={loading}><Copy size={16} /></button>

                          {["completed", "failed"].includes(campaign.status) && Number(campaign.stats?.failed || 0) > 0 && <button title="Create a retry draft for failed recipients" onClick={() => void handleRetryFailed(id)} disabled={loading}><RefreshCw size={16} /></button>}

                          {campaign.status === "draft" && (
                            <>
                              <button
                                title="Start campaign"
                                onClick={() => handleStart(id)}
                                disabled={loading}
                              >
                                <Play size={16} />
                              </button>

                              <button
                                title="Delete campaign"
                                onClick={() => handleDelete(id)}
                                disabled={loading}
                              >
                                <Trash2 size={16} />
                              </button>
                            </>
                          )}

                          {campaign.status === "running" && (
                            <button
                              title="Pause campaign"
                              onClick={() => handlePause(id)}
                              disabled={loading}
                            >
                              <Pause size={16} />
                            </button>
                          )}

                          {campaign.status === "scheduled" && <button title="Cancel scheduled campaign" onClick={() => handleCancelScheduled(id)} disabled={loading}><X size={16} /></button>}

                          {campaign.status === "paused" && (
                            <button
                              title="Resume campaign"
                              onClick={() => handleResume(id)}
                              disabled={loading}
                            >
                              <Play size={16} />
                            </button>
                          )}

                          <button
                            title="View analytics"
                            onClick={() => handleAnalytics(campaign)}
                            disabled={loading}
                          >
                            <BarChart3 size={16} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })}
              </tbody>
            </table>

          </div>
        )}

      </section>

      {/* CREATE CAMPAIGN MODAL */}

      {createOpen && (
        <div
          className="modal-shade"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setCreateOpen(false);
            }
          }}
        >
          <section className="modal campaign-modal">

            <header>
              <div>
                <span className="eyebrow">NEW CAMPAIGN</span>

                <h2>Create campaign</h2>

                <p>
                  Configure your WhatsApp campaign and recipients.
                </p>
              </div>

              <button
                className="icon-button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>

            <form
              className="form campaign-create-form"
              onSubmit={handleCreateCampaign}
            >

              <label>
                Campaign name

                <input
                  required
                  value={form.name}
                  onChange={(event) =>
                    updateForm("name", event.target.value)
                  }
                  placeholder="October product update"
                />
              </label>

              <label>
                Description

                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(event) =>
                    updateForm("description", event.target.value)
                  }
                  placeholder="Describe your campaign..."
                />
              </label>

              <label>
                Campaign type

                <select
                  value={form.type}
                  onChange={(event) =>
                    updateForm("type", event.target.value)
                  }
                >
                  <option value="marketing">Marketing</option>
                  <option value="utility">Utility</option>
                  <option value="authentication">Authentication</option>
                </select>
              </label>

              <label>Connected WhatsApp account<select required value={selectedWabaId} disabled={accountLoading} onChange={(event) => { const account = accounts.find((item) => item.wabaId === event.target.value); setCampaignPreview(null); setVariableMappings({}); setTrackingTargets({}); setSelectedWabaId(event.target.value); setApprovedTemplates([]); setForm((current) => ({ ...current, phoneNumberId: account?.phoneNumberId || "", templateName: "", language: "", components: "[]" })); }}><option value="">{accountLoading ? "Loading accounts..." : "Choose an account"}</option>{accounts.map((account) => <option key={account.wabaId} value={account.wabaId}>{account.businessName || account.displayPhoneNumber || account.wabaId} · {account.displayPhoneNumber || account.phoneNumberId}</option>)}</select></label>

              <label>Approved template<select required value={`${form.templateName}:${form.language}`} disabled={!selectedWabaId} onChange={(event) => { const template = approvedTemplates.find((item) => `${item.name}:${item.language}` === event.target.value); setCampaignPreview(null); setVariableMappings({}); setTrackingTargets({}); setForm((current) => ({ ...current, templateName: template?.name || "", language: template?.language || "", components: "[]" })); }}><option value="">Choose an approved template</option>{approvedTemplates.map((template) => <option key={template._id} value={`${template.name}:${template.language}`}>{template.name} · {template.language}</option>)}</select></label>
              {variableSlots.length > 0 && <section className="campaign-variable-mappings"><b>Personalize template variables</b><p>Map every placeholder to a saved contact field. Preview checks all selected contacts and reports missing or overlong values before campaign creation.</p>{variableSlots.map((slot) => <label key={slot.key}>{slot.componentType === "HEADER" ? "Header" : "Body"} variable {`{{${slot.number}}}`}<select required value={variableMappings[slot.key] || ""} onChange={(event) => { setCampaignPreview(null); setVariableMappings((current) => ({ ...current, [slot.key]: event.target.value })); }}><option value="">Choose a contact field</option><option value="name">Name</option><option value="phone">Phone</option><option value="email">Email</option><option value="segment">Segment</option>{audienceAttributes.map((attribute) => <option key={attribute._id} value={`attribute:${attribute.key}`}>{attribute.label}</option>)}</select></label>)}</section>}
              {trackedButtonSlots.length > 0 && <section className="campaign-variable-mappings"><b>Track URL button clicks</b><p>These approved URL buttons use the Loopline redirect path. Add the destination URL; each recipient gets a unique tracked link.</p>{trackedButtonSlots.map((slot) => <label key={slot.key}>{slot.label} destination<input type="url" required value={trackingTargets[slot.key] || ""} onChange={(event) => { setCampaignPreview(null); setTrackingTargets((current) => ({ ...current, [slot.key]: event.target.value })); }} placeholder="https://your-store.example/product" /><small>Approved template URL: {slot.templateUrl}</small></label>)}</section>}

              <label>
                Audience
                <select value={audienceType} onChange={(event) => { setCampaignPreview(null); setAudienceType(event.target.value as typeof audienceType); setAudienceValue(""); }}>
                  <option value="manual">Selected contacts</option>
                  <option value="all">All opted-in contacts</option>
                  <option value="tag">Contacts with a tag</option>
                  <option value="segment">Saved segment</option>
                  <option value="campaign">Retarget a previous campaign</option>
                </select>
              </label>
              {audienceType === "manual" && <label>Recipient phone numbers<textarea required rows={5} value={form.recipients} onChange={(event) => updateForm("recipients", event.target.value)} placeholder="+919876543210&#10;+919876543211" /><small>Use saved contacts. The server checks each contact&apos;s current consent and suppression status before saving and again before sending.</small></label>}
              {audienceType === "tag" && <label>Contact tag<select required value={audienceValue} onChange={(event) => { setCampaignPreview(null); setAudienceValue(event.target.value); }}><option value="">Choose a tag</option>{audienceTags.map((tag) => <option key={tag._id} value={tag.name}>{tag.name}</option>)}</select></label>}
              {audienceType === "segment" && <label>Saved segment<select required value={audienceValue} onChange={(event) => { setCampaignPreview(null); setAudienceValue(event.target.value); }}><option value="">Choose a segment</option>{audienceSegments.map((segment) => <option key={segment._id} value={segment._id}>{segment.name} · {segment.count} contacts</option>)}</select></label>}
              {audienceType === "campaign" && <>
                <label>Previous campaign<select required value={audienceValue} onChange={(event) => { setCampaignPreview(null); setAudienceValue(event.target.value); }}><option value="">Choose a previous campaign</option>{campaigns.filter((campaign) => !["draft", "scheduled", "cancelled"].includes(campaign.status)).map((campaign) => <option key={getCampaignId(campaign)} value={getCampaignId(campaign)}>{campaign.name} · {campaign.status}</option>)}</select></label>
                <label>Retarget recipients<select value={audienceCampaignFilter} onChange={(event) => { setCampaignPreview(null); setAudienceCampaignFilter(event.target.value as typeof audienceCampaignFilter); }}><option value="sent">Sent</option><option value="delivered">Delivered</option><option value="read">Read</option><option value="clicked">Clicked tracked URL</option><option value="replied">Replied to campaign message</option><option value="failed">Failed</option></select><small>Current WhatsApp consent is rechecked. Contacts who opted out or were suppressed are excluded.</small></label>
              </>}
              {audienceType === "all" && <p className="plan-muted">Only contacts with current WhatsApp opt-in and no opt-out or suppression are included.</p>}

              <label>
                  Additional template components (JSON)

                <textarea
                  rows={4}
                  value={form.components}
                  onChange={(event) =>
                    updateForm("components", event.target.value)
                  }
                  placeholder="[]"
                />

                <small>
                  Variable parameters are generated from the mappings above. Add other Meta components here only when your template needs them; use an empty array otherwise.
                </small>
              </label>

              <label>
                Optional scheduled date

                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(event) =>
                    updateForm("scheduledAt", event.target.value)
                  }
                />
                <small>The selected time is interpreted in {Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"} and stored as an absolute UTC time.</small>
              </label>

              <div className="notice">
                <AlertCircle size={16} />

                Only contact recipients who have provided valid
                WhatsApp consent. Use approved templates where required.
              </div>

              <button type="button" className="button button-secondary" onClick={() => void handlePreviewCampaign()} disabled={previewLoading || saving}>{previewLoading ? <><Loader2 size={16} className="spin" />Resolving audience...</> : "Preview campaign"}</button>
              {campaignPreview && <section className="campaign-preview-card" aria-live="polite"><header><b>Campaign preview</b><span>{campaignPreview.eligibleRecipients.toLocaleString()} eligible recipients</span></header><small>Sample copy from approved template · {campaignPreview.template.category} · {campaignPreview.template.language}</small>{campaignPreview.template.components.map((component, index) => component.type === "HEADER" && component.format && component.format !== "TEXT" ? <div className="campaign-preview-media" key={index}>{component.format} header</div> : component.type === "BODY" ? <p key={index}>{component.text}</p> : component.type === "HEADER" ? <b key={index}>{component.text}</b> : component.type === "FOOTER" ? <small key={index}>{component.text}</small> : component.type === "BUTTONS" ? <div className="campaign-preview-buttons" key={index}>{component.buttons?.map((button, buttonIndex) => <span key={buttonIndex}>{button.text}</span>)}</div> : null)}<small>Variable examples use the first eligible contact. Each recipient receives parameters resolved from their own saved contact fields.</small></section>}

              <div className="modal-actions">

                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="button button-primary"
                  disabled={saving || !campaignPreview}
                >
                  {saving ? (
                    <>
                      <Loader2 size={16} className="spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      Create campaign
                    </>
                  )}
                </button>

              </div>

            </form>
          </section>
        </div>
      )}

      {/* ANALYTICS MODAL */}

      {analyticsOpen && (
        <div className="modal-shade">

          <section className="modal campaign-analytics-modal">

            <header>
              <div>
                <span className="eyebrow">CAMPAIGN REPORT</span>

                <h2>{selectedCampaign?.name}</h2>

                <p>Campaign delivery and engagement statistics.</p>
              </div>

              <button
                className="icon-button"
                onClick={() => setAnalyticsOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>

            {analyticsLoading ? (
              <div className="campaign-loading">
                <Loader2 size={24} className="spin" />
                Loading analytics...
              </div>
            ) : analytics ? (
              <div className="analytics-grid">

                <div>
                  <span>Total recipients</span>
                  <strong>
                    {analytics.totalRecipients ?? analytics.total ?? 0}
                  </strong>
                </div>

                <div>
                  <span>Pending</span>
                  <strong>{analytics.pending ?? 0}</strong>
                </div>

                <div>
                  <span>Sent</span>
                  <strong>{analytics.sent ?? 0}</strong>
                </div>

                <div>
                  <span>Delivered</span>
                  <strong>{analytics.delivered ?? 0}</strong>
                </div>

                <div>
                  <span>Read</span>
                  <strong>{analytics.read ?? 0}</strong>
                </div>

                <div>
                  <span>Failed</span>
                  <strong>{analytics.failed ?? 0}</strong>
                </div>

                <div>
                  <span>Unconfirmed</span>
                  <strong>{analytics.unknown ?? 0}</strong>
                </div>

                <div>
                  <span>Recipients replied</span>
                  <strong>{analytics.replied ?? 0}</strong>
                  <small>{analytics.replyCount ?? 0} reply messages</small>
                </div>

                <div>
                  <span>Recipients clicked</span>
                  <strong>{analytics.clicked ?? 0}</strong>
                  <small>{analytics.clickCount ?? 0} link opens</small>
                </div>

                <div>
                  <span>Conversions</span>
                  <strong>{analytics.conversionCount ?? 0}</strong>
                  <small>{(analytics.conversionsByCurrency || []).map((conversion) => `${conversion.currency} ${conversion.value.toLocaleString()} (${conversion.count})`).join(" · ") || "No conversion value recorded"}</small>
                </div>

              </div>
            ) : (
              <p>No analytics available.</p>
            )}

            <div className="modal-actions">
              <button
                className="button button-secondary"
                onClick={() => setAnalyticsOpen(false)}
              >
                Close
              </button>
            </div>

          </section>
        </div>
      )}

    </div>
  );
}
