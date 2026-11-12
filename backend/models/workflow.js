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
        enum: ["any_message", "keyword"],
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
    },

    steps: [
      {
        type: {
          type: String,
          enum: ["condition", "send_text", "delay"],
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

        seconds: {
          type: Number,
          default: 0,
        },

        onFalse: {
          type: String,
          enum: ["stop", "continue"],
          default: "stop",
        },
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
  },
  {
    timestamps: true,
  }
);

workflowSchema.index({
  userId: 1,
  phoneNumberId: 1,
});

const Workflow = whatsappDB.model("Workflow", workflowSchema);

export default Workflow;