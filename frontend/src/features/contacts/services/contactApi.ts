import { apiRequest } from "../../../lib/api";

import type {
  ApiContact,
  ContactPagination,
  ImportSummary,
  NewContactPayload,
  Person,
  ContactAttributeDefinition,
  ContactTagDefinition,
} from "../types";

export const CONTACT_PAGE_SIZE = 25;

// ----------------------------------------
// Backend contact -> UI person
// ----------------------------------------

const TONES = ["rose", "blue", "green", "gold", "lilac"];

function toneFor(seed: string): string {
  let hash = 0;

  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  return TONES[hash % TONES.length];
}

function initialsFor(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return letters || "#";
}

export function toPerson(contact: ApiContact): Person {
  const name = contact.name?.trim() || "Unnamed contact";

  return {
    id: contact._id,
    name,
    initials: initialsFor(contact.name || ""),
    // Stored as digits with country code, shown with a leading "+"
    phone: `+${contact.phone}`,
    email: contact.email || "No email",
    segment: contact.segment || "General",
    consent: contact.optedIn,
    tone: toneFor(contact.phone),
    tags: contact.tags || [],
    attributes: contact.attributes || {},
    optedOut: contact.optedOut,
    suppressed: contact.suppressed,
    suppressionLists: contact.suppressionLists || [],
    source: contact.source,
    optedInAt: contact.optedInAt,
    optInSource: contact.optInSource,
    consentHistory: contact.consentHistory || [],
  };
}

// ----------------------------------------
// LIST
// ----------------------------------------

export async function fetchContacts(params: {
  page: number;
  limit?: number;
  search?: string;
  optedIn?: boolean;
  tag?: string;
  source?: string;
  segmentId?: string;
  attributeKey?: string;
  attributeValue?: string;
}): Promise<{ contacts: Person[]; pagination: ContactPagination }> {
  const query = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit ?? CONTACT_PAGE_SIZE),
  });

  if (params.search) {
    query.set("search", params.search);
  }

  if (params.optedIn !== undefined) {
    query.set("optedIn", String(params.optedIn));
  }
  if (params.tag) query.set("tag", params.tag);
  if (params.source) query.set("source", params.source);
  if (params.segmentId) query.set("segmentId", params.segmentId);
  if (params.attributeKey && params.attributeValue !== undefined) {
    query.set("attributeKey", params.attributeKey);
    query.set("attributeValue", params.attributeValue);
  }

  const data = await apiRequest(`/api/contacts?${query.toString()}`);

  return {
    contacts: ((data.contacts ?? []) as ApiContact[]).map(toPerson),
    pagination: data.pagination as ContactPagination,
  };
}

// ----------------------------------------
// ADD ONE
// ----------------------------------------

export async function createContact(
  payload: NewContactPayload,
): Promise<Person> {
  const data = await apiRequest("/api/contacts", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  return toPerson(data.contact as ApiContact);
}

export async function updateContact(id: string, patch: {
  name?: string;
  email?: string;
  segment?: string;
  tags?: string[];
  attributes?: Record<string, unknown>;
}): Promise<ApiContact> {
  const data = await apiRequest(`/api/contacts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
  return data.contact as ApiContact;
}

export async function deleteContact(id: string): Promise<void> {
  await apiRequest(`/api/contacts/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function updateContactConsent(id: string, input: {
  optedIn: boolean;
  source: string;
  note?: string;
}): Promise<ApiContact> {
  const data = await apiRequest(`/api/contacts/${encodeURIComponent(id)}/consent`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.contact as ApiContact;
}

export async function setContactSuppression(id: string, input: {
  suppressed: boolean;
  list?: string;
  source?: string;
  note?: string;
}): Promise<ApiContact> {
  const data = await apiRequest(`/api/contacts/${encodeURIComponent(id)}/suppression`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.contact as ApiContact;
}

export async function addContactNote(id: string, body: string): Promise<{ body: string; createdAt: string; createdBy?: string }[]> {
  const data = await apiRequest(`/api/contacts/${encodeURIComponent(id)}/notes`, {
    method: "POST",
    body: JSON.stringify({ body }),
  });
  return data.notes;
}

export async function createContactAttribute(input: {
  label: string;
  key?: string;
  type?: "text" | "number" | "date" | "boolean";
}): Promise<unknown> {
  const data = await apiRequest("/api/contacts/attributes", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.attribute;
}

export async function createContactTag(name: string): Promise<ContactTagDefinition> {
  const data = await apiRequest("/api/contacts/tags", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  return data.tag as ContactTagDefinition;
}

export async function fetchContactDefinitions(): Promise<{
  tags: ContactTagDefinition[];
  attributes: ContactAttributeDefinition[];
}> {
  const [tagData, attributeData] = await Promise.all([
    apiRequest("/api/contacts/tags"),
    apiRequest("/api/contacts/attributes"),
  ]);
  return {
    tags: (tagData.tags ?? []) as ContactTagDefinition[],
    attributes: (attributeData.attributes ?? []) as ContactAttributeDefinition[],
  };
}

export async function saveContactSegment(input: {
  id?: string;
  name: string;
  type?: "static" | "dynamic";
  logic?: "and" | "or";
  conditions: { field: string; operator: string; value?: unknown }[];
  contactIds?: string[];
}): Promise<ContactSegment> {
  const data = await apiRequest("/api/contacts/segments", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return { ...data.segment, count: data.count } as ContactSegment;
}

export type ContactSegment = { _id: string; name: string; type: "static" | "dynamic"; logic: "and" | "or"; conditions: { field: string; operator: string; value?: unknown }[]; contactIds?: string[]; count: number };

export async function fetchContactSegments(): Promise<ContactSegment[]> {
  const data = await apiRequest("/api/contacts/segments");
  return (data.segments ?? []) as ContactSegment[];
}

export async function fetchSegmentContacts(id: string): Promise<{ contacts: ApiContact[]; total: number }> {
  const data = await apiRequest(`/api/contacts/segments/${encodeURIComponent(id)}/contacts`);
  return { contacts: (data.contacts ?? []) as ApiContact[], total: Number(data.total ?? 0) };
}

export async function deleteContactSegment(id: string): Promise<void> {
  await apiRequest(`/api/contacts/segments/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// ----------------------------------------
// IMPORT CSV
// ----------------------------------------

export async function importContactsCsv(
  file: File,
  options: { defaultOptedIn: boolean },
): Promise<ImportSummary> {
  const formData = new FormData();

  // The field name must be "file" (matches the backend upload middleware)
  formData.append("file", file);
  formData.append("defaultOptedIn", String(options.defaultOptedIn));

  // apiRequest leaves Content-Type unset for FormData so the browser adds the boundary
  const data = await apiRequest("/api/contacts/import", {
    method: "POST",
    body: formData,
  });

  return data.summary as ImportSummary;
}

// ----------------------------------------
// DOWNLOAD SAMPLE CSV
// ----------------------------------------

// Fetched with the login cookie, then saved as a file
export async function downloadContactsTemplate(): Promise<void> {
  const csv = await apiRequest("/api/contacts/template");

  const blob = new Blob([String(csv)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = "contacts-template.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export async function downloadContactsExport(): Promise<void> {
  const csv = await apiRequest("/api/contacts/export");
  const blob = new Blob([String(csv)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "contacts-export.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
