"use client";

import {
  Play,
  Pause,
  Trash2,
  Edit,
  MessageSquare,
  Activity,
  ListChecks,
} from "lucide-react";

import type {
  Workflow,
} from "../types/workflow.types";

interface Props {
  workflow: Workflow;

  onEdit: (workflow: Workflow) => void;

  onDelete: (id: string) => void;

  onActivate: (id: string) => void;

  onDeactivate: (id: string) => void;
  onRuns: (workflow: Workflow) => void;
  onTest: (workflow: Workflow) => void;
}

export default function WorkflowCard({
  workflow,
  onEdit,
  onDelete,
  onActivate,
  onDeactivate,
  onRuns,
  onTest,
}: Props) {

  const statusColor = {
    draft: "bg-gray-100 text-gray-600",
    active: "bg-green-100 text-green-700",
    inactive: "bg-yellow-100 text-yellow-700",
  };

  return (

    <article className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">

      <div className="flex justify-between items-start">

        <div>

          <h3 className="text-lg font-semibold text-gray-900">
            {workflow.name}
          </h3>

          <p className="text-sm text-gray-500 mt-1">
            {workflow.description || "No description"}
          </p>

        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${statusColor[workflow.status]}`}
        >
          {workflow.status.toUpperCase()}
        </span>

      </div>


      <div className="mt-5 space-y-3 text-sm text-gray-600">

        <div className="flex items-center gap-2">

          <MessageSquare size={16} />

          <span>
            Trigger: {workflow.trigger.type === "any_message" ? "Any incoming message" : workflow.trigger.type === "keyword" ? "Keyword matching" : workflow.trigger.type === "scheduled" ? `Scheduled for ${workflow.trigger.scheduledAt ? new Date(workflow.trigger.scheduledAt).toLocaleString() : "one time"}` : `Campaign ${workflow.trigger.eventType?.replace("campaign_", "") || "event"}`}
          </span>

        </div>


        {workflow.trigger.type === "keyword" && (

          <div className="flex flex-wrap gap-2">

            {workflow.trigger.keywords.map((keyword) => (

              <span
                key={keyword}
                className="rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-700"
              >
                {keyword}
              </span>

            ))}

          </div>

        )}


        <div className="flex items-center gap-2">

          <Activity size={16} />

          <span>
            {workflow.steps.length} workflow steps
          </span>

        </div>


        <div className="flex items-center gap-2">

          <Activity size={16} />

          <span>
            {workflow.totalExecutions} executions
          </span>

        </div>

      </div>


      <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">

        <button
          onClick={() => onEdit(workflow)}
          disabled={workflow.status === "active"}
          title={workflow.status === "active" ? "Deactivate before editing" : "Edit workflow"}
          className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"
        >
          <Edit size={14} />
          Edit
        </button>

        <button onClick={() => onRuns(workflow)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><ListChecks size={14} />Run history</button>
        <button onClick={() => onTest(workflow)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><Play size={14} />Dry run</button>


        {workflow.status === "active" ? (

          <button
            onClick={() => onDeactivate(workflow._id)}
            className="flex items-center gap-1 rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-700"
          >
            <Pause size={14} />
            Pause
          </button>

        ) : (

          <button
            onClick={() => onActivate(workflow._id)}
            className="flex items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700"
          >
            <Play size={14} />
            Activate
          </button>

        )}


        <button
          onClick={() => onDelete(workflow._id)}
          disabled={workflow.status === "active"}
          title={workflow.status === "active" ? "Deactivate before deleting" : "Delete workflow"}
          className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600"
        >
          <Trash2 size={14} />
          Delete
        </button>

      </div>

    </article>

  );

}
