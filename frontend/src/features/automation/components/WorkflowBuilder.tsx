"use client";

import { useEffect, useState } from "react";

import {
  Plus,
  Trash2,
  X,
  Zap,
  MessageSquare,
  Clock,
  GitBranch,
} from "lucide-react";

import type {
  Workflow,
  WorkflowStep,
  CreateWorkflowData,
} from "../types/workflow.types";


interface Props {
  workflow: Workflow | null;

  onSave: (data: CreateWorkflowData, id?: string) => Promise<void>;

  onClose: () => void;
}


const emptyWorkflow: CreateWorkflowData = {
  name: "",
  description: "",

  phoneNumberId: "",

  trigger: {
    type: "any_message",
    keywords: [],
    matchType: "contains",
  },

  steps: [],
};


export default function WorkflowBuilder({
  workflow,
  onSave,
  onClose,
}: Props) {

  const [form, setForm] = useState<CreateWorkflowData>(emptyWorkflow);

  const [keywordInput, setKeywordInput] = useState("");

  const [saving, setSaving] = useState(false);


  useEffect(() => {

    if (workflow) {

      setForm({
        name: workflow.name,
        description: workflow.description,
        phoneNumberId: workflow.phoneNumberId,

        trigger: {
          ...workflow.trigger,
          keywords: [...workflow.trigger.keywords],
        },

        steps: workflow.steps.map((step) => ({ ...step })),
      });

    } else {

      setForm(emptyWorkflow);

    }

    setKeywordInput("");

  }, [workflow]);


  function addStep(type: WorkflowStep["type"]) {

    const step: WorkflowStep = {

      type,

      value: "",

      operator: "contains",

      text: "",

      seconds: 5,

      onFalse: "stop",

    };

    setForm((current) => ({

      ...current,

      steps: [...current.steps, step],

    }));

  }


  function updateStep(
    index: number,
    updates: Partial<WorkflowStep>
  ) {

    setForm((current) => ({

      ...current,

      steps: current.steps.map((step, i) =>
        i === index
          ? { ...step, ...updates }
          : step
      ),

    }));

  }


  function removeStep(index: number) {

    setForm((current) => ({

      ...current,

      steps: current.steps.filter(
        (_, i) => i !== index
      ),

    }));

  }


  function addKeyword() {

    const keyword = keywordInput.trim();

    if (!keyword) return;

    if (form.trigger.keywords.includes(keyword)) return;

    setForm((current) => ({

      ...current,

      trigger: {

        ...current.trigger,

        keywords: [
          ...current.trigger.keywords,
          keyword,
        ],

      },

    }));

    setKeywordInput("");

  }


  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    if (!form.name.trim()) {
      alert("Enter a workflow name");
      return;
    }

    if (!form.phoneNumberId.trim()) {
      alert("Enter your WhatsApp Phone Number ID");
      return;
    }

    if (
      form.trigger.type === "keyword" &&
      form.trigger.keywords.length === 0
    ) {
      alert("Add at least one trigger keyword");
      return;
    }

    if (form.steps.length === 0) {
      alert("Add at least one workflow step");
      return;
    }

    try {

      setSaving(true);

      await onSave(
        form,
        workflow?._id
      );

      onClose();

    } catch (error) {

      alert(
        error instanceof Error
          ? error.message
          : "Failed to save workflow"
      );

    } finally {

      setSaving(false);

    }

  }


  return (

    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">

      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6">

        <div className="mb-6 flex items-center justify-between">

          <div>

            <h2 className="text-2xl font-bold">

              {workflow ? "Edit workflow" : "Create workflow"}

            </h2>

            <p className="mt-1 text-sm text-gray-500">

              Build your WhatsApp automation.

            </p>

          </div>


          <button onClick={onClose} aria-label="Close builder">

            <X />

          </button>

        </div>


        <form onSubmit={handleSubmit} className="space-y-6">


          {/* BASIC INFORMATION */}

          <section className="space-y-3">

            <h3 className="font-semibold">
              Basic information
            </h3>

            <input
              className="w-full rounded-lg border p-3"
              placeholder="Workflow name"
              value={form.name}
              onChange={(e) =>
                setForm({
                  ...form,
                  name: e.target.value,
                })
              }
              required
            />

            <textarea
              className="w-full rounded-lg border p-3"
              placeholder="Describe this workflow"
              value={form.description}
              onChange={(e) =>
                setForm({
                  ...form,
                  description: e.target.value,
                })
              }
            />

            <input
              className="w-full rounded-lg border p-3"
              placeholder="WhatsApp Phone Number ID"
              value={form.phoneNumberId}
              onChange={(e) =>
                setForm({
                  ...form,
                  phoneNumberId: e.target.value,
                })
              }
              required
            />

          </section>


          {/* TRIGGER */}

          <section className="space-y-4 rounded-xl border p-5">

            <h3 className="flex items-center gap-2 font-semibold">

              <Zap size={18} />

              When should this workflow start?

            </h3>


            <select
              className="w-full rounded-lg border p-3"
              value={form.trigger.type}
              onChange={(e) =>

                setForm({

                  ...form,

                  trigger: {

                    ...form.trigger,

                    type: e.target.value as
                      "any_message" | "keyword",

                  },

                })

              }
            >

              <option value="any_message">
                Any incoming message
              </option>

              <option value="keyword">
                Specific keyword
              </option>

            </select>


            {form.trigger.type === "keyword" && (

              <>

                <div className="flex gap-2">

                  <input
                    className="flex-1 rounded-lg border p-3"
                    placeholder="Enter keyword"
                    value={keywordInput}
                    onChange={(e) =>
                      setKeywordInput(e.target.value)
                    }
                  />

                  <button
                    type="button"
                    onClick={addKeyword}
                    className="rounded-lg bg-blue-600 px-4 text-white"
                  >
                    Add
                  </button>

                </div>


                <div className="flex flex-wrap gap-2">

                  {form.trigger.keywords.map((keyword) => (

                    <button
                      type="button"
                      key={keyword}
                      onClick={() =>

                        setForm((current) => ({

                          ...current,

                          trigger: {

                            ...current.trigger,

                            keywords:
                              current.trigger.keywords.filter(
                                (item) => item !== keyword
                              ),

                          },

                        }))

                      }
                      className="rounded-full bg-blue-50 px-3 py-1 text-sm text-blue-700"
                    >
                      {keyword} ×
                    </button>

                  ))}

                </div>


                <label className="block text-sm font-medium">

                  Keyword matching

                  <select
                    className="mt-2 w-full rounded-lg border p-3"
                    value={form.trigger.matchType}
                    onChange={(e) =>
                      setForm({

                        ...form,

                        trigger: {

                          ...form.trigger,

                          matchType: e.target.value as
                            "contains" | "exact",

                        },

                      })
                    }
                  >

                    <option value="contains">
                      Contains keyword
                    </option>

                    <option value="exact">
                      Exact match
                    </option>

                  </select>

                </label>

              </>

            )}

          </section>


          {/* WORKFLOW STEPS */}

          <section className="space-y-4">

            <h3 className="font-semibold">
              Automation steps
            </h3>


            {form.steps.map((step, index) => (

              <div
                key={index}
                className="rounded-xl border p-4 space-y-3"
              >

                <div className="flex justify-between">

                  <b>Step {index + 1}</b>

                  <button
                    type="button"
                    onClick={() => removeStep(index)}
                  >
                    <Trash2 size={16} />
                  </button>

                </div>


                {step.type === "condition" && (

                  <>

                    <div className="flex items-center gap-2 text-sm font-medium">

                      <GitBranch size={16} />

                      Condition

                    </div>

                    <input
                      className="w-full rounded-lg border p-3"
                      placeholder="Message should contain..."
                      value={step.value || ""}
                      onChange={(e) =>
                        updateStep(index, {
                          value: e.target.value,
                        })
                      }
                    />

                    <select
                      className="w-full rounded-lg border p-3"
                      value={step.operator || "contains"}
                      onChange={(e) =>
                        updateStep(index, {
                          operator: e.target.value as
                            "contains" | "equals",
                        })
                      }
                    >

                      <option value="contains">
                        Contains
                      </option>

                      <option value="equals">
                        Equals
                      </option>

                    </select>

                    <label className="block text-sm">

                      If condition is false

                      <select
                        className="mt-2 w-full rounded-lg border p-3"
                        value={step.onFalse || "stop"}
                        onChange={(e) =>
                          updateStep(index, {
                            onFalse: e.target.value as
                              "stop" | "continue",
                          })
                        }
                      >

                        <option value="stop">
                          Stop workflow
                        </option>

                        <option value="continue">
                          Continue workflow
                        </option>

                      </select>

                    </label>

                  </>

                )}


                {step.type === "send_text" && (

                  <>

                    <div className="flex items-center gap-2 font-medium">

                      <MessageSquare size={16} />

                      Send WhatsApp message

                    </div>

                    <textarea
                      className="w-full rounded-lg border p-3"
                      placeholder="Enter your automated WhatsApp message"
                      value={step.text || ""}
                      onChange={(e) =>
                        updateStep(index, {
                          text: e.target.value,
                        })
                      }
                      required
                    />

                  </>

                )}


                {step.type === "delay" && (

                  <>

                    <div className="flex items-center gap-2 font-medium">

                      <Clock size={16} />

                      Delay

                    </div>

                    <label className="text-sm">

                      Delay duration (seconds)

                      <input
                        type="number"
                        min="0"
                        className="mt-2 w-full rounded-lg border p-3"
                        value={step.seconds ?? 5}
                        onChange={(e) =>
                          updateStep(index, {
                            seconds: Number(e.target.value),
                          })
                        }
                      />

                    </label>

                  </>

                )}

              </div>

            ))}


            {/* ADD STEP BUTTONS */}

            <div className="flex flex-wrap gap-2">

              <button
                type="button"
                onClick={() => addStep("condition")}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <GitBranch size={14} className="inline mr-1" />
                Add condition
              </button>


              <button
                type="button"
                onClick={() => addStep("send_text")}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <MessageSquare size={14} className="inline mr-1" />
                Add message
              </button>


              <button
                type="button"
                onClick={() => addStep("delay")}
                className="rounded-lg border px-3 py-2 text-sm"
              >
                <Clock size={14} className="inline mr-1" />
                Add delay
              </button>

            </div>

          </section>


          {/* ACTIONS */}

          <div className="flex justify-end gap-3 border-t pt-5">

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border px-5 py-2"
            >
              Cancel
            </button>


            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-green-700 px-5 py-2 text-white disabled:opacity-50"
            >

              {saving
                ? "Saving..."
                : workflow
                  ? "Update workflow"
                  : "Save workflow"
              }

            </button>

          </div>

        </form>

      </div>

    </div>

  );

}