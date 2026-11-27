"use client";

import { useEffect, useState } from "react";

import {
  Trash2,
  X,
  Zap,
  MessageSquare,
  Clock,
  GitBranch,
} from "lucide-react";

import type {
  Workflow,
  WorkflowStep,
  CreateWorkflowData,
  WorkflowTrigger,
} from "../types/workflow.types";
import { getConnectedWhatsAppAccounts, getTemplates, type WhatsAppBusinessAccount } from "../../../lib/templateApi";
import type { Template } from "../../../types/template";
import { fetchContactDefinitions, fetchContactSegments, type ContactSegment } from "../../contacts/services/contactApi";
import type { ContactAttributeDefinition, ContactTagDefinition } from "../../contacts/types";
import { getWorkflows } from "../api/workflowApi";


interface Props {
  workflow: Workflow | null;

  onSave: (data: CreateWorkflowData, id?: string) => Promise<void>;

  onClose: () => void;
}


const emptyWorkflow: CreateWorkflowData = {
  name: "",
  description: "",

  phoneNumberId: "",

  trigger: {
    type: "any_message",
    keywords: [],
    matchType: "contains",
  },

  steps: [],
};

const toLocalDateTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function SendPolicyFields({ step, index, updateStep }: { step: WorkflowStep; index: number; updateStep: (index: number, updates: Partial<WorkflowStep>) => void }) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm">Retries after explicit rate limits<input type="number" min="0" max="5" className="mt-2 w-full rounded-lg border p-3" value={step.retryMax ?? 0} onChange={(event) => updateStep(index, { retryMax: Number(event.target.value) })} /></label>
    <label className="text-sm">Send timeout (seconds)<input type="number" min="1" max="120" className="mt-2 w-full rounded-lg border p-3" value={step.timeoutSeconds ?? 30} onChange={(event) => updateStep(index, { timeoutSeconds: Number(event.target.value) })} /></label>
    <small className="text-gray-500 sm:col-span-2">Only confirmed rate limit rejections are retried. If WhatsApp may have accepted a message but the result is unclear, the run is marked unknown to prevent a duplicate.</small>
  </div>;
}


export default function WorkflowBuilder({
  workflow,
  onSave,
  onClose,
}: Props) {

  const [form, setForm] = useState<CreateWorkflowData>(() => workflow ? {
    name: workflow.name,
    description: workflow.description,
    phoneNumberId: workflow.phoneNumberId,
    trigger: { ...workflow.trigger, scheduledAt: toLocalDateTime(workflow.trigger.scheduledAt), keywords: [...(workflow.trigger.keywords || [])] },
    steps: workflow.steps.map((step) => ({ ...step, ...(step.type === "send_template" ? { componentsText: JSON.stringify(step.components || [], null, 2) } : {}) })),
  } : emptyWorkflow);

  const [keywordInput, setKeywordInput] = useState("");

  const [saving, setSaving] = useState(false);
  const [accounts, setAccounts] = useState<WhatsAppBusinessAccount[]>([]);
  const [approvedTemplates, setApprovedTemplates] = useState<Template[]>([]);
  const [contactTags, setContactTags] = useState<ContactTagDefinition[]>([]);
  const [contactAttributes, setContactAttributes] = useState<ContactAttributeDefinition[]>([]);
  const [contactSegments, setContactSegments] = useState<ContactSegment[]>([]);
  const [availableWorkflows, setAvailableWorkflows] = useState<Workflow[]>([]);

  useEffect(() => {
    getConnectedWhatsAppAccounts().then((items) => {
      setAccounts(items);
      if (!workflow && items.length === 1) setForm((current) => ({ ...current, phoneNumberId: items[0].phoneNumberId }));
    }).catch((error) => alert(error instanceof Error ? error.message : "Unable to load WhatsApp accounts."));
  }, [workflow]);

  useEffect(() => {
    const account = accounts.find((item) => item.phoneNumberId === form.phoneNumberId);
    if (!account) return;
    getTemplates(account.wabaId).then((items) => setApprovedTemplates(items.filter((template) => template.status.toUpperCase() === "APPROVED")))
      .catch((error) => alert(error instanceof Error ? error.message : "Unable to load approved templates."));
  }, [accounts, form.phoneNumberId]);

  useEffect(() => {
    fetchContactDefinitions().then(({ tags, attributes }) => { setContactTags(tags); setContactAttributes(attributes); })
      .catch((error) => alert(error instanceof Error ? error.message : "Unable to load contact fields."));
    fetchContactSegments().then(setContactSegments)
      .catch((error) => alert(error instanceof Error ? error.message : "Unable to load saved segments."));
    getWorkflows().then(setAvailableWorkflows)
      .catch((error) => alert(error instanceof Error ? error.message : "Unable to load workflows."));
  }, []);


  function addStep(type: WorkflowStep["type"]) {

    const step: WorkflowStep = {

      type,

      value: "",

      operator: "contains",

      text: "",

      seconds: 5,
      components: [],
      componentsText: "[]",

      onFalse: "stop",

    };

    setForm((current) => ({

      ...current,

      steps: [...current.steps, step],

    }));

  }


  function applyStarter(starter: string) {
    if (starter === "faq_follow_up") {
      setForm((current) => ({ ...current, trigger: { type: "keyword", keywords: ["hours"], matchType: "contains" }, steps: [
        { type: "send_text", text: "Thanks for reaching out. Our team will follow up shortly.", retryMax: 0, timeoutSeconds: 30 },
        { type: "delay", seconds: 3600 },
        { type: "send_text", text: "Do you still need help? Reply here and our team can assist.", retryMax: 0, timeoutSeconds: 30 },
      ] }));
    } else if (starter === "reply_handoff") {
      setForm((current) => ({ ...current, trigger: { type: "event", keywords: [], matchType: "contains", eventType: "campaign_replied" }, steps: [
        { type: "human_handoff", text: "Customer replied to a campaign.", retryMax: 0, timeoutSeconds: 30 },
      ] }));
    } else if (starter === "agent_request") {
      setForm((current) => ({ ...current, trigger: { type: "any_message", keywords: [], matchType: "contains" }, steps: [
        { type: "condition", value: "agent", operator: "contains", onFalse: "stop", trueNextStep: 1, falseNextStep: -1 },
        { type: "human_handoff", text: "Customer asked to speak with an agent.", retryMax: 0, timeoutSeconds: 30 },
      ] }));
    }
  }

  function updateStep(
    index: number,
    updates: Partial<WorkflowStep>
  ) {

    setForm((current) => ({

      ...current,

      steps: current.steps.map((step, i) =>
        i === index
          ? { ...step, ...updates }
          : step
      ),

    }));

  }

  function getBranchValue(step: WorkflowStep, branch: "trueNextStep" | "falseNextStep", stepIndex: number) {
    const target = step[branch];
    if (target !== undefined && target !== null) return target < 0 ? "end" : `step:${target}`;
    if (branch === "falseNextStep") {
      if (step.onFalse === "stop") return "end";
      if (step.onFalse === "skip_next") return stepIndex + 2 < form.steps.length ? `step:${stepIndex + 2}` : "end";
    }
    return "next";
  }

  function updateBranch(stepIndex: number, branch: "trueNextStep" | "falseNextStep", value: string) {
    const target = value === "end" ? -1 : value.startsWith("step:") ? Number(value.slice(5)) : null;
    updateStep(stepIndex, { [branch]: target, ...(branch === "falseNextStep" && target === null ? { onFalse: "continue" } : {}) });
  }


  function removeStep(index: number) {

    setForm((current) => {
      const steps = current.steps.filter((_, i) => i !== index).map((step) => {
        const remap = (target?: number | null) => {
          if (target == null || target < 0) return target;
          if (target < index) return target;
          if (target > index) return target - 1;
          return index < current.steps.length - 1 ? index : -1;
        };
        return { ...step, trueNextStep: remap(step.trueNextStep), falseNextStep: remap(step.falseNextStep) };
      });
      return { ...current, steps };
    });

  }


  function addKeyword() {

    const keyword = keywordInput.trim();

    if (!keyword) return;

    if (form.trigger.keywords.includes(keyword)) return;

    setForm((current) => ({

      ...current,

      trigger: {

        ...current.trigger,

        keywords: [
          ...current.trigger.keywords,
          keyword,
        ],

      },

    }));

    setKeywordInput("");

  }


  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    if (!form.name.trim()) {
      alert("Enter a workflow name");
      return;
    }

    if (!form.phoneNumberId.trim()) {
      alert("Enter your WhatsApp Phone Number ID");
      return;
    }

    if (
      form.trigger.type === "keyword" &&
      form.trigger.keywords.length === 0
    ) {
      alert("Add at least one trigger keyword");
      return;
    }

    if (form.steps.length === 0) {
      alert("Add at least one workflow step");
      return;
    }

    let steps: WorkflowStep[];
    try {
      steps = form.steps.map((step) => {
        if (step.type !== "send_template") return step;
        const components = JSON.parse(step.componentsText || "[]");
        if (!Array.isArray(components)) throw new Error("Template components must be a JSON array.");
        return { ...step, components, componentsText: undefined };
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : "Template components are invalid.");
      return;
    }

    let trigger: WorkflowTrigger = { ...form.trigger };
    if (form.trigger.type === "scheduled") {
      const scheduledAt = new Date(form.trigger.scheduledAt || "");
      if (Number.isNaN(scheduledAt.getTime())) { alert("Choose a valid scheduled date and time."); return; }
      trigger = { ...form.trigger, scheduledAt: scheduledAt.toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" };
    }

    try {

      setSaving(true);

      await onSave(
        { ...form, trigger, steps },
        workflow?._id
      );

      onClose();

    } catch (error) {

      alert(
        error instanceof Error
          ? error.message
          : "Failed to save workflow"
      );

    } finally {

      setSaving(false);

    }

  }


  return (

    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6">

        <div className="mb-6 flex items-center justify-between">

          <div>

            <h2 className="text-2xl font-bold">

              {workflow ? "Edit workflow" : "Create workflow"}

            </h2>

            <p className="mt-1 text-sm text-gray-500">

              Build your WhatsApp automation.

            </p>

          </div>


          <button onClick={onClose} aria-label="Close builder">

            <X />

          </button>

        </div>


        <form onSubmit={handleSubmit} className="space-y-6">


          {/* BASIC INFORMATION */}

          <section className="space-y-3">

            <h3 className="font-semibold">
              Basic information
            </h3>

            <input
              className="w-full rounded-lg border p-3"
              placeholder="Workflow name"
              value={form.name}
              onChange={(e) =>
                setForm({
                  ...form,
                  name: e.target.value,
                })
              }
              required
            />

            <textarea
              className="w-full rounded-lg border p-3"
              placeholder="Describe this workflow"
              value={form.description}
              onChange={(e) =>
                setForm({
                  ...form,
                  description: e.target.value,
                })
              }
            />

            <label className="block text-sm font-medium">Connected WhatsApp account<select className="mt-2 w-full rounded-lg border p-3" value={form.phoneNumberId} onChange={(e) => { setApprovedTemplates([]); setForm({ ...form, phoneNumberId: e.target.value }); }} required><option value="">Choose a connected number</option>{accounts.map((account) => <option key={account.phoneNumberId} value={account.phoneNumberId}>{account.businessName || account.displayPhoneNumber || account.phoneNumberId} · {account.displayPhoneNumber || account.phoneNumberId}</option>)}</select></label>

            <label className="block text-sm font-medium">Start from a workflow template<select className="mt-2 w-full rounded-lg border p-3" value="" onChange={(event) => applyStarter(event.target.value)}><option value="">Choose a reusable starter (optional)</option><option value="faq_follow_up">Keyword reply with delayed follow-up</option><option value="reply_handoff">Route campaign replies to an agent</option><option value="agent_request">Hand off when a customer asks for an agent</option></select></label>

          </section>


          {/* TRIGGER */}

          <section className="space-y-4 rounded-xl border p-5">

            <h3 className="flex items-center gap-2 font-semibold">

              <Zap size={18} />

              When should this workflow start?

            </h3>


            <select
              className="w-full rounded-lg border p-3"
              value={form.trigger.type}
              onChange={(e) =>

                setForm({

                  ...form,

                  trigger: {

                    ...form.trigger,

                    type: e.target.value as WorkflowTrigger["type"],

                  },

                })

              }
            >

              <option value="any_message">
                Any incoming message
              </option>

              <option value="keyword">
                Specific keyword
              </option>
              <option value="scheduled">One-time scheduled message</option>
              <option value="event">Campaign event</option>

            </select>

            <label className="block text-sm font-medium">Limit this trigger to a saved segment (optional)
              <select className="mt-2 w-full rounded-lg border p-3" value={form.trigger.segmentId || ""} onChange={(event) => setForm((current) => ({ ...current, trigger: { ...current.trigger, segmentId: event.target.value || null } }))}>
                <option value="">All matching contacts</option>
                {contactSegments.map((segment) => <option key={segment._id} value={segment._id}>{segment.name} · {segment.count} contacts</option>)}
              </select>
              <small className="text-gray-500">Membership is checked against the latest saved contact data when the workflow trigger fires.</small>
            </label>

            {form.trigger.type === "scheduled" && <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Customer phone number<input className="mt-2 w-full rounded-lg border p-3" value={form.trigger.customerNumber || ""} onChange={(event) => setForm((current) => ({ ...current, trigger: { ...current.trigger, customerNumber: event.target.value } }))} placeholder="15551234567" required /></label>
              <label className="text-sm font-medium">Run at<input type="datetime-local" className="mt-2 w-full rounded-lg border p-3" value={form.trigger.scheduledAt || ""} onChange={(event) => setForm((current) => ({ ...current, trigger: { ...current.trigger, scheduledAt: event.target.value } }))} required /><small className="text-gray-500">Uses your local time zone ({Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}).</small></label>
            </div>}

            {form.trigger.type === "event" && <label className="block text-sm font-medium">Start on<select className="mt-2 w-full rounded-lg border p-3" value={form.trigger.eventType || "campaign_clicked"} onChange={(event) => setForm((current) => ({ ...current, trigger: { ...current.trigger, eventType: event.target.value as WorkflowTrigger["eventType"] } }))}><optgroup label="Campaign"><option value="campaign_clicked">Campaign link clicked</option><option value="campaign_replied">Campaign reply received</option><option value="campaign_conversion">Campaign conversion recorded</option></optgroup><optgroup label="Commerce"><option value="order_created">Order created</option><option value="order_paid">Order paid</option><option value="order_fulfilled">Order fulfilled</option><option value="order_cancelled">Order cancelled</option><option value="cart_abandoned">Cart abandoned</option><option value="payment_received">Payment received</option></optgroup></select></label>}


            {form.trigger.type === "keyword" && (

              <>

                <div className="flex gap-2">

                  <input
                    className="flex-1 rounded-lg border p-3"
                    placeholder="Enter keyword"
                    value={keywordInput}
                    onChange={(e) =>
                      setKeywordInput(e.target.value)
                    }
                  />

                  <button
                    type="button"
                    onClick={addKeyword}
                    className="rounded-lg bg-blue-600 px-4 text-white"
                  >
                    Add
                  </button>

                </div>


                <div className="flex flex-wrap gap-2">

                  {form.trigger.keywords.map((keyword) => (

                    <button
                      type="button"
                      key={keyword}
                      onClick={() =>

                        setForm((current) => ({

                          ...current,

                          trigger: {

                            ...current.trigger,

                            keywords:
                              current.trigger.keywords.filter(
                                (item) => item !== keyword
                              ),

                          },

                        }))

                      }
                      className="rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-700"
                    >
                      {keyword} ×
                    </button>

                  ))}

                </div>


                <label className="block text-sm font-medium">

                  Keyword matching

                  <select
                    className="mt-2 w-full rounded-lg border p-3"
                    value={form.trigger.matchType}
                    onChange={(e) =>
                      setForm({

                        ...form,

                        trigger: {

                          ...form.trigger,

                          matchType: e.target.value as
                            "contains" | "exact",

                        },

                      })
                    }
                  >

                    <option value="contains">
                      Contains keyword
                    </option>

                    <option value="exact">
                      Exact match
                    </option>

                  </select>

                </label>

              </>

            )}

          </section>


          {/* WORKFLOW STEPS */}

          <section className="space-y-4">

            <h3 className="font-semibold">
              Automation steps
            </h3>


            {form.steps.map((step, index) => (

              <div
                key={index}
                className="rounded-xl border p-4 space-y-3"
              >

                <div className="flex justify-between">

                  <b>Step {index + 1}</b>

                  <button
                    type="button"
                    onClick={() => removeStep(index)}
                  >
                    <Trash2 size={16} />
                  </button>

                </div>


                {step.type === "condition" && (

                  <>

                    <div className="flex items-center gap-2 text-sm font-medium">

                      <GitBranch size={16} />

                      Condition

                    </div>

                    <input
                      className="w-full rounded-lg border p-3"
                      placeholder="Message should contain..."
                      value={step.value || ""}
                      onChange={(e) =>
                        updateStep(index, {
                          value: e.target.value,
                        })
                      }
                    />

                    <select
                      className="w-full rounded-lg border p-3"
                      value={step.operator || "contains"}
                      onChange={(e) =>
                        updateStep(index, {
                          operator: e.target.value as
                            "contains" | "equals",
                        })
                      }
                    >

                      <option value="contains">
                        Contains
                      </option>

                      <option value="equals">
                        Equals
                      </option>

                    </select>

                    {(["trueNextStep", "falseNextStep"] as const).map((branch) => <label key={branch} className="block text-sm">If {branch === "trueNextStep" ? "true" : "false"}, go to<select className="mt-2 w-full rounded-lg border p-3" value={getBranchValue(step, branch, index)} onChange={(event) => updateBranch(index, branch, event.target.value)}><option value="next">Next step</option><option value="end">End workflow</option>{form.steps.map((candidate, targetIndex) => targetIndex > index && <option key={targetIndex} value={`step:${targetIndex}`}>Step {targetIndex + 1}: {candidate.type.replace("_", " ")}</option>)}</select></label>)}

                  </>

                )}


                {step.type === "send_text" && (

                  <>

                    <div className="flex items-center gap-2 font-medium">

                      <MessageSquare size={16} />

                      Send WhatsApp message

                    </div>

                    <textarea
                      className="w-full rounded-lg border p-3"
                      placeholder="Enter your automated WhatsApp message"
                      value={step.text || ""}
                      onChange={(e) =>
                        updateStep(index, {
                          text: e.target.value,
                        })
                      }
                      required
                    />

                    <SendPolicyFields step={step} index={index} updateStep={updateStep} />

                  </>

                )}

                {step.type === "send_template" && <><div className="font-medium">Send approved WhatsApp template</div><select className="w-full rounded-lg border p-3" required value={`${step.templateName || ""}:${step.language || ""}`} onChange={(event) => { const template = approvedTemplates.find((item) => `${item.name}:${item.language}` === event.target.value); updateStep(index, { templateName: template?.name || "", language: template?.language || "" }); }}><option value="">Choose an approved template</option>{approvedTemplates.map((template) => <option key={template._id} value={`${template.name}:${template.language}`}>{template.name} · {template.language}</option>)}</select><textarea className="w-full rounded-lg border p-3" rows={4} value={step.componentsText || "[]"} onChange={(event) => updateStep(index, { componentsText: event.target.value })} placeholder="Template parameter components as JSON" /><small className="text-gray-500">Enter the parameter components required by the approved template.</small><SendPolicyFields step={step} index={index} updateStep={updateStep} /></>}


                {step.type === "delay" && (

                  <>

                    <div className="flex items-center gap-2 font-medium">

                      <Clock size={16} />

                      Delay

                    </div>

                    <label className="text-sm">

                      Delay duration (seconds)

                      <input
                        type="number"
                        min="0"
                        className="mt-2 w-full rounded-lg border p-3"
                        value={step.seconds ?? 5}
                        onChange={(e) =>
                          updateStep(index, {
                            seconds: Number(e.target.value),
                          })
                        }
                      />

                    </label>

                  </>

                )}

                {(step.type === "add_tag" || step.type === "remove_tag") && <label className="block text-sm font-medium">Contact tag<select className="mt-2 w-full rounded-lg border p-3" required value={step.value || ""} onChange={(event) => updateStep(index, { value: event.target.value })}><option value="">Choose a workspace tag</option>{contactTags.map((tag) => <option key={tag._id} value={tag.name}>{tag.name}</option>)}</select></label>}

                {step.type === "update_attribute" && <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Contact attribute<select className="mt-2 w-full rounded-lg border p-3" required value={step.attributeKey || ""} onChange={(event) => { const definition = contactAttributes.find((item) => item.key === event.target.value); updateStep(index, { attributeKey: event.target.value, attributeValue: definition?.type === "boolean" ? "false" : "" }); }}><option value="">Choose a workspace attribute</option>{contactAttributes.map((attribute) => <option key={attribute._id} value={attribute.key}>{attribute.label} · {attribute.type}</option>)}</select></label>{(() => { const definition = contactAttributes.find((item) => item.key === step.attributeKey); if (!definition) return null; const rawValue = String(step.attributeValue ?? ""); return <label className="text-sm font-medium">New value{definition.type === "boolean" ? <select className="mt-2 w-full rounded-lg border p-3" value={rawValue || "false"} onChange={(event) => updateStep(index, { attributeValue: event.target.value })}><option value="true">True</option><option value="false">False</option></select> : <input type={definition.type === "number" ? "number" : definition.type === "date" ? "date" : "text"} className="mt-2 w-full rounded-lg border p-3" value={definition.type === "date" ? rawValue.slice(0, 10) : rawValue} onChange={(event) => updateStep(index, { attributeValue: event.target.value })} required />}</label>; })()}</div>}

                {step.type === "add_note" && <label className="block text-sm font-medium">Contact note<textarea className="mt-2 w-full rounded-lg border p-3" rows={3} maxLength={2000} value={step.text || ""} onChange={(event) => updateStep(index, { text: event.target.value })} required /></label>}

                {step.type === "assign_agent" && <p className="text-sm text-gray-600">Assigns an unassigned conversation using the workspace availability, routing group, and working-hour rules.</p>}
                {step.type === "human_handoff" && <><p className="text-sm text-gray-600">Reopens the inbox conversation, raises its priority, and routes it to an available agent when one is eligible.</p><label className="block text-sm">Handoff note (optional)<textarea className="mt-2 w-full rounded-lg border p-3" rows={2} maxLength={500} value={step.text || ""} onChange={(event) => updateStep(index, { text: event.target.value })} /></label></>}
                {step.type === "start_workflow" && <label className="block text-sm font-medium">Active child workflow<select className="mt-2 w-full rounded-lg border p-3" required value={step.workflowId || ""} onChange={(event) => updateStep(index, { workflowId: event.target.value })}><option value="">Choose an active workflow</option>{availableWorkflows.filter((item) => item.status === "active" && item.phoneNumberId === form.phoneNumberId && item._id !== workflow?._id).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select><small className="text-gray-500">Cycles are rejected at runtime; a workflow can run at most once in a child chain.</small></label>}
                {step.type === "webhook" && <div className="space-y-3"><label className="block text-sm font-medium">HTTPS endpoint URL<input type="url" className="mt-2 w-full rounded-lg border p-3" placeholder="https://hooks.example.com/loopline" value={step.webhookUrl || ""} onChange={(event) => updateStep(index, { webhookUrl: event.target.value })} required /></label><label className="block text-sm font-medium">Signing secret<input type="password" autoComplete="new-password" className="mt-2 w-full rounded-lg border p-3" placeholder={step.webhookSecretConfigured ? "Saved secret is kept; enter a replacement if needed" : "At least 16 characters"} value={step.webhookSecret || ""} onChange={(event) => updateStep(index, { webhookSecret: event.target.value })} required={!step.webhookSecretConfigured} minLength={16} maxLength={256} /></label><small className="text-gray-500">The signed JSON includes the customer phone and trigger message text. Use an endpoint you control. Loopline signs the body with HMAC SHA-256 in X-Loopline-Signature and sends an Idempotency-Key. Only public HTTPS hosts on port 443 are allowed.</small><SendPolicyFields step={step} index={index} updateStep={updateStep} /></div>}

              </div>

            ))}


            {/* ADD STEP BUTTONS */}

            <div className="flex flex-wrap gap-2">

              <button
                type="button"
                onClick={() => addStep("condition")}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <GitBranch size={14} className="inline mr-1" />
                Add condition
              </button>


              <button
                type="button"
                onClick={() => addStep("send_text")}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <MessageSquare size={14} className="inline mr-1" />
                Add message
              </button>

              <button type="button" onClick={() => addStep("send_template")} className="rounded-lg border px-3 py-2 text-sm"><MessageSquare size={14} className="inline mr-1" />Add approved template</button>


              <button
                type="button"
                onClick={() => addStep("delay")}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <Clock size={14} className="inline mr-1" />
                Add delay
              </button>

              <button type="button" onClick={() => addStep("add_tag")} className="rounded-lg border px-3 py-2 text-sm">Add contact tag</button>
              <button type="button" onClick={() => addStep("remove_tag")} className="rounded-lg border px-3 py-2 text-sm">Remove contact tag</button>
              <button type="button" onClick={() => addStep("update_attribute")} className="rounded-lg border px-3 py-2 text-sm">Update attribute</button>
              <button type="button" onClick={() => addStep("add_note")} className="rounded-lg border px-3 py-2 text-sm">Add contact note</button>
              <button type="button" onClick={() => addStep("assign_agent")} className="rounded-lg border px-3 py-2 text-sm">Assign available agent</button>
              <button type="button" onClick={() => addStep("human_handoff")} className="rounded-lg border px-3 py-2 text-sm">Hand off to an agent</button>
              <button type="button" onClick={() => addStep("start_workflow")} className="rounded-lg border px-3 py-2 text-sm">Start another workflow</button>
              <button type="button" onClick={() => addStep("webhook")} className="rounded-lg border px-3 py-2 text-sm">Call HTTPS webhook</button>

            </div>

          </section>


          {/* ACTIONS */}

          <div className="flex justify-end gap-3 border-t pt-5">

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-5 py-2"
            >
              Cancel
            </button>


            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-green-700 px-5 py-2 text-white disabled:opacity-50"
            >

              {saving
                ? "Saving..."
                : workflow
                  ? "Update workflow"
                  : "Save workflow"
              }

            </button>

          </div>

        </form>

      </div>

    </div>

  );

}
