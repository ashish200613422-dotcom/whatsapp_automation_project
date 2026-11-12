import Workflow from "../models/workflow.js";

export const createWorkflow = async (userId, data) => {
  const workflow = await Workflow.create({
    userId,

    name: data.name,

    description: data.description,

    phoneNumberId: data.phoneNumberId,

    trigger: data.trigger,

    steps: data.steps,

    status: "draft",
  });

  return workflow;
};


export const getWorkflows = async (userId) => {
  return await Workflow.find({ userId })
    .sort({ createdAt: -1 });
};


export const getWorkflowById = async (userId, workflowId) => {
  return await Workflow.findOne({
    _id: workflowId,
    userId,
  });
};


export const updateWorkflow = async (
  userId,
  workflowId,
  data
) => {
  return await Workflow.findOneAndUpdate(
    {
      _id: workflowId,
      userId,
    },
    {
      $set: {
        name: data.name,
        description: data.description,
        trigger: data.trigger,
        steps: data.steps,
        phoneNumberId: data.phoneNumberId,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );
};


export const deleteWorkflow = async (userId, workflowId) => {
  return await Workflow.findOneAndDelete({
    _id: workflowId,
    userId,
  });
};


export const activateWorkflow = async (userId, workflowId) => {
  return await Workflow.findOneAndUpdate(
    {
      _id: workflowId,
      userId,
    },
    {
      status: "active",
    },
    {
      new: true,
    }
  );
};


export const deactivateWorkflow = async (userId, workflowId) => {
  return await Workflow.findOneAndUpdate(
    {
      _id: workflowId,
      userId,
    },
    {
      status: "inactive",
    },
    {
      new: true,
    }
  );
};