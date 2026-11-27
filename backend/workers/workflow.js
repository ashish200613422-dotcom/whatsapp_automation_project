import WorkflowRun from "../models/workflowRun.js";

import {
  executeWorkflowRun,
  enqueueScheduledWorkflowRuns,
} from "../services/workflowEngine.js";


let workerRunning = false;


export const startWorkflowWorker = () => {

  if (workerRunning) return;

  workerRunning = true;

  console.log("Workflow worker started");

  let draining = false;
  const drain = async () => {
    if (draining) return;
    draining = true;

    try {
      await enqueueScheduledWorkflowRuns();
      const now = new Date();

      const runs = await WorkflowRun.find({
        $or: [
          { status: "pending", $or: [{ nextRunAt: null }, { nextRunAt: { $lte: now } }] },
          { status: "running", $or: [{ leaseUntil: null }, { leaseUntil: { $lte: now } }] },
        ],

      })
        .sort({ createdAt: 1 })
        .limit(10);

      for (const run of runs) {

        // Atomically claim this execution so that
        // another worker does not execute it simultaneously.

        const claimed = await WorkflowRun.findOneAndUpdate(
          run.status === "pending"
            ? { _id: run._id, status: "pending", $or: [{ nextRunAt: null }, { nextRunAt: { $lte: now } }] }
            : { _id: run._id, status: "running", $or: [{ leaseUntil: null }, { leaseUntil: { $lte: now } }] },
          { $set: { status: "running", startedAt: run.startedAt || new Date(), leaseUntil: new Date(Date.now() + 5 * 60 * 1000) }, $inc: { attempts: 1 } },
          {
            new: true,
          }
        );

        if (!claimed) continue;

        await executeWorkflowRun(claimed, { recoverInterrupted: run.status === "running" });
      }

    } catch (error) {

      console.error(
        "Workflow worker error:",
        error.message
      );

    } finally { draining = false; }

  };
  void drain();
  setInterval(() => void drain(), 3000);
};
