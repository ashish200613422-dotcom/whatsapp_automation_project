import * as workflowService from "../services/workflow.js";


export const create = async (req, res, next) => {
  try {

    const savedWorkflow = await workflowService.createWorkflow(
      req.user.id,
      req.body
    );

    res.status(201).json({
      success: true,
      message: "Workflow created successfully",
      data: savedWorkflow,
    });

  } catch (error) {
    next(error);
  }
};


export const getAll = async (req, res, next) => {
  try {

    const workflows = await workflowService.getWorkflows(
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

    const savedWorkflow = await workflowService.getWorkflowById(
      req.user.id,
      req.params.id
    );

    if (!savedWorkflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      data: savedWorkflow,
    });

  } catch (error) {
    next(error);
  }
};


export const update = async (req, res, next) => {
  try {

    const savedWorkflow = await workflowService.updateWorkflow(
      req.user.id,
      req.params.id,
      req.body
    );

    if (!savedWorkflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      message: "Workflow updated successfully",
      data: savedWorkflow,
    });

  } catch (error) {
    next(error);
  }
};


export const remove = async (req, res, next) => {
  try {

    const savedWorkflow = await workflowService.deleteWorkflow(
      req.user.id,
      req.params.id
    );

    if (!savedWorkflow) {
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

    const savedWorkflow = await workflowService.activateWorkflow(
      req.user.id,
      req.params.id
    );

    if (!savedWorkflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      message: "Workflow activated successfully",
      data: savedWorkflow,
    });

  } catch (error) {
    next(error);
  }
};


export const deactivate = async (req, res, next) => {
  try {

    const savedWorkflow = await workflowService.deactivateWorkflow(
      req.user.id,
      req.params.id
    );

    if (!savedWorkflow) {
      return res.status(404).json({
        success: false,
        message: "Workflow not found",
      });
    }

    res.json({
      success: true,
      message: "Workflow deactivated successfully",
      data: savedWorkflow,
    });

  } catch (error) {
    next(error);
  }
};

export const getRuns = async (req, res, next) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 25);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return res.status(400).json({ success: false, message: "page must be positive and limit must be between 1 and 100" });
    const data = await workflowService.getWorkflowRuns(req.user.id, req.params.id, { page, limit });
    return res.json({ success: true, data });
  } catch (error) { next(error); }
};

export const retryRun = async (req, res, next) => {
  try {
    const run = await workflowService.retryWorkflowRun(req.user.id, req.params.id, req.params.runId);
    return res.status(202).json({ success: true, data: run });
  } catch (error) { next(error); }
};

export const test = async (req, res, next) => {
  try {
    const result = await workflowService.testWorkflow(req.user.id, req.params.id, req.body || {});
    return res.json({ success: true, data: result });
  } catch (error) { next(error); }
};
