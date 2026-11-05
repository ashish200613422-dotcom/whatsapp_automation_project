export interface TemplateComponent {
  type: string;
  format?: string;
  text?: string;
  buttons?: Array<{
    type: string;
    text: string;
    url?: string;
    phone_number?: string;
  }>;
}

export interface Template {
  _id: string;
  metaTemplateId?: string;
  name: string;
  language: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  components: TemplateComponent[];
  status: string;
  createdAt?: string;
}

export interface CreateTemplatePayload {
  name: string;
  language: string;
  category: string;
  components: TemplateComponent[];
  wabaId?: string;
}