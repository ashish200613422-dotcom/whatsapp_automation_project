import * as workflow from "../services/workflow.js";


export const create = async (req, res, next) => {
  try {

    const workflow = await workflow.createWorkflow(
      req.user.id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Workflow created successfully",
      data: workflow,
    });

  } catch (error) {
    next(error);
  }
};


export const getAll = async (req, res, next) => {
  try {

    const workflows = await workflow.getWorkflows(
      req.user.id
    );

    res.status(200).json({
      success: true,
      data: workflows,
    });

  } catch (error) {
    next(error);
  }
};


export const getOne = async (req, res, next) => {
  try {

    const workflow = await workflow.getWorkflowById(
      req.user.id,
      req.params.id
    );

    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      data: workflow,
    });

  } catch (error) {
    next(error);
  }
};


export const update = async (req, res, next) => {
  try {

    const workflow = await workflow.updateWorkflow(
      req.user.id,
      req.params.id,
      req.body
    );

    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      message: "Workflow updated successfully",
      data: workflow,
    });

  } catch (error) {
    next(error);
  }
};


export const remove = async (req, res, next) => {
  try {

    const workflow = await workflow.deleteWorkflow(
      req.user.id,
      req.params.id
    );

    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      message: "Workflow deleted successfully",
    });

  } catch (error) {
    next(error);
  }
};


export const activate = async (req, res, next) => {
  try {

    const workflow = await workflow.activateWorkflow(
      req.user.id,
      req.params.id
    );

    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      message: "Workflow activated successfully",
      data: workflow,
    });

  } catch (error) {
    next(error);
  }
};


export const deactivate = async (req, res, next) => {
  try {

    const workflow = await workflow.deactivateWorkflow(
      req.user.id,
      req.params.id
    );

    if (!workflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      message: "Workflow deactivated successfully",
      data: workflow,
    });

  } catch (error) {
    next(error);
  }
};