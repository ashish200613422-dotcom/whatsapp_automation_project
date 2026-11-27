import {
  createLeadForm,
  deleteLeadForm,
  getPublicLeadForm,
  listLeadForms,
  listLeadFormSubmissions,
  submitLeadForm,
  updateLeadForm,
} from "../services/leadForms.js";

export const listForms = async (req, res, next) => {
  try { return res.json({ success: true, forms: await listLeadForms(req.user.id) }); }
  catch (error) { return next(error); }
};
export const createForm = async (req, res, next) => {
  try { return res.status(201).json({ success: true, form: await createLeadForm(req.user.id, req.user.memberId, req.body) }); }
  catch (error) { return next(error); }
};
export const patchForm = async (req, res, next) => {
  try {
    const form = await updateLeadForm(req.user.id, req.params.formId, req.body);
    return form ? res.json({ success: true, form }) : res.status(404).json({ success: false, message: "Form not found" });
  } catch (error) { return next(error); }
};
export const removeForm = async (req, res, next) => {
  try { return await deleteLeadForm(req.user.id, req.params.formId) ? res.json({ success: true }) : res.status(404).json({ success: false, message: "Form not found" }); }
  catch (error) { return next(error); }
};
export const getFormPublic = async (req, res, next) => {
  try {
    const form = await getPublicLeadForm(req.params.slug);
    return form ? res.json({ success: true, form }) : res.status(404).json({ success: false, message: "Form not found or inactive" });
  } catch (error) { return next(error); }
};
export const postFormSubmission = async (req, res, next) => {
  try {
    const result = await submitLeadForm(req.params.slug, req.body);
    return res.status(result.duplicate ? 200 : 201).json({ success: true, ...result });
  } catch (error) { return next(error); }
};
export const getFormSubmissions = async (req, res, next) => {
  try { return res.json({ success: true, ...await listLeadFormSubmissions(req.user.id, req.query.formId, req.query) }); }
  catch (error) { return next(error); }
};
