import mongoose from "mongoose";
import Campaign from "../models/Campaign.js";
import CampaignEvent from "../models/CampaignEvent.js";
import Contact from "../models/contacts.js";
import Conversation from "../models/conversation.js";
import Message from "../models/message.js";
import User from "../models/user.js";
import Workflow from "../models/workflow.js";
import WorkflowRun from "../models/workflowRun.js";
import WorkspaceAuditEvent from "../models/workspaceAuditEvent.js";
import LeadFormSubmission from "../models/LeadFormSubmission.js";
import LeadForm from "../models/LeadForm.js";

const invalid = (message) => Object.assign(new Error(message), { statusCode: 400 });

const parseRange = ({ from, to } = {}) => {
  const end = to ? new Date(to) : new Date();
  const start = from ? new Date(from) : new Date(end.getTime() - 29 * 86_400_000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw invalid("Choose a valid report date range");
  if (end - start > 366 * 86_400_000) throw invalid("Report date ranges can be at most one year");
  return { start, end };
};

export const getWorkspaceReport = async (workspaceId, reportType, query = {}) => {
  const supported = ["messages", "campaigns", "workflows", "team", "contacts", "conversions", "forms"];
  if (!supported.includes(reportType)) throw invalid(`Choose a report type: ${supported.join(", ")}`);
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 50);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw invalid("page must be positive and limit must be between 1 and 100");
  const { start, end } = parseRange(query);
  const workspaceObjectId = new mongoose.Types.ObjectId(String(workspaceId));
  const skip = (page - 1) * limit;
  let rows = [];
  let total = 0;
  let summary = {};

  if (reportType === "messages") {
    const filter = { userId: workspaceId, timestamp: { $gte: start, $lte: end } };
    [rows, total, summary] = await Promise.all([
      Message.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit).select("conversationId sender messageType status timestamp campaignId inReplyToMessageId").lean(),
      Message.countDocuments(filter),
      Message.aggregate([{ $match: { ...filter, userId: workspaceObjectId } }, { $group: { _id: { sender: "$sender", status: "$status" }, count: { $sum: 1 } } }]),
    ]);
    const conversationIds = [...new Set(rows.map((row) => String(row.conversationId)))];
    const conversations = await Conversation.find({ userId: workspaceId, _id: { $in: conversationIds } }).select("_id customerPhone").lean();
    const phones = new Map(conversations.map((item) => [String(item._id), item.customerPhone]));
    rows = rows.map(({ conversationId, ...row }) => ({ ...row, customerPhone: phones.get(String(conversationId)) || "" }));
    summary = Object.fromEntries(summary.map(({ _id, count }) => [`${_id.sender}_${_id.status}`, count]));
  } else if (reportType === "campaigns") {
    const filter = { userId: workspaceId, createdAt: { $gte: start, $lte: end } };
    [rows, total, summary] = await Promise.all([
      Campaign.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).select("name status createdAt scheduledAt stats").lean(),
      Campaign.countDocuments(filter),
      Campaign.aggregate([{ $match: { ...filter, userId: workspaceObjectId } }, { $group: { _id: "$status", campaigns: { $sum: 1 }, recipients: { $sum: "$stats.total" }, sent: { $sum: "$stats.sent" }, delivered: { $sum: "$stats.delivered" }, read: { $sum: "$stats.read" }, failed: { $sum: "$stats.failed" }, clicked: { $sum: "$stats.clicked" }, replied: { $sum: "$stats.replied" } } }]),
    ]);
    summary = Object.fromEntries(summary.map((item) => [item._id, { campaigns: item.campaigns, recipients: item.recipients, sent: item.sent, delivered: item.delivered, read: item.read, failed: item.failed, clicked: item.clicked, replied: item.replied }]));
  } else if (reportType === "workflows") {
    const filter = { userId: workspaceId, createdAt: { $gte: start, $lte: end } };
    [rows, total, summary] = await Promise.all([
      WorkflowRun.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).select("workflowId status customerNumber triggerEventType createdAt completedAt attempts error stepResults").lean(),
      WorkflowRun.countDocuments(filter),
      WorkflowRun.aggregate([{ $match: { ...filter, userId: workspaceObjectId } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);
    const ids = [...new Set(rows.map((row) => String(row.workflowId)))];
    const workflows = await Workflow.find({ userId: workspaceId, _id: { $in: ids } }).select("_id name").lean();
    const names = new Map(workflows.map((item) => [String(item._id), item.name]));
    rows = rows.map(({ workflowId, stepResults, ...row }) => ({ ...row, workflowName: names.get(String(workflowId)) || "Deleted workflow", stepCount: stepResults?.length || 0 }));
    summary = Object.fromEntries(summary.map(({ _id, count }) => [_id, count]));
  } else if (reportType === "team") {
    const filter = { workspaceId, createdAt: { $gte: start, $lte: end } };
    [rows, total, summary] = await Promise.all([
      WorkspaceAuditEvent.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      WorkspaceAuditEvent.countDocuments(filter),
      WorkspaceAuditEvent.aggregate([{ $match: { ...filter, workspaceId: workspaceObjectId } }, { $group: { _id: "$action", count: { $sum: 1 } } }]),
    ]);
    const memberIds = [...new Set(rows.map((row) => row.actorId).filter(Boolean).map(String))];
    const members = await User.find({ workspaceId, _id: { $in: memberIds } }).select("_id name email").lean();
    const actors = new Map(members.map((member) => [String(member._id), { name: member.name, email: member.email }]));
    rows = rows.map(({ actorId, ...row }) => ({ ...row, actor: actorId ? actors.get(String(actorId)) || null : null }));
    summary = Object.fromEntries(summary.map(({ _id, count }) => [_id, count]));
  } else if (reportType === "contacts") {
    const filter = { userId: workspaceId, createdAt: { $gte: start, $lte: end } };
    [rows, total, summary] = await Promise.all([
      Contact.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).select("name phone email source optedIn optedOut suppressed createdAt tags").lean(),
      Contact.countDocuments(filter),
      Contact.aggregate([{ $match: { ...filter, userId: workspaceObjectId } }, { $group: { _id: { source: "$source", optedIn: "$optedIn" }, count: { $sum: 1 } } }]),
    ]);
    summary = Object.fromEntries(summary.map(({ _id, count }) => [`${_id.source}_${_id.optedIn ? "opted_in" : "not_opted_in"}`, count]));
  } else if (reportType === "conversions") {
    const filter = { userId: workspaceId, eventType: "conversion", occurredAt: { $gte: start, $lte: end } };
    [rows, total, summary] = await Promise.all([
      CampaignEvent.find(filter).sort({ occurredAt: -1 }).skip(skip).limit(limit).select("campaignId phone eventName value currency occurredAt").lean(),
      CampaignEvent.countDocuments(filter),
      CampaignEvent.aggregate([{ $match: { ...filter, userId: workspaceObjectId } }, { $group: { _id: "$currency", conversions: { $sum: 1 }, value: { $sum: { $ifNull: ["$value", 0] } } } }]),
    ]);
    summary = Object.fromEntries(summary.map(({ _id, conversions, value }) => [_id || "Unspecified", { conversions, value }]));
  } else {
    const filter = { userId: workspaceId, createdAt: { $gte: start, $lte: end } };
    [rows, total, summary] = await Promise.all([
      LeadFormSubmission.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).select("formId contactId values appointmentAt timeZone createdAt").lean(),
      LeadFormSubmission.countDocuments(filter),
      LeadFormSubmission.aggregate([{ $match: { ...filter, userId: workspaceObjectId } }, { $group: { _id: "$formId", submissions: { $sum: 1 }, appointments: { $sum: { $cond: [{ $ne: ["$appointmentAt", null] }, 1, 0] } } } }]),
    ]);
    const formIds = [...new Set([...rows.map((row) => String(row.formId)), ...summary.map((item) => String(item._id))])];
    const contactIds = [...new Set(rows.map((row) => String(row.contactId)))];
    const [forms, contacts] = await Promise.all([LeadForm.find({ userId: workspaceId, _id: { $in: formIds } }).select("_id name kind").lean(), Contact.find({ userId: workspaceId, _id: { $in: contactIds } }).select("_id name phone email").lean()]);
    const formNames = new Map(forms.map((form) => [String(form._id), `${form.name} (${form.kind})`]));
    const people = new Map(contacts.map((contact) => [String(contact._id), contact]));
    rows = rows.map(({ formId, contactId, ...row }) => ({ ...row, formName: formNames.get(String(formId)) || "Deleted form", contact: people.get(String(contactId)) || null }));
    summary = Object.fromEntries(summary.map(({ _id, submissions, appointments }) => [formNames.get(String(_id)) || String(_id), { submissions, appointments }]));
  }

  return { reportType, range: { from: start.toISOString(), to: end.toISOString() }, summary, rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};
