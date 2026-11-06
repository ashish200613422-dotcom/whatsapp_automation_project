import WorkflowRun from "../models/WorkflowRun.js";

import {
  executeWorkflowRun,
} from "../services/workflowEngine.js";


let workerRunning = false;


export const startWorkflowWorker = () => {

  if (workerRunning) return;

  workerRunning = true;

  console.log("Workflow worker started");

  setInterval(async () => {

    try {

      const runs = await WorkflowRun.find({
        status: "pending",

        $or: [
          { nextRunAt: null },
          { nextRunAt: { $lte: new Date() } },
        ],

      })
        .sort({ createdAt: 1 })
        .limit(10);

      for (const run of runs) {

        // Atomically claim this execution so that
        // another worker does not execute it simultaneously.

        const claimed = await WorkflowRun.findOneAndUpdate(
          {
            _id: run._id,
            status: "pending",
            $or: [
              { nextRunAt: null },
              { nextRunAt: { $lte: new Date() } },
            ],
          },
          {
            status: "running",
            startedAt: run.startedAt || new Date(),
          },
          {
            new: true,
          }
        );

        if (!claimed) continue;

        await executeWorkflowRun(claimed);
      }

    } catch (error) {

      console.error(
        "Workflow worker error:",
        error.message
      );

    }

  }, 3000);
};