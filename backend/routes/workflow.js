import express from "express";

import {
  create,
  getAll,
  getOne,
  update,
  remove,
  activate,
  deactivate,
  getRuns,
  retryRun,
  test,
} from "../controllers/workflow.js";

import { authMiddleware, requireWorkspaceRoles } from "../middleware/auth.js";


const router = express.Router();

router.use(authMiddleware);
const manageWorkflows = requireWorkspaceRoles("owner", "admin", "manager");

router.post("/", manageWorkflows, create);

router.get("/", getAll);

router.get("/:id", getOne);

router.put("/:id", manageWorkflows, update);

router.delete("/:id", manageWorkflows, remove);

router.patch("/:id/activate", manageWorkflows, activate);

router.patch("/:id/deactivate", manageWorkflows, deactivate);
router.post("/:id/test", manageWorkflows, test);
router.get("/:id/runs", getRuns);
router.post("/:id/runs/:runId/retry", manageWorkflows, retryRun);


export default router;
