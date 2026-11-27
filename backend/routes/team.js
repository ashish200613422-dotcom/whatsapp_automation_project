import express from "express";
import { acceptInvitation, getAuditEvents, getInvitation, getRouting, inviteMember, listMembers, removeMember, updateMember, updateRouting } from "../controllers/team.js";
import { authMiddleware, requireWorkspaceRoles } from "../middleware/auth.js";

const router = express.Router();

router.get("/invitations/:token", getInvitation);
router.post("/invitations/:token/accept", acceptInvitation);

router.use(authMiddleware);
router.get("/members", requireWorkspaceRoles("owner", "admin", "manager", "agent"), listMembers);
router.get("/routing", requireWorkspaceRoles("owner", "admin", "manager", "agent"), getRouting);
router.get("/audit", requireWorkspaceRoles("owner", "admin", "manager"), getAuditEvents);
router.patch("/routing", requireWorkspaceRoles("owner", "admin"), updateRouting);
router.post("/invitations", requireWorkspaceRoles("owner", "admin"), inviteMember);
router.patch("/members/:memberId", requireWorkspaceRoles("owner", "admin"), updateMember);
router.delete("/members/:memberId", requireWorkspaceRoles("owner", "admin"), removeMember);

export default router;
