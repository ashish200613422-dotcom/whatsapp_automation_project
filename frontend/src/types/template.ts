export interface TemplateComponent {
  type: string;
  format?: string;
  text?: string;
  example?: Record<string, unknown>;
  buttons?: Array<{
    type: string;
    text: string;
    url?: string;
    example?: string[];
    phone_number?: string;
  }>;
}

export interface Template {
  _id: string;
  wabaId?: string;
  metaTemplateId?: string;
  name: string;
  language: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  components: TemplateComponent[];
  status: string;
  qualityScore?: { score?: string } | string | null;
  rejectedReason?: string;
  createdAt?: string;
}

export interface CreateTemplatePayload {
  name: string;
  language: string;
  category: string;
  components: TemplateComponent[];
  wabaId?: string;
}
