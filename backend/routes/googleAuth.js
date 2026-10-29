import express from "express";

import {
    startGoogleAuth,
    handleGoogleCallback
} from "../controllers/googleAuthController.js";

const router = express.Router();

router.get("/google", startGoogleAuth);

router.get("/google/callback", handleGoogleCallback);

export default router;