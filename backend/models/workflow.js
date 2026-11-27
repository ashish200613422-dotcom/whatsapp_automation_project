import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";

const workflowSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    phoneNumberId: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["draft", "active", "inactive"],
      default: "draft",
    },

    trigger: {
      type: {
        type: String,
        enum: ["any_message", "keyword", "scheduled", "event"],
        required: true,
      },

      keywords: {
        type: [String],
        default: [],
      },

      matchType: {
        type: String,
        enum: ["contains", "exact"],
        default: "contains",
      },
      customerNumber: { type: String, default: "" },
      scheduledAt: { type: Date, default: null },
      timezone: { type: String, default: "UTC" },
      eventType: { type: String, enum: ["campaign_clicked", "campaign_replied", "campaign_conversion", "order_created", "order_paid", "order_fulfilled", "order_cancelled", "cart_abandoned", "payment_received", null], default: null },
      segmentId: { type: mongoose.Schema.Types.ObjectId, ref: "ContactSegment", default: null },
    },

    steps: [
      {
        type: {
          type: String,
          enum: ["condition", "send_text", "send_template", "delay", "add_tag", "remove_tag", "update_attribute", "add_note", "assign_agent", "human_handoff", "start_workflow", "webhook"],
          required: true,
        },

        value: {
          type: String,
          default: "",
        },

        operator: {
          type: String,
          default: "contains",
        },

        text: {
          type: String,
          default: "",
        },

        templateName: { type: String, default: "" },
        language: { type: String, default: "" },
        components: { type: [mongoose.Schema.Types.Mixed], default: [] },
        attributeKey: { type: String, default: "" },
        attributeValue: { type: mongoose.Schema.Types.Mixed, default: null },
        workflowId: { type: mongoose.Schema.Types.ObjectId, default: null },
        webhookUrl: { type: String, default: "" },
        webhookSecretEncrypted: { type: String, default: "" },

        seconds: {
          type: Number,
          default: 0,
        },

        onFalse: {
          type: String,
          enum: ["stop", "continue", "skip_next"],
          default: "stop",
        },
        trueNextStep: { type: Number, default: null },
        falseNextStep: { type: Number, default: null },
        retryMax: { type: Number, default: 0, min: 0, max: 5 },
        timeoutSeconds: { type: Number, default: 30, min: 1, max: 120 },
      },
    ],

    totalExecutions: {
      type: Number,
      default: 0,
    },

    lastExecutedAt: {
      type: Date,
      default: null,
    },
    scheduledRunCreatedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.steps = (ret.steps || []).map((step) => {
          const sanitized = { ...step, webhookSecretConfigured: Boolean(step.webhookSecretEncrypted) };
          delete sanitized.webhookSecretEncrypted;
          return sanitized;
        });
        return ret;
      },
    },
  }
);

workflowSchema.index({
  userId: 1,
  phoneNumberId: 1,
});
workflowSchema.index({ status: 1, "trigger.type": 1, "trigger.scheduledAt": 1, scheduledRunCreatedAt: 1 });

const Workflow = whatsappDB.model("Workflow", workflowSchema);

export default Workflow;
