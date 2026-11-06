import express from "express";

import {
  create,
  getAll,
  getOne,
  update,
  remove,
  activate,
  deactivate,
} from "../controllers/workflow.js";

import { authMiddleware } from "../middleware/auth.js";


const router = express.Router();

router.use(authMiddleware);

router.post("/", create);

router.get("/", getAll);

router.get("/:id", getOne);

router.put("/:id", update);

router.delete("/:id", remove);

router.patch("/:id/activate", activate);

router.patch("/:id/deactivate", deactivate);


export default router;