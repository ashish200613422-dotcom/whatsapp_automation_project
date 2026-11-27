import Workflow from "../models/workflow.js";

import WorkflowRun from "../models/workflowRun.js";
import Contact from "../models/contacts.js";
import { ContactSegment } from "../models/contactMetadata.js";
import { getSegmentContactFilter } from "../utils/contactSegments.js";
import Conversation from "../models/conversation.js";
import { autoAssignConversation } from "./workspaceRouting.js";
import { updateConversationPriority, updateConversationStatus } from "./conversation.js";
import { sendWorkflowWebhook } from "./workflowWebhook.js";

import {
  sendWorkflowMessage,
} from "./whatsappWorkflow.js";
import { sendCampaignMessage } from "./metaCampaign.js";

import { getWhatsAppAccessToken } from "./whatsappAccount.js";
import { ensureCustomerServiceWindowOpen } from "./whatsappMessagingPolicy.js";


const checkTrigger = (workflow, message) => {
  const text = message.toLowerCase();

  if (workflow.trigger.type === "any_message") {
    return true;
  }

  if (workflow.trigger.type === "keyword") {
    return workflow.trigger.keywords.some((keyword) => {
      const value = keyword.toLowerCase();

      if (workflow.trigger.matchType === "exact") {
        return text === value;
      }

      return text.includes(value);
    });
  }

  return false;
};

const matchesWorkflowSegment = async (workflow, customerNumber) => {
  const segmentId = workflow.trigger?.segmentId;
  if (!segmentId) return true;
  const segment = await ContactSegment.findOne({ _id: segmentId, userId: workflow.userId }).lean();
  if (!segment) return false;
  return Boolean(await Contact.exists({
    userId: workflow.userId,
    phone: customerNumber,
    ...getSegmentContactFilter(segment),
  }));
};


const getAccountCredentials = async (userId, phoneNumberId) => {
  return {
    phoneNumberId,
    accessToken: await getWhatsAppAccessToken(userId, phoneNumberId),
  };
};


export const processIncomingMessage = async ({
  userId,
  phoneNumberId,
  customerNumber,
  messageId,
  messageText,
}) => {

  const workflows = await Workflow.find({
    userId,
    phoneNumberId,
    status: "active",
  });

  for (const workflow of workflows) {

    const matched = checkTrigger(
      workflow,
      messageText
    );

    if (!matched) continue;
    if (!await matchesWorkflowSegment(workflow, customerNumber)) continue;

    try {

      await WorkflowRun.create({
        workflowId: workflow._id,
        userId,
        phoneNumberId,
        customerNumber,
        messageId,
        messageText,
        workflowChain: [workflow._id],
        status: "pending",
        currentStep: 0,
      });

    } catch (error) {

      // Duplicate message: this workflow has already
      // processed this incoming WhatsApp message.

      if (error.code === 11000) {
        continue;
      }

      throw error;
    }
  }
};

export const processWorkflowEvent = async ({ userId, phoneNumberId, customerNumber, eventType, eventId, messageText = "", eventData = null }) => {
  if (!eventId || !["campaign_clicked", "campaign_replied", "campaign_conversion", "order_created", "order_paid", "order_fulfilled", "order_cancelled", "cart_abandoned", "payment_received"].includes(eventType)) return;
  const workflows = await Workflow.find({ userId, phoneNumberId, status: "active", "trigger.type": "event", "trigger.eventType": eventType });
  for (const workflow of workflows) {
    if (!await matchesWorkflowSegment(workflow, customerNumber)) continue;
    try {
      await WorkflowRun.create({
        workflowId: workflow._id,
        userId,
        phoneNumberId,
        customerNumber,
        messageId: `event:${eventType}:${eventId}`,
        messageText,
        triggerEventType: eventType,
        eventData,
        workflowChain: [workflow._id],
        status: "pending",
        currentStep: 0,
      });
    } catch (error) {
      if (error.code === 11000) continue;
      throw error;
    }
  }
};

export const enqueueScheduledWorkflowRuns = async () => {
  const dueWorkflows = await Workflow.find({ status: "active", "trigger.type": "scheduled", "trigger.scheduledAt": { $lte: new Date() }, scheduledRunCreatedAt: null }).limit(100).lean();
  for (const workflow of dueWorkflows) {
    try {
      if (!await matchesWorkflowSegment(workflow, workflow.trigger.customerNumber)) {
        await Workflow.updateOne({ _id: workflow._id, status: "active", scheduledRunCreatedAt: null }, { $set: { scheduledRunCreatedAt: new Date() } });
        continue;
      }
      await WorkflowRun.create({
        workflowId: workflow._id,
        userId: workflow.userId,
        phoneNumberId: workflow.phoneNumberId,
        customerNumber: workflow.trigger.customerNumber,
        messageId: `schedule:${workflow._id}`,
        messageText: "scheduled",
        triggerEventType: "scheduled",
        eventData: { scheduledAt: workflow.trigger.scheduledAt, timezone: workflow.trigger.timezone },
        workflowChain: [workflow._id],
        status: "pending",
        currentStep: 0,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    await Workflow.updateOne({ _id: workflow._id, status: "active", scheduledRunCreatedAt: null }, { $set: { scheduledRunCreatedAt: new Date() } });
  }
};


const completeWorkflowRun = async (run, workflow, currentStep) => {
  const result = await WorkflowRun.updateOne(
    { _id: run._id, status: "running" },
    { $set: { status: "completed", currentStep, currentStepAttempts: 0, currentStepSending: false, completedAt: new Date(), nextRunAt: null, leaseUntil: null } }
  );
  if (result.modifiedCount) await Workflow.updateOne({ _id: workflow._id }, { $inc: { totalExecutions: 1 }, $set: { lastExecutedAt: new Date() } });
};

const appendStepResult = (runId, stepResult) => WorkflowRun.updateOne({ _id: runId }, { $push: { stepResults: stepResult } });
const snapshotStepInput = (step) => {
  if (!step) return null;
  const fields = ["type", "value", "operator", "text", "templateName", "language", "components", "seconds", "attributeKey", "attributeValue", "workflowId", "webhookUrl", "retryMax", "timeoutSeconds"];
  return Object.fromEntries(fields.filter((field) => step[field] !== undefined).map((field) => [field, step[field]]));
};

export const executeWorkflowRun = async (run, { recoverInterrupted = false } = {}) => {
  const workflow = await Workflow.findOne({ _id: run.workflowId, userId: run.userId });
  if (!workflow || workflow.status !== "active") {
    await WorkflowRun.updateOne({ _id: run._id }, { $set: { status: "completed", completedAt: new Date(), leaseUntil: null, currentStepSending: false } });
    return;
  }

  if (recoverInterrupted && run.currentStepSending) {
    await WorkflowRun.updateOne({ _id: run._id, status: "running" }, { $set: { status: "unknown", error: "A previous worker stopped during a message send. The result may have been accepted; this step will not be resent automatically.", currentStepSending: false, leaseUntil: null, completedAt: new Date() }, $push: { stepResults: { stepIndex: run.currentStep, action: workflow.steps[run.currentStep]?.type || "send", attempt: (run.currentStepAttempts || 0) + 1, input: snapshotStepInput(workflow.steps[run.currentStep]), status: "failed", completedAt: new Date(), error: "Send outcome is unconfirmed after worker recovery." } } });
    return;
  }

  let currentStep = run.currentStep;
  let currentStepAttempts = run.currentStepAttempts || 0;
  const steps = workflow.steps;
  let credentials;
  let acceptedExternally = false;

  try {
    while (currentStep < steps.length) {
      const step = steps[currentStep];
      const stepStartedAt = new Date();
      await WorkflowRun.updateOne({ _id: run._id, status: "running" }, { $set: { leaseUntil: new Date(Date.now() + 5 * 60 * 1000) } });
      let result = {};
      let nextStep = currentStep + 1;

      if (step.type === "condition") {
        const message = String(run.messageText || "").toLowerCase();
        const value = String(step.value || "").toLowerCase();
        const matched = step.operator === "equals" ? message === value : message.includes(value);
        result = { matched };
        const branch = matched ? step.trueNextStep : step.falseNextStep;
        if (branch !== undefined && branch !== null) nextStep = branch;
        else if (!matched && step.onFalse === "stop") nextStep = -1;
        else if (!matched && step.onFalse === "skip_next") nextStep = currentStep + 2;
      } else if (step.type === "send_text" || step.type === "send_template") {
        if (run.triggerEventType === "scheduled") {
          const contact = await Contact.exists({ userId: run.userId, phone: run.customerNumber, optedIn: true, optedOut: { $ne: true }, suppressed: { $ne: true } });
          if (!contact) throw new Error("Scheduled workflow stopped because the contact no longer has current WhatsApp consent");
        }
        credentials ||= await getAccountCredentials(run.userId, run.phoneNumberId);
        const claimedStep = await WorkflowRun.updateOne(
          { _id: run._id, status: "running", currentStep, currentStepSending: false },
          { $set: { currentStepSending: true, leaseUntil: new Date(Date.now() + Math.max(300, step.timeoutSeconds + 60) * 1000) } }
        );
        if (!claimedStep.modifiedCount) return;

        if (step.type === "send_text") {
          try {
            await ensureCustomerServiceWindowOpen({ userId: run.userId, phoneNumberId: run.phoneNumberId, customerPhone: run.customerNumber });
            const response = await sendWorkflowMessage({ ...credentials, customerNumber: run.customerNumber, message: step.text, timeoutMs: step.timeoutSeconds * 1000 });
            const messageId = response.messages?.[0]?.id;
            if (!messageId) throw Object.assign(new Error("Meta did not return a message ID"), { ambiguous: true });
            acceptedExternally = true;
            result = { messageId };
          } catch (error) {
            if (error.retryable || error.ambiguous) await WorkflowRun.updateOne({ _id: run._id, status: "running", currentStep }, { $set: { currentStepSending: false } });
            throw error;
          }
        } else {
          const response = await sendCampaignMessage({
            phoneNumberId: credentials.phoneNumberId,
            accessToken: credentials.accessToken,
            phone: run.customerNumber,
            templateName: step.templateName,
            language: step.language,
            components: step.components,
            timeoutMs: step.timeoutSeconds * 1000,
          });
          if (!response.success || !response.messageId) {
            if (response.retryable || response.ambiguous) await WorkflowRun.updateOne({ _id: run._id, status: "running", currentStep }, { $set: { currentStepSending: false } });
            throw Object.assign(new Error(response.error || "Meta did not confirm the template message"), { retryable: response.retryable, ambiguous: response.ambiguous || (response.success && !response.messageId) });
          }
          acceptedExternally = true;
          result = { messageId: response.messageId };
        }
      } else if (["add_tag", "remove_tag", "update_attribute", "add_note"].includes(step.type)) {
        const contact = await Contact.findOne({ userId: run.userId, phone: run.customerNumber });
        if (!contact) throw new Error("CRM workflow actions require a saved contact matching the recipient phone number");
        if (step.type === "add_tag" && !contact.tags.includes(step.value)) contact.tags.push(step.value);
        if (step.type === "remove_tag") contact.tags = contact.tags.filter((tag) => tag !== step.value);
        if (step.type === "update_attribute") {
          contact.attributes = { ...(contact.attributes || {}), [step.attributeKey]: step.attributeValue };
          contact.markModified("attributes");
        }
        if (step.type === "add_note" && !contact.notes.some((note) => note.workflowRunId === String(run._id) && note.stepIndex === currentStep)) {
          contact.notes.push({ body: step.text, createdBy: run.userId, createdAt: new Date(), workflowRunId: String(run._id), stepIndex: currentStep });
        }
        await contact.save();
        result = { contactId: String(contact._id), action: step.type };
      } else if (step.type === "assign_agent" || step.type === "human_handoff") {
        const conversation = await Conversation.findOne({ userId: run.userId, phoneNumberId: run.phoneNumberId, customerPhone: run.customerNumber });
        if (!conversation) throw new Error("Agent routing actions require an existing inbox conversation");
        if (step.type === "human_handoff") {
          if (conversation.status !== "open") await updateConversationStatus({ userId: run.userId, conversationId: conversation._id, status: "open", actorId: run.userId });
          if (conversation.priority !== "high") await updateConversationPriority({ userId: run.userId, conversationId: conversation._id, priority: "high", actorId: run.userId });
        }
        const assigned = await autoAssignConversation(await Conversation.findOne({ _id: conversation._id, userId: run.userId }));
        if (step.type === "human_handoff" && step.text) {
          const contact = await Contact.findOne({ userId: run.userId, phone: run.customerNumber });
          if (contact && !contact.notes.some((note) => note.workflowRunId === String(run._id) && note.stepIndex === currentStep)) {
            contact.notes.push({ body: `Human handoff: ${step.text}`, createdBy: run.userId, createdAt: new Date(), workflowRunId: String(run._id), stepIndex: currentStep });
            await contact.save();
          }
        }
        result = { conversationId: String(conversation._id), assignedTo: assigned?.assignedTo ? String(assigned.assignedTo) : null };
      } else if (step.type === "start_workflow") {
        const childId = String(step.workflowId);
        const chain = (run.workflowChain || [run.workflowId]).map(String);
        if (chain.includes(childId)) throw new Error("Child workflow cycle detected; the same workflow cannot run twice in one chain");
        if (chain.length >= 10) throw new Error("Child workflow nesting limit of 10 was reached");
        const child = await Workflow.findOne({ _id: step.workflowId, userId: run.userId, phoneNumberId: run.phoneNumberId, status: "active" }).select("_id").lean();
        if (!child) throw new Error("The child workflow is no longer active on this WhatsApp account");
        const childRun = await WorkflowRun.findOneAndUpdate(
          { workflowId: child._id, messageId: `child:${run._id}:${currentStep}` },
          { $setOnInsert: { userId: run.userId, phoneNumberId: run.phoneNumberId, customerNumber: run.customerNumber, messageText: run.messageText, triggerEventType: "workflow", eventData: { parentRunId: String(run._id), parentWorkflowId: String(run.workflowId) }, parentRunId: run._id, workflowChain: [...chain, child._id], status: "pending", currentStep: 0 } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        result = { workflowId: String(child._id), runId: String(childRun._id) };
      } else if (step.type === "webhook") {
        const claimedStep = await WorkflowRun.updateOne(
          { _id: run._id, status: "running", currentStep, currentStepSending: false },
          { $set: { currentStepSending: true, leaseUntil: new Date(Date.now() + Math.max(300, step.timeoutSeconds + 60) * 1000) } }
        );
        if (!claimedStep.modifiedCount) return;
        try {
          result = await sendWorkflowWebhook({ step, workflow, run, stepIndex: currentStep });
          acceptedExternally = true;
        } catch (error) {
          if (error.retryable || error.ambiguous) await WorkflowRun.updateOne({ _id: run._id, status: "running", currentStep }, { $set: { currentStepSending: false } });
          throw error;
        }
      } else if (step.type === "delay") {
        const seconds = Number(step.seconds);
        const nextRunAt = new Date(Date.now() + seconds * 1000);
        await WorkflowRun.updateOne(
          { _id: run._id, status: "running" },
          {
            $set: { status: "pending", currentStep: nextStep, currentStepAttempts: 0, currentStepSending: false, nextRunAt, leaseUntil: null },
            $push: { stepResults: { stepIndex: currentStep, attempt: currentStepAttempts + 1, action: step.type, input: snapshotStepInput(step), status: "completed", startedAt: stepStartedAt, completedAt: new Date(), result: { seconds } } },
          }
        );
        return;
      }

      await appendStepResult(run._id, { stepIndex: currentStep, attempt: currentStepAttempts + 1, action: step.type, input: snapshotStepInput(step), status: "completed", startedAt: stepStartedAt, completedAt: new Date(), result });
      if (nextStep < 0 || nextStep >= steps.length) {
        await completeWorkflowRun(run, workflow, steps.length);
        return;
      }
      currentStep = nextStep;
      currentStepAttempts = 0;
      const advanced = await WorkflowRun.updateOne(
        { _id: run._id, status: "running" },
        { $set: { currentStep, currentStepAttempts: 0, currentStepSending: false, leaseUntil: new Date(Date.now() + 5 * 60 * 1000) } }
      );
      if (!advanced.modifiedCount) return;
    }

    await completeWorkflowRun(run, workflow, steps.length);
  } catch (error) {
    const attempt = currentStepAttempts + 1;
    const step = steps[currentStep];
    const ambiguous = error.ambiguous === true || acceptedExternally;
    const retryable = error.retryable === true && !ambiguous;
    const shouldRetry = retryable && step && currentStepAttempts < (step.retryMax || 0);
    await appendStepResult(run._id, { stepIndex: currentStep, attempt, action: step?.type || "workflow", input: snapshotStepInput(step), status: "failed", completedAt: new Date(), error: error.message });
    if (shouldRetry) {
      const delaySeconds = currentStepAttempts === 0 ? 5 : 30;
      await WorkflowRun.updateOne(
        { _id: run._id, status: "running" },
        { $set: { status: "pending", currentStepAttempts: attempt, currentStepSending: false, nextRunAt: new Date(Date.now() + delaySeconds * 1000), leaseUntil: null, error: error.message } }
      );
      return;
    }
    await WorkflowRun.updateOne(
      { _id: run._id, status: "running" },
      { $set: { status: ambiguous ? "unknown" : "failed", error: ambiguous ? `${error.message}. WhatsApp may have accepted this message, so it was not retried.` : error.message, currentStepSending: false, leaseUntil: null, completedAt: new Date() } }
    );
  }
};
