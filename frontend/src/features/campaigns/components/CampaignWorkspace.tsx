"use client";

import { useEffect, useState, type FormEvent } from "react";

import {
  Plus,
  RefreshCw,
  Play,
  Pause,
  Trash2,
  BarChart3,
  X,
  Send,
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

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

  const [form, setForm] = useState(initialForm);

  const [consentConfirmed, setConsentConfirmed] = useState(false);

  const [analyticsOpen, setAnalyticsOpen] = useState(false);

  const [analytics, setAnalytics] =
    useState<CampaignAnalytics | null>(null);

  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [selectedCampaign, setSelectedCampaign] =
    useState<Campaign | null>(null);

  useEffect(() => {
    if (campaigns.length > 0) {
      return;
    }
  }, [campaigns]);

  function updateForm(
    field: keyof typeof initialForm,
    value: string,
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  // CREATE CAMPAIGN
  async function handleCreateCampaign(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!consentConfirmed) {
      notify("Please confirm that every recipient has opted in.");
      return;
    }

    const recipientPhones = form.recipients
      .split(/[\n,;]+/)
      .map((phone) => phone.trim())
      .filter(Boolean);

    if (recipientPhones.length === 0) {
      notify("Please add at least one recipient.");
      return;
    }

    const recipients = recipientPhones.map((phone) => ({
      phone,
      optedIn: true,
    }));

    let components: unknown[];

    try {
      const parsed = JSON.parse(form.components || "[]");

      if (!Array.isArray(parsed)) {
        throw new Error("Components must be a JSON array.");
      }

      components = parsed;
    } catch {
      notify("Components must contain valid JSON array data.");
      return;
    }

    const payload: CreateCampaignPayload = {
      name: form.name.trim(),
      description: form.description.trim(),

      type: form.type,

      templateName: form.templateName.trim(),
      language: form.language.trim(),

      phoneNumberId: form.phoneNumberId.trim(),

      components,

      recipients,

      ...(form.scheduledAt
        ? {
            scheduledAt: new Date(form.scheduledAt).toISOString(),
          }
        : {}),
    };

    try {
      setSaving(true);

      await createCampaign(payload);

      await onCampaignsChange();

      setForm(initialForm);
      setConsentConfirmed(false);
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
      total + (campaign.recipients?.length || 0),
    0,
  );

  const runningCount = campaigns.filter(
    (campaign) => campaign.status === "running",
  ).length;

  const completedCount = campaigns.filter(
    (campaign) => campaign.status === "completed",
  ).length;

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
            onClick={() => setCreateOpen(true)}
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
              onClick={() => setCreateOpen(true)}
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
                        {campaign.recipients?.length || 0}
                      </td>

                      <td>
                        <StatusBadge status={campaign.status} />
                      </td>

                      <td>
                        {formatDate(campaign.createdAt)}
                      </td>

                      <td>
                        <div className="campaign-actions">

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

              <div className="campaign-form-grid">

                <label>
                  WhatsApp template name

                  <input
                    required
                    value={form.templateName}
                    onChange={(event) =>
                      updateForm("templateName", event.target.value)
                    }
                    placeholder="approved_template_name"
                  />
                </label>

                <label>
                  Template language

                  <input
                    required
                    value={form.language}
                    onChange={(event) =>
                      updateForm("language", event.target.value)
                    }
                    placeholder="en"
                  />
                </label>

              </div>

              <label>
                WhatsApp phone number ID

                <input
                  required
                  value={form.phoneNumberId}
                  onChange={(event) =>
                    updateForm("phoneNumberId", event.target.value)
                  }
                  placeholder="Meta WhatsApp Phone Number ID"
                />

                <small>
                  Use the phone number ID from your connected
                  WhatsApp Business account.
                </small>
              </label>

              <label>
                Recipients

                <textarea
                  required
                  rows={5}
                  value={form.recipients}
                  onChange={(event) =>
                    updateForm("recipients", event.target.value)
                  }
                  placeholder={
                    "+919876543210&#10;+919876543211&#10;+919876543212"
                  }
                />

                <small>
                  Enter one phone number per line, or separate them
                  with commas.
                </small>
              </label>

              <label>
                Template components (JSON)

                <textarea
                  rows={4}
                  value={form.components}
                  onChange={(event) =>
                    updateForm("components", event.target.value)
                  }
                  placeholder="[]"
                />

                <small>
                  Enter the Meta template components required by
                  your template. Use an empty array if none are needed.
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
              </label>

              <label className="consent">
                <input
                  type="checkbox"
                  checked={consentConfirmed}
                  onChange={(event) =>
                    setConsentConfirmed(event.target.checked)
                  }
                />

                I confirm that every recipient listed above has
                explicitly opted in to receive WhatsApp messages.
              </label>

              <div className="notice">
                <AlertCircle size={16} />

                Only contact recipients who have provided valid
                WhatsApp consent. Use approved templates where required.
              </div>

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
                  disabled={saving}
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
