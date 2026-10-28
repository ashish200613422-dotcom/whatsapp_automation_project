import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { PageHeading, Pill } from "../../../components/ui/ui";

const templates = [
  { id: "welcome-message", name: "Welcome message", category: "Utility", status: "Approved", updated: "Oct 18, 2026" },
  { id: "product-update", name: "Product update", category: "Marketing", status: "Draft", updated: "Oct 16, 2026" },
  { id: "order-confirmation", name: "Order confirmation", category: "Utility", status: "Approved", updated: "Oct 14, 2026" },
];

export function TemplatesPage() {
  return <>
    <PageHeading title="WhatsApp templates" detail="Review sample templates and create local drafts." action={<Link className="button button-primary" href="/templates/create"><Plus size={15} />Create template</Link>} />
    <section className="panel history-panel">
      <div className="list-toolbar"><b>Template library</b><span>{templates.length} sample templates</span></div>
      {templates.map((template) => <article className="history-row" key={template.id}>
        <div className="template-list-icon"><span>{template.name.slice(0, 1)}</span></div>
        <div><header><b>{template.name}</b><small>{template.category} · Updated {template.updated}</small></header><p>Preview and manage this sample WhatsApp message template.</p><Pill tone={template.status === "Approved" ? "green" : "gray"}>{template.status}</Pill></div>
        <Link className="link-button" href={`/templates/${template.id}`}>View <ArrowRight size={13} /></Link>
      </article>)}
      <p className="plan-muted">Sample data only. No templates are submitted to WhatsApp or Meta.</p>
    </section>
  </>;
}
