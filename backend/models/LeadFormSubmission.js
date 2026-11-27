import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const leadFormSubmissionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  formId: { type: mongoose.Schema.Types.ObjectId, ref: "LeadForm", required: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", required: true },
  externalId: { type: String, required: true, maxlength: 120 },
  values: { type: mongoose.Schema.Types.Mixed, default: {} },
  appointmentAt: { type: Date, default: null },
  timeZone: { type: String, default: null },
}, { timestamps: true });

leadFormSubmissionSchema.index({ userId: 1, externalId: 1 }, { unique: true });
leadFormSubmissionSchema.index({ userId: 1, formId: 1, createdAt: -1 });
leadFormSubmissionSchema.index({ userId: 1, contactId: 1, createdAt: -1 });
export default userDB.model("LeadFormSubmission", leadFormSubmissionSchema);
