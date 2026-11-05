"use client";

import { useEffect, useState } from "react";

import {
  getTemplates,
  createTemplate,
  deleteTemplate,
} from "@/lib/templateApi";

import { Template } from "@/types/template";

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    name: "",
    language: "en_US",
    category: "MARKETING",
    body: "",
  });

  async function loadTemplates() {
    try {
      setLoading(true);
      setError("");

      const data = await getTemplates();

      setTemplates(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || "Unable to fetch templates");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTemplates();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();

    setCreating(true);
    setError("");
    setSuccess("");

    try {
      const payload = {
        name: form.name.toLowerCase().trim(),
        language: form.language,
        category: form.category,
        components: [
          {
            type: "BODY",
            text: form.body,
          },
        ],
      };

      await createTemplate(payload);

      setSuccess("Template submitted successfully to the backend.");

      setForm({
        name: "",
        language: "en_US",
        category: "MARKETING",
        body: "",
      });

      setShowModal(false);

      await loadTemplates();
    } catch (err: any) {
      setError(err.message || "Template creation failed");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this template?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await deleteTemplate(id);

      setSuccess("Template deleted successfully.");

      await loadTemplates();
    } catch (err: any) {
      setError(err.message || "Unable to delete template");
    }
  }

  const filteredTemplates = templates.filter((template) =>
    template.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-[#080d19] p-6 text-white md:p-10">

      {/* Header */}

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-3xl font-bold">
            WhatsApp Templates
          </h1>

          <p className="mt-2 text-sm text-gray-400">
            Create, manage and monitor your WhatsApp message templates.
          </p>
        </div>

        <button
          onClick={() => setShowModal(true)}
          className="rounded-xl bg-blue-600 px-5 py-3 font-semibold hover:bg-blue-700"
        >
          + Create Template
        </button>

      </div>

      {/* Notifications */}

      {error && (
        <div className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-5 rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-green-400">
          {success}
        </div>
      )}

      {/* Statistics */}

      <div className="mb-8 grid gap-5 sm:grid-cols-3">

        <StatCard
          title="Total Templates"
          value={templates.length}
        />

        <StatCard
          title="Approved"
          value={templates.filter(
            (t) => t.status === "APPROVED"
          ).length}
        />

        <StatCard
          title="Pending"
          value={templates.filter(
            (t) =>
              t.status === "PENDING" ||
              t.status === "SUBMITTED"
          ).length}
        />

      </div>

      {/* Search */}

      <div className="mb-6 flex flex-wrap gap-3">

        <input
          type="text"
          placeholder="Search templates..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-md rounded-xl border border-gray-700 bg-[#111827] px-4 py-3 outline-none focus:border-blue-500"
        />

        <button
          onClick={loadTemplates}
          className="rounded-xl border border-gray-700 px-5 py-3 hover:bg-gray-800"
        >
          Refresh
        </button>

      </div>

      {/* Template List */}

      {loading ? (
        <div className="py-16 text-center text-gray-400">
          Loading templates...
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="rounded-2xl border border-gray-800 bg-[#111827] py-16 text-center">

          <h2 className="text-xl font-semibold">
            No templates found
          </h2>

          <p className="mt-2 text-gray-400">
            Create your first WhatsApp template.
          </p>

        </div>
      ) : (

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">

          {filteredTemplates.map((template) => (

            <div
              key={template._id}
              className="rounded-2xl border border-gray-800 bg-[#111827] p-5"
            >

              <div className="mb-4 flex items-center justify-between">

                <h3 className="font-semibold">
                  {template.name}
                </h3>

                <span className={`rounded-full px-3 py-1 text-xs ${
                  template.status === "APPROVED"
                    ? "bg-green-500/10 text-green-400"
                    : template.status === "REJECTED"
                    ? "bg-red-500/10 text-red-400"
                    : "bg-yellow-500/10 text-yellow-400"
                }`}>
                  {template.status}
                </span>

              </div>

              <p className="mb-3 text-sm text-gray-400">
                Category: {template.category}
              </p>

              <p className="mb-3 text-sm text-gray-400">
                Language: {template.language}
              </p>

              <div className="mb-5 rounded-lg bg-[#080d19] p-4 text-sm text-gray-300">

                {template.components?.find(
                  (component) => component.type === "BODY"
                )?.text || "No body content"}

              </div>

              <button
                onClick={() => handleDelete(template._id)}
                className="rounded-lg border border-red-500/30 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10"
              >
                Delete Template
              </button>

            </div>

          ))}

        </div>

      )}

      {/* Create Template Modal */}

      {showModal && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">

          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg rounded-2xl border border-gray-700 bg-[#111827] p-6"
          >

            <h2 className="mb-6 text-2xl font-bold">
              Create WhatsApp Template
            </h2>

            <label className="mb-2 block text-sm text-gray-300">
              Template Name
            </label>

            <input
              required
              minLength={1}
              maxLength={512}
              value={form.name}
              onChange={(e) =>
                setForm({ ...form, name: e.target.value })
              }
              placeholder="welcome_message"
              className="mb-5 w-full rounded-lg border border-gray-700 bg-[#080d19] p-3 outline-none"
            />

            <label className="mb-2 block text-sm text-gray-300">
              Category
            </label>

            <select
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value })
              }
              className="mb-5 w-full rounded-lg border border-gray-700 bg-[#080d19] p-3"
            >
              <option value="MARKETING">Marketing</option>
              <option value="UTILITY">Utility</option>
              <option value="AUTHENTICATION">Authentication</option>
            </select>

            <label className="mb-2 block text-sm text-gray-300">
              Language
            </label>

            <select
              value={form.language}
              onChange={(e) =>
                setForm({ ...form, language: e.target.value })
              }
              className="mb-5 w-full rounded-lg border border-gray-700 bg-[#080d19] p-3"
            >
              <option value="en_US">English (US)</option>
              <option value="en_GB">English (UK)</option>
              <option value="hi">Hindi</option>
            </select>

            <label className="mb-2 block text-sm text-gray-300">
              Message Body
            </label>

            <textarea
              required
              maxLength={1024}
              rows={5}
              value={form.body}
              onChange={(e) =>
                setForm({ ...form, body: e.target.value })
              }
              placeholder="Hello! Welcome to our business."
              className="mb-6 w-full rounded-lg border border-gray-700 bg-[#080d19] p-3 outline-none"
            />

            <div className="flex gap-3">

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex-1 rounded-lg border border-gray-700 py-3"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={creating}
                className="flex-1 rounded-lg bg-blue-600 py-3 font-semibold disabled:opacity-50"
              >
                {creating ? "Submitting..." : "Submit to Meta"}
              </button>

            </div>

          </form>

        </div>

      )}

    </div>
  );
}

function StatCard({
  title,
  value,
}: {
  title: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-gray-800 bg-[#111827] p-6">

      <p className="text-sm text-gray-400">
        {title}
      </p>

      <h2 className="mt-3 text-3xl font-bold">
        {value}
      </h2>

    </div>
  );
}