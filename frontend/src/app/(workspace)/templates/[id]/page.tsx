import { TemplateDetails } from "@/features/templates/components/TemplateDetails";

export function generateStaticParams() {
  return [
    { id: "welcome-message" },
    { id: "product-update" },
    { id: "order-confirmation" },
  ];
}

export default async function TemplateDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TemplateDetails id={id} />;
}
