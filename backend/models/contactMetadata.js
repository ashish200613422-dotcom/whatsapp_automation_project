import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const attributeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  key: { type: String, required: true, trim: true, lowercase: true, maxlength: 60 },
  label: { type: String, required: true, trim: true, maxlength: 80 },
  type: { type: String, enum: ["text", "number", "date", "boolean"], default: "text" }
}, { timestamps: true });
attributeSchema.index({ userId: 1, key: 1 }, { unique: true });
const tagSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, trim: true, maxlength: 50 }
}, { timestamps: true });
tagSchema.index({ userId: 1, name: 1 }, { unique: true });

const conditionSchema = new mongoose.Schema({
  field: { type: String, required: true },
  operator: { type: String, enum: ["equals", "not_equals", "contains", "gt", "gte", "lt", "lte", "exists"], required: true },
  value: mongoose.Schema.Types.Mixed
}, { _id: false });
const segmentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  type: { type: String, enum: ["static", "dynamic"], default: "dynamic" },
  logic: { type: String, enum: ["and", "or"], default: "and" },
  conditions: { type: [conditionSchema], default: [] },
  contactIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Contact" }],
}, { timestamps: true });
segmentSchema.index({ userId: 1, name: 1 }, { unique: true });

export const ContactAttribute = userDB.model("ContactAttribute", attributeSchema);
export const ContactTag = userDB.model("ContactTag", tagSchema);
export const ContactSegment = userDB.model("ContactSegment", segmentSchema);
