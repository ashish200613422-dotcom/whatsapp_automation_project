import {
  createCannedResponse,
  deleteCannedResponse,
  listCannedResponses,
  updateCannedResponse,
} from "../services/cannedResponse.js";

export const listCannedResponsesController = async (req, res, next) => {
  try { return res.json({ success: true, data: await listCannedResponses(req.user.id) }); }
  catch (error) { return next(error); }
};

export const createCannedResponseController = async (req, res, next) => {
  try {
    const response = await createCannedResponse({ userId: req.user.id, memberId: req.user.memberId, title: req.body.title, body: req.body.body });
    return res.status(201).json({ success: true, data: response });
  } catch (error) { return next(error); }
};

export const updateCannedResponseController = async (req, res, next) => {
  try {
    const response = await updateCannedResponse({ userId: req.user.id, responseId: req.params.responseId, title: req.body.title, body: req.body.body });
    return res.json({ success: true, data: response });
  } catch (error) { return next(error); }
};

export const deleteCannedResponseController = async (req, res, next) => {
  try {
    await deleteCannedResponse({ userId: req.user.id, responseId: req.params.responseId });
    return res.json({ success: true });
  } catch (error) { return next(error); }
};
