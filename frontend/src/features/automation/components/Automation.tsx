"use client";

import { useCallback, useEffect, useState } from "react";

import { Plus, RefreshCw, Workflow as WorkflowIcon } from "lucide-react";

import {
  getWorkflows,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
  activateWorkflow,
  deactivateWorkflow,
} from "../api/workflowApi";

import type {
  Workflow,
  CreateWorkflowData,
} from "../types/workflow.types";

import WorkflowCard from "./WorkflowCard";

import WorkflowBuilder from "./WorkflowBuilder";


export default function Automation() {

  const [workflows, setWorkflows] = useState<Workflow[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [builderOpen, setBuilderOpen] = useState(false);

  const [selectedWorkflow, setSelectedWorkflow] =
    useState<Workflow | null>(null);


  // FETCH WORKFLOWS

  const fetchWorkflows = useCallback(async () => {

    try {

      setLoading(true);

      setError("");

      const data = await getWorkflows();

      setWorkflows(data);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load workflows"
      );

    } finally {

      setLoading(false);

    }

  }, []);


  useEffect(() => {

    fetchWorkflows();

  }, [fetchWorkflows]);


  // CREATE OR UPDATE

  async function handleSave(
    data: CreateWorkflowData,
    id?: string
  ) {

    if (id) {

      await updateWorkflow(id, data);

    } else {

      await createWorkflow(data);

    }

    await fetchWorkflows();

  }


  // DELETE

  async function handleDelete(id: string) {

    if (!window.confirm("Delete this workflow permanently?")) {
      return;
    }

    try {

      await deleteWorkflow(id);

      await fetchWorkflows();

    } catch (err) {

      alert(
        err instanceof Error
          ? err.message
          : "Unable to delete workflow"
      );

    }

  }


  // ACTIVATE

  async function handleActivate(id: string) {

    try {

      await activateWorkflow(id);

      await fetchWorkflows();

    } catch (err) {

      alert(
        err instanceof Error
          ? err.message
          : "Unable to activate workflow"
      );

    }

  }


  // DEACTIVATE

  async function handleDeactivate(id: string) {

    try {

      await deactivateWorkflow(id);

      await fetchWorkflows();

    } catch (err) {

      alert(
        err instanceof Error
          ? err.message
          : "Unable to deactivate workflow"
      );

    }

  }


  function openCreate() {

    setSelectedWorkflow(null);

    setBuilderOpen(true);

  }


  function openEdit(workflow: Workflow) {

    setSelectedWorkflow(workflow);

    setBuilderOpen(true);

  }


  const activeCount = workflows.filter(
    (workflow) => workflow.status === "active"
  ).length;


  return (

    <div className="space-y-6">


      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <span className="text-xs font-semibold tracking-widest text-green-700">
            WHATSAPP AUTOMATION
          </span>

          <h1 className="mt-2 text-3xl font-bold text-gray-900">
            Automation workflows
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Build automated customer journeys for your WhatsApp business.
          </p>

        </div>


        <div className="flex gap-2">

          <button
            onClick={fetchWorkflows}
            className="flex items-center gap-2 rounded-lg border px-4 py-2"
          >
            <RefreshCw size={15} />
            Refresh
          </button>


          <button
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-white"
          >
            <Plus size={17} />
            Create workflow
          </button>

        </div>

      </div>


      {/* STATISTICS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        <div className="rounded-xl border bg-white p-5">

          <p className="text-sm text-gray-500">
            Total workflows
          </p>

          <h2 className="mt-2 text-3xl font-bold">
            {workflows.length}
          </h2>

        </div>


        <div className="rounded-xl border bg-white p-5">

          <p className="text-sm text-gray-500">
            Active workflows
          </p>

          <h2 className="mt-2 text-3xl font-bold text-green-700">
            {activeCount}
          </h2>

        </div>


        <div className="rounded-xl border bg-white p-5">

          <p className="text-sm text-gray-500">
            Total executions
          </p>

          <h2 className="mt-2 text-3xl font-bold">
            {workflows.reduce(
              (total, item) => total + item.totalExecutions,
              0
            )}
          </h2>

        </div>

      </div>


      {/* ERROR */}

      {error && (

        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">

          {error}

          <button
            onClick={fetchWorkflows}
            className="ml-3 underline"
          >
            Try again
          </button>

        </div>

      )}


      {/* WORKFLOW LIST */}

      <section>

        <div className="mb-4 flex items-center gap-2">

          <WorkflowIcon size={20} />

          <h2 className="text-lg font-semibold">
            Your workflows
          </h2>

        </div>


        {loading ? (

          <div className="rounded-xl border bg-white p-10 text-center">
            Loading workflows...
          </div>

        ) : workflows.length === 0 ? (

          <div className="rounded-xl border bg-white p-12 text-center">

            <WorkflowIcon
              size={35}
              className="mx-auto text-gray-400"
            />

            <h3 className="mt-4 text-xl font-semibold">
              No workflows created yet
            </h3>

            <p className="mt-2 text-sm text-gray-500">
              Start automating your customer conversations.
            </p>

            <button
              onClick={openCreate}
              className="mt-5 rounded-lg bg-green-700 px-5 py-3 text-white"
            >
              Create your first workflow
            </button>

          </div>

        ) : (

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">

            {workflows.map((workflow) => (

              <WorkflowCard

                key={workflow._id}

                workflow={workflow}

                onEdit={openEdit}

                onDelete={handleDelete}

                onActivate={handleActivate}

                onDeactivate={handleDeactivate}

              />

            ))}

          </div>

        )}

      </section>


      {/* BUILDER */}

      {builderOpen && (

        <WorkflowBuilder

          workflow={selectedWorkflow}

          onSave={handleSave}

          onClose={() => {
            setBuilderOpen(false);
            setSelectedWorkflow(null);
          }}

        />

      )}

    </div>

  );

}