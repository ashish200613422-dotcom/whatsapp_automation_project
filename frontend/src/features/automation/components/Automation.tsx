"use client";

import { useCallback, useEffect, useState } from "react";

import { Plus, RefreshCw, Workflow as WorkflowIcon, X, RotateCcw } from "lucide-react";

import {
  getWorkflows,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
  activateWorkflow,
  deactivateWorkflow,
  getWorkflowRuns,
  retryWorkflowRun,
  testWorkflow,
} from "../api/workflowApi";

import type {
  Workflow,
  CreateWorkflowData,
  WorkflowRunRecord,
  WorkflowRunStats,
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
  const [runsWorkflow, setRunsWorkflow] = useState<Workflow | null>(null);
  const [workflowRuns, setWorkflowRuns] = useState<WorkflowRunRecord[]>([]);
  const [workflowRunStats, setWorkflowRunStats] = useState<WorkflowRunStats | null>(null);
  const [runsLoading, setRunsLoading] = useState(false);


  // FETCH WORKFLOWS

  const fetchWorkflows = useCallback(async () => {

    try {

      const data = await getWorkflows();

      setError("");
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
    let mounted = true;
    getWorkflows().then((data) => {
      if (!mounted) return;
      setError("");
      setWorkflows(data);
    }).catch((err) => {
      if (mounted) setError(err instanceof Error ? err.message : "Unable to load workflows");
    }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);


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

  async function openRuns(workflow: Workflow) {
    setRunsWorkflow(workflow);
    setWorkflowRunStats(null);
    setRunsLoading(true);
    try { const result = await getWorkflowRuns(workflow._id); setWorkflowRuns(result.runs); setWorkflowRunStats(result.stats); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to load workflow runs."); }
    finally { setRunsLoading(false); }
  }

  async function retryRun(runId: string) {
    if (!runsWorkflow) return;
    try {
      await retryWorkflowRun(runsWorkflow._id, runId);
      const result = await getWorkflowRuns(runsWorkflow._id);
      setWorkflowRuns(result.runs);
      setWorkflowRunStats(result.stats);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to retry workflow run."); }
  }

  async function handleTest(workflow: Workflow) {
    const needsMessage = workflow.trigger.type === "any_message" || workflow.trigger.type === "keyword";
    const messageText = needsMessage ? window.prompt("Sample incoming message for the dry run:", workflow.trigger.keywords?.[0] || "I need help") : "";
    if (needsMessage && messageText === null) return;
    try {
      const result = await testWorkflow(workflow._id, {
        messageText: messageText || "",
        ...(workflow.trigger.type === "event" ? { eventType: workflow.trigger.eventType } : {}),
        ...(workflow.trigger.type === "scheduled" ? { eventType: "scheduled" } : {}),
      });
      const details = result.steps.map((step) => `Step ${step.stepIndex + 1}: ${step.action}${step.conditionMatched === undefined ? "" : step.conditionMatched ? " (condition matched)" : " (condition did not match)"}`).join("\n");
      window.alert(`${result.message}\n\n${result.triggerMatched ? details || "No steps to execute." : "Trigger did not match."}`);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Unable to run workflow dry run.");
    }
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
                onRuns={openRuns}
                onTest={handleTest}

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

      {runsWorkflow && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6" role="dialog" aria-modal="true"><header className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-semibold">Run history · {runsWorkflow.name}</h2><p className="text-sm text-gray-500">Execution results and failures for this workflow.</p></div><button aria-label="Close run history" onClick={() => setRunsWorkflow(null)}><X size={18} /></button></header>{workflowRunStats && <div className="mb-4 grid grid-cols-3 gap-2 text-center text-sm sm:grid-cols-6">{(["total", "completed", "failed", "unknown", "running", "pending"] as const).map((status) => <div className="rounded-lg bg-gray-50 p-2" key={status}><strong className="block">{workflowRunStats[status]}</strong><span className="capitalize text-gray-500">{status}</span></div>)}</div>}{runsLoading ? <p>Loading runs…</p> : workflowRuns.length ? <div className="space-y-3">{workflowRuns.map((run) => <article className="rounded-lg border p-4" key={run._id}><div className="flex items-center justify-between"><b>{run.status.toUpperCase()}</b><time className="text-sm text-gray-500">{new Date(run.createdAt).toLocaleString()}</time></div><p className="mt-1 text-sm">Step {run.currentStep + 1} · {run.attempts} attempts · {run.messageText}</p>{run.error && <p className="mt-2 text-sm text-red-700">{run.error}</p>}{run.stepResults?.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer">Step inputs and results ({run.stepResults.length})</summary><pre className="mt-1 max-h-64 overflow-auto rounded bg-gray-50 p-3">{JSON.stringify(run.stepResults.map((result) => ({ step: result.stepIndex + 1, action: result.action, attempt: result.attempt, status: result.status, input: result.input, result: result.result, error: result.error })), null, 2)}</pre></details>}{run.status === "failed" && runsWorkflow.status === "active" && <button className="mt-3 flex items-center gap-1 rounded border px-3 py-2 text-sm" onClick={() => void retryRun(run._id)}><RotateCcw size={14} />Retry failed run</button>}</article>)}</div> : <p>No runs yet.</p>}</section></div>}

    </div>

  );

}
