import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const metaLeadEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", default: null },
  pageId: { type: String, required: true },
  externalLeadId: { type: String, required: true },
  formId: { type: String, default: "" },
  adId: { type: String, default: "" },
  adName: { type: String, default: "" },
  adSetId: { type: String, default: "" },
  campaignId: { type: String, default: "" },
  campaignName: { type: String, default: "" },
  createdAtMeta: { type: Date, default: null },
  linked: { type: Boolean, default: false },
}, { timestamps: true });

metaLeadEventSchema.index({ userId: 1, externalLeadId: 1 }, { unique: true });
metaLeadEventSchema.index({ userId: 1, campaignId: 1, createdAtMeta: -1 });
export default userDB.model("MetaLeadEvent", metaLeadEventSchema);
