import { createRazorpayPaymentLink, listRazorpayPaymentLinks, receiveRazorpayWebhook } from "../services/razorpay.js";

export const createPaymentLink = async (req, res, next) => {
  try { return res.status(201).json({ success: true, ...await createRazorpayPaymentLink({ workspaceId: req.user.id, memberId: req.user.memberId, ...req.body }) }); }
  catch (error) { return next(error); }
};
export const listPaymentLinks = async (req, res, next) => {
  try { return res.json({ success: true, ...await listRazorpayPaymentLinks(req.user.id, req.query) }); }
  catch (error) { return next(error); }
};
export const razorpayWebhook = async (req, res, next) => {
  try {
    const result = await receiveRazorpayWebhook({ rawBody: req.rawBody, signature: req.headers["x-razorpay-signature"], eventId: req.headers["x-razorpay-event-id"], body: req.body });
    return res.status(200).json({ success: true, ...result });
  } catch (error) { return next(error); }
};
