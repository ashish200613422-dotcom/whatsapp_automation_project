import mongoose from "mongoose";
import Workflow from "../models/workflow.js";
import WorkflowRun from "../models/workflowRun.js";
import WhatsAppAccount from "../models/whatsappAccount.js";
import Template from "../models/templates.js";
import Contact from "../models/contacts.js";
import { ContactAttribute, ContactSegment, ContactTag } from "../models/contactMetadata.js";
import { encryptToken } from "../utils/tokenEncryption.js";

const invalid = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

const validateWorkflowInput = async (userId, input = {}, workflowId = null) => {
  const name = String(input.name || "").trim();
  const description = String(input.description || "").trim();
  const phoneNumberId = String(input.phoneNumberId || "").trim();
  if (!name || name.length > 80) throw invalid("Workflow name must be between 1 and 80 characters");
  if (description.length > 500) throw invalid("Workflow description must be at most 500 characters");
  const account = await WhatsAppAccount.findOne({ userId, phoneNumberId, status: "CONNECTED" }).select("wabaId").lean();
  if (!account) throw invalid("Choose a connected WhatsApp phone number");

  const trigger = input.trigger;
  if (!trigger || !["any_message", "keyword", "scheduled", "event"].includes(trigger.type)) throw invalid("Choose a supported workflow trigger");
  const keywords = [...new Set((Array.isArray(trigger.keywords) ? trigger.keywords : []).map((item) => String(item).trim()).filter(Boolean))].slice(0, 20);
  if (trigger.type === "keyword" && keywords.length === 0) throw invalid("Add at least one trigger keyword");
  if (keywords.some((item) => item.length > 100)) throw invalid("Trigger keywords must be at most 100 characters");
  const matchType = trigger.matchType === "exact" ? "exact" : "contains";
  let segmentId = null;
  if (trigger.segmentId) {
    if (!mongoose.Types.ObjectId.isValid(trigger.segmentId) || !await ContactSegment.exists({ _id: trigger.segmentId, userId })) {
      throw invalid("Choose a saved segment in this workspace");
    }
    segmentId = trigger.segmentId;
  }
  let validatedTrigger = { type: trigger.type, keywords, matchType, segmentId };
  if (trigger.type === "scheduled") {
    const customerNumber = String(trigger.customerNumber || "").replace(/\D/g, "");
    const scheduledAt = new Date(trigger.scheduledAt);
    const timezone = String(trigger.timezone || "UTC").trim();
    if (!/^\d{8,15}$/.test(customerNumber)) throw invalid("Scheduled workflows need a valid customer phone number");
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) throw invalid("Choose a future scheduled workflow time");
    try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { throw invalid("Choose a valid IANA timezone"); }
    const contact = await Contact.findOne({ userId, phone: customerNumber, optedIn: true, optedOut: { $ne: true }, suppressed: { $ne: true } }).select("_id").lean();
    if (!contact) throw invalid("Scheduled workflows require a saved contact with current WhatsApp consent");
    validatedTrigger = { type: "scheduled", customerNumber, scheduledAt, timezone, segmentId };
  } else if (trigger.type === "event") {
    if (!["campaign_clicked", "campaign_replied", "campaign_conversion", "order_created", "order_paid", "order_fulfilled", "order_cancelled", "cart_abandoned", "payment_received"].includes(trigger.eventType)) throw invalid("Choose a supported campaign or commerce event trigger");
    validatedTrigger = { type: "event", eventType: trigger.eventType, keywords: [], matchType, segmentId };
  }

  if (!Array.isArray(input.steps) || input.steps.length === 0 || input.steps.length > 50) throw invalid("A workflow must have between 1 and 50 steps");
  const steps = await Promise.all(input.steps.map(async (step, index) => {
    const retryMax = Number(step.retryMax ?? 0);
    const timeoutSeconds = Number(step.timeoutSeconds ?? 30);
    if (!Number.isInteger(retryMax) || retryMax < 0 || retryMax > 5) throw invalid(`Step ${index + 1} retries must be between 0 and 5`);
    if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > 120) throw invalid(`Step ${index + 1} timeout must be between 1 and 120 seconds`);
    const target = (value, label) => {
      if (value === undefined || value === null || value === "") return null;
      const nextStep = Number(value);
      if (!Number.isInteger(nextStep) || nextStep < -1 || nextStep >= input.steps.length || (nextStep !== -1 && nextStep <= index)) throw invalid(`Condition ${index + 1} ${label} path must point forward to a later step or end`);
      return nextStep;
    };
    const policy = { retryMax, timeoutSeconds };
    if (step.type === "condition") {
      const value = String(step.value || "").trim();
      if (!value || value.length > 500) throw invalid(`Condition ${index + 1} needs a value of at most 500 characters`);
      if (!["contains", "equals"].includes(step.operator)) throw invalid(`Condition ${index + 1} has an unsupported operator`);
      if (!["stop", "continue", "skip_next"].includes(step.onFalse)) throw invalid(`Condition ${index + 1} has an unsupported false path`);
      return { type: "condition", value, operator: step.operator, onFalse: step.onFalse, trueNextStep: target(step.trueNextStep, "true"), falseNextStep: target(step.falseNextStep, "false"), ...policy };
    }
    if (step.type === "send_text") {
      const text = String(step.text || "").trim();
      if (!text || text.length > 4096) throw invalid(`Message ${index + 1} must contain 1 to 4,096 characters`);
      return { type: "send_text", text, ...policy };
    }
    if (step.type === "send_template") {
      const templateName = String(step.templateName || "").trim();
      const language = String(step.language || "").trim();
      if (!templateName || !language || !Array.isArray(step.components) || step.components.length > 20) throw invalid(`Template action ${index + 1} needs an approved template and valid components`);
      return { type: "send_template", templateName, language, components: step.components, ...policy };
    }
    if (step.type === "delay") {
      const seconds = Number(step.seconds);
      if (!Number.isInteger(seconds) || seconds < 0 || seconds > 30 * 24 * 60 * 60) throw invalid(`Delay ${index + 1} must be between 0 and 30 days`);
      return { type: "delay", seconds, ...policy };
    }
    if (step.type === "add_tag" || step.type === "remove_tag") {
      const tag = String(step.value || "").trim();
      const definition = await ContactTag.findOne({ userId, name: tag }).select("name").lean();
      if (!definition) throw invalid(`Tag action ${index + 1} must use a tag defined in this workspace`);
      return { type: step.type, value: definition.name, ...policy };
    }
    if (step.type === "update_attribute") {
      const attributeKey = String(step.attributeKey || "").trim().toLowerCase();
      const definition = await ContactAttribute.findOne({ userId, key: attributeKey }).lean();
      if (!definition) throw invalid(`Attribute action ${index + 1} must use an attribute defined in this workspace`);
      let attributeValue = step.attributeValue;
      if (definition.type === "text") attributeValue = String(attributeValue ?? "");
      if (definition.type === "number") attributeValue = attributeValue === "" || attributeValue === null || attributeValue === undefined ? NaN : Number(attributeValue);
      if (definition.type === "boolean") {
        if (typeof attributeValue === "string") attributeValue = attributeValue === "true" ? true : attributeValue === "false" ? false : attributeValue;
      }
      if (definition.type === "date") {
        if (attributeValue === "" || attributeValue === null || attributeValue === undefined) throw invalid(`Attribute action ${index + 1} needs a valid date`);
        const date = new Date(attributeValue);
        attributeValue = Number.isNaN(date.getTime()) ? attributeValue : date.toISOString();
      }
      const valid = definition.type === "text" ? attributeValue.length <= 1000 : definition.type === "number" ? Number.isFinite(attributeValue) : definition.type === "boolean" ? typeof attributeValue === "boolean" : definition.type === "date" ? typeof attributeValue === "string" && !Number.isNaN(Date.parse(attributeValue)) : false;
      if (!valid) throw invalid(`Attribute action ${index + 1} value must be ${definition.type}`);
      return { type: "update_attribute", attributeKey, attributeValue, ...policy };
    }
    if (step.type === "add_note") {
      const text = String(step.text || "").trim();
      if (!text || text.length > 2000) throw invalid(`Note action ${index + 1} must contain 1 to 2,000 characters`);
      return { type: "add_note", text, ...policy };
    }
    if (step.type === "assign_agent") return { type: "assign_agent", ...policy };
    if (step.type === "human_handoff") {
      const text = String(step.text || "").trim();
      if (text.length > 500) throw invalid(`Handoff ${index + 1} note must be at most 500 characters`);
      return { type: "human_handoff", text, ...policy };
    }
    if (step.type === "start_workflow") {
      if (!mongoose.isValidObjectId(step.workflowId)) throw invalid(`Child workflow action ${index + 1} needs a valid workflow`);
      const child = await Workflow.findOne({ _id: step.workflowId, userId, phoneNumberId, status: "active", ...(workflowId ? { _id: { $ne: workflowId } } : {}) }).select("_id").lean();
      if (!child) throw invalid(`Child workflow action ${index + 1} must target a different active workflow on the same WhatsApp account`);
      return { type: "start_workflow", workflowId: child._id, ...policy };
    }
    if (step.type === "webhook") {
      let url;
      try { url = new URL(step.webhookUrl); } catch { throw invalid(`Webhook action ${index + 1} needs a valid HTTPS URL`); }
      const hostname = url.hostname.toLowerCase();
      if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") || hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || !hostname.includes(".")) {
        throw invalid(`Webhook action ${index + 1} must use a public HTTPS URL on port 443`);
      }
      const suppliedSecret = String(step.webhookSecret || "");
      const encryptedSecret = String(step.webhookSecretEncrypted || "");
      if (suppliedSecret && (suppliedSecret.length < 16 || suppliedSecret.length > 256)) throw invalid(`Webhook action ${index + 1} signing secret must contain 16 to 256 characters`);
      if (!suppliedSecret && !encryptedSecret) throw invalid(`Webhook action ${index + 1} needs a signing secret`);
      return { type: "webhook", webhookUrl: url.toString(), webhookSecretEncrypted: suppliedSecret ? encryptToken(suppliedSecret) : encryptedSecret, ...policy };
    }
    throw invalid(`Step ${index + 1} has an unsupported action`);
  }));

  for (const step of steps.filter((item) => item.type === "send_template")) {
    const approved = await Template.exists({ userId, wabaId: account.wabaId, name: step.templateName, language: step.language, status: "APPROVED" });
    if (!approved) throw invalid(`Template '${step.templateName}' is not approved for this WhatsApp account`);
  }

  return { name, description, phoneNumberId, trigger: validatedTrigger, steps };
};

export const createWorkflow = async (userId, data) => {
  const validated = await validateWorkflowInput(userId, data);
  return Workflow.create({ userId, ...validated, status: "draft" });
};

export const getWorkflows = async (userId) => Workflow.find({ userId }).sort({ createdAt: -1 });

export const getWorkflowById = async (userId, workflowId) => Workflow.findOne({ _id: workflowId, userId });

export const testWorkflow = async (userId, workflowId, { messageText = "", eventType = null } = {}) => {
  const workflow = await Workflow.findOne({ _id: workflowId, userId });
  if (!workflow) throw invalid("Workflow not found", 404);
  const text = String(messageText).slice(0, 4096);
  let triggerMatched = false;
  if (workflow.trigger.type === "any_message") triggerMatched = true;
  if (workflow.trigger.type === "keyword") {
    const normalized = text.toLowerCase();
    triggerMatched = workflow.trigger.keywords.some((keyword) => workflow.trigger.matchType === "exact" ? normalized === keyword.toLowerCase() : normalized.includes(keyword.toLowerCase()));
  }
  if (workflow.trigger.type === "event") triggerMatched = eventType === workflow.trigger.eventType;
  if (workflow.trigger.type === "scheduled") triggerMatched = eventType === "scheduled";
  if (!triggerMatched) return { triggerMatched, message: "The sample input does not match this workflow trigger.", steps: [] };

  const steps = [];
  let index = 0;
  while (index >= 0 && index < workflow.steps.length && steps.length <= workflow.steps.length) {
    const step = workflow.steps[index].toObject();
    const item = { stepIndex: index, action: step.type, input: {
      type: step.type, value: step.value, operator: step.operator, text: step.text,
      templateName: step.templateName, language: step.language, components: step.components,
      seconds: step.seconds, attributeKey: step.attributeKey, attributeValue: step.attributeValue,
      workflowId: step.workflowId ? String(step.workflowId) : undefined, webhookUrl: step.webhookUrl,
    } };
    let next = index + 1;
    if (step.type === "condition") {
      const normalized = text.toLowerCase();
      const expected = String(step.value || "").toLowerCase();
      item.conditionMatched = step.operator === "equals" ? normalized === expected : normalized.includes(expected);
      const target = item.conditionMatched ? step.trueNextStep : step.falseNextStep;
      if (target !== null && target !== undefined) next = target;
      else if (!item.conditionMatched && step.onFalse === "stop") next = -1;
      else if (!item.conditionMatched && step.onFalse === "skip_next") next = index + 2;
    }
    steps.push(item);
    index = next;
  }
  return { triggerMatched, message: "Dry run only. No messages or external actions were executed.", steps };
};

export const updateWorkflow = async (userId, workflowId, data) => {
  const existing = await Workflow.findOne({ _id: workflowId, userId });
  if (!existing) return null;
  if (existing.status === "active") throw invalid("Deactivate a workflow before editing it", 409);
  if (String(data.phoneNumberId || existing.phoneNumberId) !== existing.phoneNumberId && await Workflow.exists({ userId, _id: { $ne: workflowId }, status: "active", "steps.workflowId": workflowId })) {
    throw invalid("Deactivate parent workflows before changing this workflow's connected WhatsApp account", 409);
  }
  const input = { ...data, steps: data.steps?.map((step, index) => ({
    ...step,
    ...(step.type === "webhook" && !step.webhookSecret && !step.webhookSecretEncrypted && (step._id ? existing.steps.id(step._id) : existing.steps[index])?.type === "webhook"
      ? { webhookSecretEncrypted: (step._id ? existing.steps.id(step._id) : existing.steps[index]).webhookSecretEncrypted }
      : {}),
  })) };
  const validated = await validateWorkflowInput(userId, input, workflowId);
  const workflow = await Workflow.findOneAndUpdate(
    { _id: workflowId, userId, status: { $in: ["draft", "inactive"] } },
    { $set: { ...validated, scheduledRunCreatedAt: null } },
    { new: true, runValidators: true }
  );
  if (!workflow) {
    const existing = await Workflow.exists({ _id: workflowId, userId });
    if (!existing) return null;
    throw invalid("Deactivate a workflow before editing it", 409);
  }
  return workflow;
};

export const deleteWorkflow = async (userId, workflowId) => {
  if (await Workflow.exists({ userId, _id: { $ne: workflowId }, status: "active", "steps.workflowId": workflowId })) throw invalid("Deactivate parent workflows before deleting this child workflow", 409);
  const result = await Workflow.findOneAndDelete({ _id: workflowId, userId, status: { $ne: "active" } });
  if (!result && await Workflow.exists({ _id: workflowId, userId, status: "active" })) throw invalid("Deactivate a workflow before deleting it", 409);
  if (result) await WorkflowRun.deleteMany({ workflowId, userId });
  return result;
};

export const activateWorkflow = async (userId, workflowId) => {
  const workflow = await Workflow.findOne({ _id: workflowId, userId });
  if (!workflow) return null;
  if (workflow.status === "active") return workflow;
  await validateWorkflowInput(userId, workflow.toObject(), workflow._id);
  workflow.status = "active";
  return workflow.save();
};

export const deactivateWorkflow = async (userId, workflowId) => {
  return Workflow.findOneAndUpdate({ _id: workflowId, userId }, { $set: { status: "inactive" } }, { new: true });
};

export const getWorkflowRuns = async (userId, workflowId, { page = 1, limit = 25 } = {}) => {
  const workflow = await Workflow.exists({ _id: workflowId, userId });
  if (!workflow) throw invalid("Workflow not found", 404);
  const [runs, total, grouped] = await Promise.all([
    WorkflowRun.find({ userId, workflowId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    WorkflowRun.countDocuments({ userId, workflowId }),
    WorkflowRun.aggregate([{ $match: { userId: new mongoose.Types.ObjectId(String(userId)), workflowId: new mongoose.Types.ObjectId(String(workflowId)) } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);
  const stats = { total, pending: 0, running: 0, completed: 0, failed: 0, unknown: 0 };
  for (const item of grouped) if (item._id in stats && item._id !== "total") stats[item._id] = item.count;
  return { runs, stats, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const retryWorkflowRun = async (userId, workflowId, runId) => {
  const workflow = await Workflow.exists({ _id: workflowId, userId, status: "active" });
  if (!workflow) throw invalid("Activate the workflow before retrying a run", 409);
  const run = await WorkflowRun.findOneAndUpdate(
    { _id: runId, userId, workflowId, status: "failed" },
    { $set: { status: "pending", error: null, nextRunAt: null, leaseUntil: null } },
    { new: true }
  );
  if (!run) throw invalid("Failed workflow run not found", 404);
  return run;
};
