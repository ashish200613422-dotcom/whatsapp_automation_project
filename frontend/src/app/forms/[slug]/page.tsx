"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { apiRequest } from "@/lib/api";

type PublicForm = { name: string; kind: string; slug: string; fields: { key: string; label: string; type: string; required: boolean; options: string[]; mapsTo: string }[] };

export default function PublicLeadFormPage() {
  return <Suspense fallback={<main className="min-h-screen p-12 text-center">Loading form…</main>}><PublicLeadFormContent /></Suspense>;
}

function PublicLeadFormContent() {
  const params = useParams<{ slug: string }>();
  const [form, setForm] = useState<PublicForm | null>(null);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const idempotencyKey = useRef("");
  if (!idempotencyKey.current && typeof crypto !== "undefined") idempotencyKey.current = crypto.randomUUID();

  useEffect(() => {
    let mounted = true;
    apiRequest(`/api/forms/public/${encodeURIComponent(params.slug)}`)
      .then((result) => { if (mounted) setForm(result.form); })
      .catch((error) => { if (mounted) setMessage(error instanceof Error ? error.message : "This form is unavailable."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [params.slug]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!form) return;
    setSubmitting(true); setMessage("");
    try {
      const submittedValues = { ...values };
      const appointmentField = form.fields.find((field) => field.mapsTo === "appointmentAt");
      if (appointmentField && typeof submittedValues[appointmentField.key] === "string" && submittedValues[appointmentField.key]) submittedValues[appointmentField.key] = new Date(submittedValues[appointmentField.key] as string).toISOString();
      const payload = { values: submittedValues, externalId: idempotencyKey.current, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      await apiRequest(`/api/forms/public/${encodeURIComponent(form.slug)}/submissions`, { method: "POST", body: JSON.stringify(payload) });
      setMessage("Thanks — your response has been recorded."); setValues({}); idempotencyKey.current = crypto.randomUUID();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to submit this form."); }
    finally { setSubmitting(false); }
  }

  return <main className="min-h-screen bg-stone-50 px-4 py-12 text-stone-900"><section className="mx-auto max-w-xl rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-9"><span className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Loopline · {form?.kind || "Form"}</span><h1 className="mt-3 text-2xl font-semibold">{loading ? "Loading form…" : form?.name || "Form unavailable"}</h1>
    {form && <form className="mt-7 space-y-5" onSubmit={submit}>{form.fields.map((field) => <label className="block text-sm font-medium" key={field.key}>{field.label}{field.required && <span aria-hidden="true"> *</span>}{field.type === "consent" ? <span className="mt-2 flex items-start gap-2 font-normal"><input className="mt-1" required={field.required} type="checkbox" checked={Boolean(values[field.key])} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.checked }))} /><span>Yes, I agree to receive the updates described above.</span></span> : field.type === "select" ? <select className="mt-2 block w-full rounded-lg border border-stone-300 p-3" required={field.required} value={String(values[field.key] || "")} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}><option value="">Select an option</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select> : <input className="mt-2 block w-full rounded-lg border border-stone-300 p-3" required={field.required} type={field.type === "date" && field.mapsTo === "appointmentAt" ? "datetime-local" : field.type} value={String(values[field.key] || "")} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} />}</label>)}<button disabled={submitting} className="w-full rounded-lg bg-emerald-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{submitting ? "Submitting…" : "Submit"}</button></form>}
    {message && <p role="status" className="mt-5 rounded-lg bg-stone-100 p-3 text-sm">{message}</p>}<p className="mt-6 text-xs text-stone-500">Providing consent is optional unless the form marks it as required. Your response is used to contact you about this request.</p>
  </section></main>;
}
