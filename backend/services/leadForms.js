import crypto from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import Contact from "../models/contacts.js";
import LeadForm from "../models/LeadForm.js";
import LeadFormSubmission from "../models/LeadFormSubmission.js";
import { ContactAttribute } from "../models/contactMetadata.js";

const invalid = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const reservedMappings = new Set(["name", "email", "phone", "consent", "appointmentAt"]);

const validateFields = async (userId, fields, kind) => {
  if (!Array.isArray(fields) || fields.length < 1 || fields.length > 30) throw invalid("A form must contain between 1 and 30 fields");
  const keys = new Set();
  const attributes = new Set((await ContactAttribute.find({ userId }).select("key").lean()).map((item) => item.key));
  const clean = fields.map((field) => {
    const key = String(field.key || "").trim().toLowerCase();
    const label = String(field.label || "").trim();
    const type = String(field.type || "text");
    const mapsTo = String(field.mapsTo || "");
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(key) || keys.has(key)) throw invalid("Form field keys must be unique lowercase letters, numbers and underscores");
    keys.add(key);
    if (!label || label.length > 80 || !["text", "email", "phone", "select", "date", "consent"].includes(type)) throw invalid("A form field has an invalid label or type");
    if (mapsTo && !reservedMappings.has(mapsTo) && !mapsTo.startsWith("attribute:")) throw invalid(`Unsupported mapping for field '${key}'`);
    if (mapsTo.startsWith("attribute:") && !attributes.has(mapsTo.slice("attribute:".length))) throw invalid(`Field '${key}' maps to an unknown contact attribute`);
    if (type === "consent" && mapsTo !== "consent") throw invalid("Consent checkboxes must map to consent");
    if (type === "select") {
      const options = [...new Set((Array.isArray(field.options) ? field.options : []).map((item) => String(item).trim()).filter(Boolean))];
      if (!options.length || options.length > 30 || options.some((item) => item.length > 80)) throw invalid(`Select field '${key}' must have 1 to 30 options`);
      return { key, label, type, mapsTo, required: field.required === true, options };
    }
    return { key, label, type, mapsTo, required: field.required === true, options: [] };
  });
  if (!clean.some((field) => field.mapsTo === "phone" || field.type === "phone") && !clean.some((field) => field.mapsTo === "email" || field.type === "email")) {
    throw invalid("Add a phone or email field so each submission can be linked to a contact");
  }
  if (kind === "appointment" && !clean.some((field) => field.type === "date" && field.mapsTo === "appointmentAt")) throw invalid("Appointment forms need a date field mapped to appointmentAt");
  return clean;
};

export const listLeadForms = (userId) => LeadForm.find({ userId }).sort({ createdAt: -1 });
export const createLeadForm = async (userId, createdBy, input = {}) => {
  const name = String(input.name || "").trim();
  const kind = String(input.kind || "lead");
  if (!name || name.length > 100 || !["lead", "feedback", "appointment"].includes(kind)) throw invalid("Provide a form name and supported form type");
  const fields = await validateFields(userId, input.fields, kind);
  return LeadForm.create({ userId, createdBy, name, kind, fields, slug: crypto.randomBytes(18).toString("base64url") });
};

export const updateLeadForm = async (userId, formId, input = {}) => {
  const form = await LeadForm.findOne({ _id: formId, userId });
  if (!form) return null;
  if (input.name !== undefined) {
    const name = String(input.name).trim();
    if (!name || name.length > 100) throw invalid("Form name must be between 1 and 100 characters");
    form.name = name;
  }
  if (input.active !== undefined) {
    if (typeof input.active !== "boolean") throw invalid("active must be a boolean");
    form.active = input.active;
  }
  if (input.fields !== undefined) form.fields = await validateFields(userId, input.fields, form.kind);
  return form.save();
};
export const deleteLeadForm = async (userId, formId) => Boolean(await LeadForm.findOneAndDelete({ _id: formId, userId }));
export const getPublicLeadForm = async (slug) => LeadForm.findOne({ slug, active: true }).select("name kind fields slug").lean();

const parseValue = (field, value) => {
  if (value === undefined || value === null || value === "") {
    if (field.required) throw invalid(`${field.label} is required`);
    return null;
  }
  if (field.type === "consent") {
    if (typeof value !== "boolean") throw invalid(`${field.label} must be checked or unchecked`);
    return value;
  }
  const text = String(value).trim();
  if (text.length > 2000) throw invalid(`${field.label} is too long`);
  if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) throw invalid(`${field.label} must be a valid email address`);
  if (field.type === "phone") {
    const phone = text.replace(/\D/g, "");
    if (phone.length < 8 || phone.length > 15) throw invalid(`${field.label} must include a valid international phone number`);
    return phone;
  }
  if (field.type === "select" && !field.options.includes(text)) throw invalid(`Choose a valid option for ${field.label}`);
  if (field.type === "date" && Number.isNaN(new Date(text).getTime())) throw invalid(`${field.label} must be a valid date`);
  return text;
};

const castAttribute = (definition, value, label) => {
  if (definition.type === "number") {
    const number = Number(value);
    if (!Number.isFinite(number)) throw invalid(`${label} must be a number`);
    return number;
  }
  if (definition.type === "boolean") {
    if (value !== "true" && value !== "false" && typeof value !== "boolean") throw invalid(`${label} must be true or false`);
    return value === true || value === "true";
  }
  if (definition.type === "date") {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw invalid(`${label} must be a valid date`);
    return date.toISOString();
  }
  return String(value);
};

export const submitLeadForm = async (slug, input = {}) => {
  const form = await LeadForm.findOne({ slug, active: true }).lean();
  if (!form) throw invalid("Form not found or inactive", 404);
  const values = input.values;
  if (!values || typeof values !== "object" || Array.isArray(values) || Buffer.byteLength(JSON.stringify(values)) > 10_000) throw invalid("Provide form values as an object under 10 KB");
  const allowedKeys = new Set(form.fields.map((field) => field.key));
  if (Object.keys(values).some((key) => !allowedKeys.has(key))) throw invalid("Submission contains fields that are not part of this form");
  const cleaned = Object.fromEntries(form.fields.map((field) => [field.key, parseValue(field, values[field.key])]));
  const externalId = String(input.externalId || "").trim();
  if (!externalId || externalId.length > 120) throw invalid("Provide an externalId up to 120 characters for idempotency");
  const appointmentField = form.fields.find((field) => field.mapsTo === "appointmentAt");
  let appointmentAt = appointmentField && cleaned[appointmentField.key] ? new Date(cleaned[appointmentField.key]) : null;
  let timeZone = null;
  if (form.kind === "appointment") {
    timeZone = String(input.timeZone || "").trim();
    try { new Intl.DateTimeFormat("en", { timeZone }); } catch { throw invalid("Appointment submissions need a valid IANA timeZone"); }
    if (!appointmentAt || Number.isNaN(appointmentAt.getTime()) || appointmentAt <= new Date()) throw invalid("Choose a future appointment date and time");
  }

  const existing = await LeadFormSubmission.findOne({ userId: form.userId, externalId }).lean();
  if (existing) {
    if (String(existing.formId) !== String(form._id) || !isDeepStrictEqual(existing.values, cleaned) || (existing.appointmentAt?.getTime() || null) !== (appointmentAt?.getTime() || null) || existing.timeZone !== timeZone) throw invalid("externalId is already used for another submission", 409);
    return { submission: existing, duplicate: true };
  }

  let name = "", email = "", phone = "";
  const attributeValues = {};
  let consent = false;
  for (const field of form.fields) {
    const value = cleaned[field.key];
    if (value === null) continue;
    const mapping = field.mapsTo || (["email", "phone"].includes(field.type) ? field.type : "");
    if (mapping === "name") name = String(value);
    else if (mapping === "email") email = String(value).toLowerCase();
    else if (mapping === "phone") phone = String(value).replace(/\D/g, "");
    else if (mapping === "consent" && value === true) consent = true;
    else if (mapping.startsWith("attribute:")) attributeValues[mapping.slice("attribute:".length)] = { value, label: field.label };
  }
  if (!phone && !email) throw invalid("A valid phone or email is required to match a contact");
  let contact = phone ? await Contact.findOne({ userId: form.userId, phone }) : null;
  if (!contact && email) contact = await Contact.findOne({ userId: form.userId, email });
  if (!contact && !phone) throw invalid("A matching contact with a phone number is required before a form can be saved", 409);
  if (!contact) {
    try { contact = await Contact.create({ userId: form.userId, phone, email, name, source: "form", optedIn: false, optedOut: false }); }
    catch (error) { if (error.code !== 11000) throw error; contact = await Contact.findOne({ userId: form.userId, phone }); }
  }
  let submission, duplicate = false;
  try { submission = await LeadFormSubmission.create({ userId: form.userId, formId: form._id, contactId: contact._id, externalId, values: cleaned, appointmentAt, timeZone }); }
  catch (error) {
    if (error.code !== 11000) throw error;
    submission = await LeadFormSubmission.findOne({ userId: form.userId, externalId }).lean();
    if (!submission || String(submission.formId) !== String(form._id) || String(submission.contactId) !== String(contact._id) || !isDeepStrictEqual(submission.values, cleaned) || (submission.appointmentAt?.getTime() || null) !== (appointmentAt?.getTime() || null) || submission.timeZone !== timeZone) throw invalid("externalId is already used for another submission", 409);
    duplicate = true;
  }
  const set = {};
  if (name && !contact.name) set.name = name;
  if (email && !contact.email) set.email = email;
  for (const [key, item] of Object.entries(attributeValues)) {
    const definition = await ContactAttribute.findOne({ userId: form.userId, key }).lean();
    if (!definition) continue;
    set[`attributes.${key}`] = castAttribute(definition, item.value, item.label);
  }
  const update = { $set: set };
  if (consent) {
    const consentNote = `Form submission ${externalId}`;
    if (!(contact.consentHistory || []).some((entry) => entry.note === consentNote && entry.status === "opted_in")) {
      update.$set.optedIn = true; update.$set.optedInAt = new Date(); update.$set.optedOut = false; update.$set.optedOutAt = null; update.$set.optInSource = `form:${form.slug}`;
      update.$push = { consentHistory: { status: "opted_in", at: new Date(), source: `form:${form.slug}`, note: consentNote } };
    }
  }
  await Contact.updateOne({ _id: contact._id, userId: form.userId }, update);
  return { submission, duplicate, contactId: String(contact._id) };
};

export const listLeadFormSubmissions = async (userId, formId, { page = 1, limit = 50 } = {}) => {
  const pageNumber = Number(page), pageSize = Number(limit);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw invalid("page must be positive and limit must be between 1 and 100");
  const filter = { userId };
  if (formId) filter.formId = formId;
  const [rows, total] = await Promise.all([LeadFormSubmission.find(filter).sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).populate("contactId", "name phone email").lean(), LeadFormSubmission.countDocuments(filter)]);
  return { rows, pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) } };
};
