import type {
  Campaign,
  CampaignAnalytics,
  CreateCampaignPayload,
} from "../types";
import { apiFetch } from "../../../lib/apiUrl";


interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  campaign?: T;
  campaigns?: T[];
  analytics?: T;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await apiFetch(`/api/campaigns${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || `Request failed with status ${response.status}`,
    );
  }

  return data as T;
}

// GET ALL CAMPAIGNS
export async function getCampaigns(): Promise<Campaign[]> {
  const data = await request<ApiResponse<Campaign[]>>("");

  // Handle both normal arrays and accidentally nested arrays.
  const campaigns = data.campaigns ?? [];

  return campaigns.flat() as Campaign[];
}

// GET SINGLE CAMPAIGN
export async function getCampaign(id: string): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}`);

  if (!data.campaign) {
    throw new Error("Campaign not found.");
  }

  return data.campaign;
}

// CREATE CAMPAIGN
export async function createCampaign(
  payload: CreateCampaignPayload,
): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>("", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!data.campaign) {
    throw new Error(data.message || "Campaign creation failed.");
  }

  return data.campaign;
}

export type CampaignPreview = {
  audience: { type: "manual" | "all" | "tag" | "segment" | "campaign"; value?: string; campaignId?: string; filter?: string };
  eligibleRecipients: number;
  template: { name: string; language: string; category: string; components: Array<{ type: string; format?: string; text?: string; buttons?: Array<{ type: string; text: string }> }> };
};

export async function previewCampaign(payload: CreateCampaignPayload): Promise<CampaignPreview> {
  const data = await request<{ success: boolean; preview?: CampaignPreview }>("/preview", { method: "POST", body: JSON.stringify(payload) });
  if (!data.preview) throw new Error("Unable to preview campaign.");
  return data.preview;
}

// UPDATE CAMPAIGN
export async function updateCampaign(
  id: string,
  payload: Partial<CreateCampaignPayload>,
): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });

  if (!data.campaign) {
    throw new Error(data.message || "Campaign update failed.");
  }

  return data.campaign;
}

// DELETE CAMPAIGN
export async function deleteCampaign(id: string): Promise<void> {
  await request<ApiResponse<null>>(`/${id}`, {
    method: "DELETE",
  });
}

// START CAMPAIGN
export async function startCampaign(id: string): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}/start`, {
    method: "POST",
  });

  if (!data.campaign) {
    throw new Error(data.message || "Unable to start campaign.");
  }

  return data.campaign;
}

// PAUSE CAMPAIGN
export async function pauseCampaign(id: string): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}/pause`, {
    method: "POST",
  });

  if (!data.campaign) {
    throw new Error(data.message || "Unable to pause campaign.");
  }

  return data.campaign;
}

// RESUME CAMPAIGN
export async function resumeCampaign(id: string): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}/resume`, {
    method: "POST",
  });

  if (!data.campaign) {
    throw new Error(data.message || "Unable to resume campaign.");
  }

  return data.campaign;
}

export async function cancelScheduledCampaign(id: string): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}/cancel`, { method: "POST" });
  if (!data.campaign) throw new Error(data.message || "Unable to cancel scheduled campaign.");
  return data.campaign;
}

export async function duplicateCampaign(id: string): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}/duplicate`, { method: "POST" });
  if (!data.campaign) throw new Error(data.message || "Unable to duplicate campaign.");
  return data.campaign;
}

export async function retryFailedCampaign(id: string): Promise<Campaign> {
  const data = await request<ApiResponse<Campaign>>(`/${id}/retry-failed`, { method: "POST" });
  if (!data.campaign) throw new Error(data.message || "Unable to retry failed recipients.");
  return data.campaign;
}

// CAMPAIGN ANALYTICS
export async function getCampaignAnalytics(
  id: string,
): Promise<CampaignAnalytics> {
  const data = await request<ApiResponse<CampaignAnalytics>>(
    `/${id}/analytics`,
  );

  if (!data.analytics) {
    throw new Error("Unable to load campaign analytics.");
  }

  return data.analytics;
}
