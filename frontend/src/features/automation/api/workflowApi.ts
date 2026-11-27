import { apiRequest } from "@/lib/api";

import type {
  Workflow,
  CreateWorkflowData,
  WorkflowRunRecord,
  WorkflowRunStats,
} from "../types/workflow.types";

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

// =====================================
// GET ALL WORKFLOWS
// =====================================

export async function getWorkflows(): Promise<Workflow[]> {

  const response = await apiRequest(
    "/api/workflows"
  ) as ApiResponse<Workflow[]>;

  return response.data;

}

// =====================================
// GET SINGLE WORKFLOW
// =====================================

export async function getWorkflow(
  id: string
): Promise<Workflow> {

  const response = await apiRequest(
    `/api/workflows/${id}`
  ) as ApiResponse<Workflow>;

  return response.data;

}

// =====================================
// CREATE WORKFLOW
// =====================================

export async function createWorkflow(
  data: CreateWorkflowData
): Promise<Workflow> {

  const response = await apiRequest(
    "/api/workflows",
    {
      method: "POST",
      body: JSON.stringify(data),
    }
  ) as ApiResponse<Workflow>;

  return response.data;

}

// =====================================
// UPDATE WORKFLOW
// =====================================

export async function updateWorkflow(
  id: string,
  data: CreateWorkflowData
): Promise<Workflow> {

  const response = await apiRequest(
    `/api/workflows/${id}`,
    {
      method: "PUT",
      body: JSON.stringify(data),
    }
  ) as ApiResponse<Workflow>;

  return response.data;

}

// =====================================
// DELETE WORKFLOW
// =====================================

export async function deleteWorkflow(
  id: string
) {

  return apiRequest(
    `/api/workflows/${id}`,
    {
      method: "DELETE",
    }
  );

}

// =====================================
// ACTIVATE WORKFLOW
// =====================================

export async function activateWorkflow(
  id: string
) {

  return apiRequest(
    `/api/workflows/${id}/activate`,
    {
      method: "PATCH",
    }
  );

}

// =====================================
// DEACTIVATE WORKFLOW
// =====================================

export async function deactivateWorkflow(
  id: string
) {

  return apiRequest(
    `/api/workflows/${id}/deactivate`,
    {
      method: "PATCH",
    }
  );

}

export async function getWorkflowRuns(id: string): Promise<{ runs: WorkflowRunRecord[]; stats: WorkflowRunStats }> {
  const response = await apiRequest(`/api/workflows/${id}/runs`) as ApiResponse<{ runs: WorkflowRunRecord[]; stats: WorkflowRunStats }>;
  return response.data;
}

export async function retryWorkflowRun(id: string, runId: string): Promise<void> {
  await apiRequest(`/api/workflows/${id}/runs/${runId}/retry`, { method: "POST" });
}

export async function testWorkflow(id: string, input: { messageText?: string; eventType?: string }): Promise<{ triggerMatched: boolean; message: string; steps: { stepIndex: number; action: string; input: unknown; conditionMatched?: boolean }[] }> {
  const response = await apiRequest(`/api/workflows/${id}/test`, { method: "POST", body: JSON.stringify(input) }) as ApiResponse<{ triggerMatched: boolean; message: string; steps: { stepIndex: number; action: string; input: unknown; conditionMatched?: boolean }[] }>;
  return response.data;
}
