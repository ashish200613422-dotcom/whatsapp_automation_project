import { verifyAccessToken } from "../core/accessToken.js";
import User from "../models/user.js";
import { requireWorkspaceRoles } from "./workspaceRoles.js";

export { requireWorkspaceRoles } from "./workspaceRoles.js";

export const authMiddleware = async (req, res, next) => {
    try {
        const token = req.cookies.access_token;

        if (!token) {
            return res.status(401).json({
                message: "Please log in to access this resource"
            });
        }

        const decoded = verifyAccessToken(token);

        const member = await User.findById(decoded.sub).select("name workspaceId workspaceRole memberStatus availability");
        if (!member || member.memberStatus !== "active") {
            return res.status(401).json({ message: "This workspace membership is inactive" });
        }
        if (!member.workspaceId) {
            member.workspaceId = member._id;
            member.workspaceRole = "owner";
            await member.save();
        }

        req.user = {
            id: member.workspaceId.toString(),
            memberId: member._id.toString(),
            role: member.workspaceRole,
            availability: member.availability,
            name: member.name,
        };

        next();

    } catch (error) {

        return res.status(401).json({
            message: "Invalid or expired authentication token"
        });
    }
};

export const blockAnalystWrites = (req, res, next) => {
    if (req.user?.role === "analyst" && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        return res.status(403).json({ success: false, message: "Analyst role is read-only" });
    }
    return next();
};
