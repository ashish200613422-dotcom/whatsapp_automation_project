import express from "express";

import {
    register,
    login,
    me,
    updateMe,
    logout
} from "../controllers/auth.js";

import { authMiddleware } from "../middleware/auth.js";
import { loginRateLimiter, registrationRateLimiter } from "../middleware/authRateLimiter.js";

const router = express.Router();


// Public routes

router.post("/register", registrationRateLimiter, register);

router.post("/login", loginRateLimiter, login);


// Protected routes

router.get("/me", authMiddleware, me);
router.patch("/me", authMiddleware, updateMe);

router.post("/logout", logout);

export default router;
