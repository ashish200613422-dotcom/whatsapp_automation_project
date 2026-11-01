import express from "express";

import {
    verifyWebhook,
    receiveWebhook
} from "../controllers/webhook.js";


const router = express.Router();


// Meta webhook verification

router.get("/", verifyWebhook);


// Receive WhatsApp events

router.post("/", receiveWebhook);


export default router;