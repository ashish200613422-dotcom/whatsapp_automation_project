import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const cannedResponseSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 80 },
  body: { type: String, required: true, trim: true, maxlength: 2000 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

cannedResponseSchema.index({ userId: 1, title: 1 }, { unique: true });

const CannedResponse = userDB.model("CannedResponse", cannedResponseSchema);
export default CannedResponse;
