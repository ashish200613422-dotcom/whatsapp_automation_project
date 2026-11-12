import Workflow from "../models/workflow.js";

import WorkflowRun from "../models/workflowRun.js";

import {
  sendWorkflowMessage,
} from "./whatsappWorkflow.js";

// Replace this adapter with your existing
// WhatsApp account model and actual field names.

import WhatsAppAccount from "../models/whatsappAccount.js";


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


const getAccountCredentials = async (userId, phoneNumberId) => {
  const account = await WhatsAppAccount.findOne({
    userId,
    phoneNumberId,
  }).select("+accessToken");

  if (!account || !account.accessToken) {
    throw new Error("WhatsApp account is not connected");
  }

  return {
    phoneNumberId: account.phoneNumberId,
    accessToken: account.accessToken,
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

    try {

      await WorkflowRun.create({
        workflowId: workflow._id,
        userId,
        phoneNumberId,
        customerNumber,
        messageId,
        messageText,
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


export const executeWorkflowRun = async (run) => {

  const workflow = await Workflow.findOne({
    _id: run.workflowId,
    userId: run.userId,
  });

  if (!workflow || workflow.status !== "active") {

    await WorkflowRun.updateOne(
      { _id: run._id },
      { status: "completed", completedAt: new Date() }
    );

    return;
  }

  const credentials = await getAccountCredentials(
    run.userId,
    run.phoneNumberId
  );

  const steps = workflow.steps;

  let currentStep = run.currentStep;

  try {

    while (currentStep < steps.length) {

      const step = steps[currentStep];

      // CONDITION

      if (step.type === "condition") {

        const message = run.messageText.toLowerCase();

        const value = step.value.toLowerCase();

        let conditionResult = false;

        if (step.operator === "contains") {
          conditionResult = message.includes(value);
        }

        if (step.operator === "equals") {
          conditionResult = message === value;
        }

        if (!conditionResult && step.onFalse === "stop") {

          await WorkflowRun.updateOne(
            { _id: run._id },
            {
              status: "completed",
              currentStep: currentStep + 1,
              completedAt: new Date(),
            }
          );

          return;
        }
      }

      // SEND WHATSAPP MESSAGE

      else if (step.type === "send_text") {

        await sendWorkflowMessage({
          ...credentials,
          customerNumber: run.customerNumber,
          message: step.text,
        });

      }

      // DELAY

      else if (step.type === "delay") {

        const seconds = Number(step.seconds);

        if (!Number.isFinite(seconds) || seconds < 0) {
          throw new Error("Invalid workflow delay");
        }

        await WorkflowRun.updateOne(
          { _id: run._id },
          {
            status: "pending",
            currentStep: currentStep + 1,
            nextRunAt: new Date(
              Date.now() + seconds * 1000
            ),
          }
        );

        return;
      }

      currentStep++;

      await WorkflowRun.updateOne(
        { _id: run._id },
        {
          currentStep,
          status: "running",
        }
      );
    }

    await WorkflowRun.updateOne(
      { _id: run._id },
      {
        status: "completed",
        completedAt: new Date(),
        nextRunAt: null,
      }
    );

    await Workflow.updateOne(
      { _id: workflow._id },
      {
        $inc: { totalExecutions: 1 },
        lastExecutedAt: new Date(),
      }
    );

  } catch (error) {

    console.error("Workflow execution failed:", error);

    await WorkflowRun.updateOne(
      { _id: run._id },
      {
        status: "failed",
        error: error.message,
      }
    );
  }
};