import express from "express";

import {
    onboardWhatsAppAccount,
    listWhatsAppAccounts
} from "../controllers/whatsappAccount.js";

import {authMiddleware, requireWorkspaceRoles} from "../middleware/auth.js";


const router = express.Router();

router.get("/accounts", authMiddleware, listWhatsAppAccounts);


// Connect WhatsApp account

router.post(
    "/onboard",
    authMiddleware,
    requireWorkspaceRoles("owner", "admin"),
    onboardWhatsAppAccount
);


export default router;
