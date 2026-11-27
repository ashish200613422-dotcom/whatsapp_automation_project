import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const fieldSchema = new mongoose.Schema({
  key: { type: String, required: true, match: /^[a-z][a-z0-9_]{0,39}$/ },
  label: { type: String, required: true, trim: true, maxlength: 80 },
  type: { type: String, enum: ["text", "email", "phone", "select", "date", "consent"], required: true },
  required: { type: Boolean, default: false },
  options: { type: [String], default: [] },
  mapsTo: { type: String, default: "" },
}, { _id: false });

const leadFormSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, unique: true, index: true },
  kind: { type: String, enum: ["lead", "feedback", "appointment"], required: true },
  fields: { type: [fieldSchema], required: true },
  active: { type: Boolean, default: true },
}, { timestamps: true });

leadFormSchema.index({ userId: 1, createdAt: -1 });
export default userDB.model("LeadForm", leadFormSchema);
