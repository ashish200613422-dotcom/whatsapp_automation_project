// Shape used by the UI (table rows, avatars, history view)
export type Person = {
  id?: string;
  name: string;
  initials: string;
  phone: string;
  email: string;
  segment: string;
  consent: boolean;
  tone: string;
  tags: string[];
  attributes?: Record<string, unknown>;
  optedOut?: boolean;
  suppressed?: boolean;
  suppressionLists?: string[];
  source?: string;
  optedInAt?: string | null;
  optInSource?: string;
  consentHistory?: { status: string; at: string; source: string; note?: string }[];
  notes?: { _id?: string; body: string; createdAt: string; createdBy?: string }[];
};

export type ConsentFilter = "All contacts" | "Opted in" | "No consent";

// Shape returned by the backend (/api/contacts)
export type ApiContact = {
  _id: string;
  name: string;
  phone: string;
  email: string;
  segment: string;
  optedIn: boolean;
  optedInAt: string | null;
  tags?: string[];
  attributes?: Record<string, unknown>;
  optInSource?: string;
  optedOut?: boolean;
  optedOutAt?: string | null;
  suppressed?: boolean;
  suppressionLists?: string[];
  consentHistory?: { status: string; at: string; source: string; note?: string }[];
  notes?: { _id?: string; body: string; createdAt: string; createdBy?: string }[];
  source: "manual" | "csv_import" | "bulk_api" | "whatsapp_inbound";
  createdAt: string;
  updatedAt: string;
};

export type ContactPagination = {
  page: number;
  limit: number;
  total: number;
  pages: number;
};

export type NewContactPayload = {
  name: string;
  phone: string;
  email?: string;
  segment?: string;
  optedIn: boolean;
  tags?: string[];
  attributes?: Record<string, unknown>;
};

export type ContactTagDefinition = { _id: string; name: string };
export type ContactAttributeDefinition = { _id: string; key: string; label: string; type: "text" | "number" | "date" | "boolean" };

export type ImportRowError = {
  row: number;
  phone: string;
  reason: string;
};

export type ImportSummary = {
  totalRows: number;
  created: number;
  alreadyExisting: number;
  duplicatesInFile: number;
  invalid: number;
  errors: ImportRowError[];
  errorsTruncated: boolean;
};
