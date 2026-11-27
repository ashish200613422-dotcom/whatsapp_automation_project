import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";
const workflowRunSchema = new mongoose.Schema(
  {
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workflow",
      required: true,
    },
    parentRunId: { type: mongoose.Schema.Types.ObjectId, ref: "WorkflowRun", default: null },
    workflowChain: { type: [mongoose.Schema.Types.ObjectId], default: [] },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    messageId: {
      type: String,
      required: true,
    },

    phoneNumberId: {
      type: String,
      required: true,
    },

    customerNumber: {
      type: String,
      required: true,
    },

    messageText: {
      type: String,
      default: "",
    },
    triggerEventType: { type: String, default: null },
    eventData: { type: mongoose.Schema.Types.Mixed, default: null },

    currentStep: {
      type: Number,
      default: 0,
    },
    currentStepAttempts: { type: Number, default: 0 },
    currentStepSending: { type: Boolean, default: false },

    status: {
      type: String,
      enum: ["pending", "running", "completed", "failed", "unknown"],
      default: "pending",
    },

    nextRunAt: {
      type: Date,
      default: null,
    },

    leaseUntil: { type: Date, default: null, index: true },
    attempts: { type: Number, default: 0 },
    stepResults: [{
      stepIndex: Number,
      attempt: { type: Number, default: 1 },
      action: String,
      status: { type: String, enum: ["completed", "failed"] },
      input: mongoose.Schema.Types.Mixed,
      startedAt: Date,
      completedAt: Date,
      result: mongoose.Schema.Types.Mixed,
      error: String,
    }],

    error: {
      type: String,
      default: null,
    },

    startedAt: Date,

    completedAt: Date,
  },
  {
    timestamps: true,
  }
);

// Prevent the same incoming message from triggering
// the same workflow more than once.

workflowRunSchema.index(
  {
    workflowId: 1,
    messageId: 1,
  },
  {
    unique: true,
  }
);
workflowRunSchema.index({ status: 1, nextRunAt: 1, leaseUntil: 1, createdAt: 1 });

const WorkflowRun = whatsappDB.model(
  "WorkflowRun",
  workflowRunSchema
);

export default WorkflowRun;
