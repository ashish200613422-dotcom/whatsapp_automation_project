import express from "express";

import {
    register,
    login,
    me,
    logout
} from "../controllers/auth.js";

import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();


// Public routes

router.post("/register", register);

router.post("/login", login);


// Protected routes

router.get("/me", authMiddleware, me);

router.post("/logout", logout);

export default router;