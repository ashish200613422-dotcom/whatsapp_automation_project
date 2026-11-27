import express from "express";

import {
    startGoogleAuth,
    startGoogleLink,
    handleGoogleCallback
} from "../controllers/googleAuth.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

router.get("/google", startGoogleAuth);

router.get("/google/link", authMiddleware, startGoogleLink);

router.get("/google/callback", handleGoogleCallback);

export default router;
