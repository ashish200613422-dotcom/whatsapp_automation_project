import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";
const workflowRunSchema = new mongoose.Schema(
  {
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workflow",
      required: true,
    },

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

    currentStep: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: ["pending", "running", "completed", "failed"],
      default: "pending",
    },

    nextRunAt: {
      type: Date,
      default: null,
    },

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

const WorkflowRun = whatsappDB.model(
  "WorkflowRun",
  workflowRunSchema
);

export default WorkflowRun;