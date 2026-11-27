import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const pageSchema = new mongoose.Schema({
  pageId: { type: String, required: true },
  name: { type: String, default: "" },
  accessTokenEncrypted: { type: String, required: true, select: false },
  leadgenSubscribed: { type: Boolean, default: false },
}, { _id: false });
const adAccountSchema = new mongoose.Schema({
  adAccountId: { type: String, required: true },
  name: { type: String, default: "" },
  currency: { type: String, default: "" },
  timeZone: { type: String, default: "" },
}, { _id: false });

const metaAdsConnectionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  metaUserId: { type: String, required: true },
  accessTokenEncrypted: { type: String, required: true, select: false },
  tokenExpiresAt: { type: Date, default: null },
  pages: { type: [pageSchema], default: [] },
  adAccounts: { type: [adAccountSchema], default: [] },
  leadTagNames: { type: [String], default: [] },
  leadRoutingGroupId: { type: mongoose.Schema.Types.ObjectId, default: null },
  active: { type: Boolean, default: true },
  lastSyncedAt: { type: Date, default: null },
}, { timestamps: true, toJSON: { transform(_doc, ret) { delete ret.accessTokenEncrypted; for (const page of ret.pages || []) delete page.accessTokenEncrypted; return ret; } } });

export default userDB.model("MetaAdsConnection", metaAdsConnectionSchema);
