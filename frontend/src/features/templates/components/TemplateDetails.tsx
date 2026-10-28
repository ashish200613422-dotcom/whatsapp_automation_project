import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeading, Pill } from "../../../components/ui/ui";

const templates: Record<string, { name: string; category: string; status: string; message: string }> = {
  "welcome-message": { name: "Welcome message", category: "Utility", status: "Approved", message: "Thanks for reaching out to Acme Studio. How can we help?" },
  "product-update": { name: "Product update", category: "Marketing", status: "Draft", message: "Hello {{1}}, discover what’s new at Acme Studio." },
  "order-confirmation": { name: "Order confirmation", category: "Utility", status: "Approved", message: "Your order {{1}} has been confirmed. We’ll share updates soon." },
};

export function TemplateDetails({ id }: { id: string }) {
  const template = templates[id];
  if (!template) {
    return <section className="panel empty-state"><h1>Template not found</h1><p>This sample template is not in the demo library.</p><Link className="button button-secondary" href="/templates"><ArrowLeft size={15} />Back to templates</Link></section>;
  }

  return <>
    <PageHeading title={template.name} detail="Review the details of this sample WhatsApp template." action={<Link className="button button-secondary" href="/templates"><ArrowLeft size={15} />All templates</Link>} />
    <section className="panel form narrow">
      <div className="list-toolbar"><span>Template status</span><Pill tone={template.status === "Approved" ? "green" : "gray"}>{template.status}</Pill></div>
      <label>Template name<input readOnly value={template.name} /></label>
      <label>Category<input readOnly value={template.category} /></label>
      <label>Message preview<textarea readOnly rows={4} value={template.message} /></label>
      <p className="plan-muted">Sample data only. This template is not connected to WhatsApp.</p>
    </section>
  </>;
}
