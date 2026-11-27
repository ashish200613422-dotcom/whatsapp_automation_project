import crypto from "node:crypto";
import WorkspaceApiKey from "../models/WorkspaceApiKey.js";
import User from "../models/user.js";

export const integrationApiKey = (requiredScope) => async (req, res, next) => {
  try {
    const authorization = String(req.headers.authorization || "");
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
    if (!token.startsWith("llk_live_")) return res.status(401).json({ success: false, message: "Provide a valid Loopline integration API key" });
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const key = await WorkspaceApiKey.findOne({ tokenHash, revokedAt: null, $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }] }).select("+tokenHash workspaceId name scopes").lean();
    if (!key || !key.scopes.includes(requiredScope)) return res.status(401).json({ success: false, message: "API key is invalid, expired, revoked, or missing the required scope" });
    const owner = await User.findById(key.workspaceId).select("_id workspaceId workspaceRole memberStatus").lean();
    if (!owner || owner.memberStatus !== "active") return res.status(401).json({ success: false, message: "API key workspace is inactive" });
    await WorkspaceApiKey.updateOne({ _id: key._id, revokedAt: null }, { $set: { lastUsedAt: new Date() } });
    req.integration = { workspaceId: String(owner.workspaceId || owner._id), keyId: key._id, keyName: key.name, scopes: key.scopes };
    return next();
  } catch (error) { return next(error); }
};
