import express from "express";

import {
    onboardWhatsAppAccount
} from "../controllers/whatsappAccount.js";

import {authMiddleware} from "../middleware/auth.js";


const router = express.Router();


// Connect WhatsApp account

router.post(
    "/onboard",
    authMiddleware,
    onboardWhatsAppAccount
);


export default router;