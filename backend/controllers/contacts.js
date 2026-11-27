import mongoose from "mongoose";
import {
    createContactService,
    createContactsBulkService,
    importContactsFromCsvService,
    getContactsService
} from "../services/contacts.js";

import { parseBoolean } from "../utils/contacthelpers.js";
import Contact from "../models/contacts.js";
import Conversation from "../models/conversation.js";
import Campaign from "../models/Campaign.js";
import Workflow from "../models/workflow.js";
import { ContactAttribute, ContactSegment, ContactTag } from "../models/contactMetadata.js";
import { buildSegmentFilter, getScopedSegmentFilter } from "../utils/contactSegments.js";
import { once } from "node:events";
import { getContactTimeline } from "../services/contactTimeline.js";
import { recordContactCommerceEvent } from "../services/contactCommerce.js";
import ContactCommerceEvent from "../models/ContactCommerceEvent.js";
import { csvCell } from "../utils/csv.js";

const validateContactFields = async (userId, { tags, attributes }) => {
    if (tags !== undefined) {
        if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string")) throw Object.assign(new Error("Tags must be a list of names"), { statusCode: 400 });
        const cleanTags = [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];
        const known = await ContactTag.find({ userId, name: { $in: cleanTags } }).distinct("name");
        if (known.length !== cleanTags.length) throw Object.assign(new Error("Choose tags defined in this workspace"), { statusCode: 400 });
    }
    if (attributes !== undefined) {
        if (!attributes || typeof attributes !== "object" || Array.isArray(attributes)) throw Object.assign(new Error("Attributes must be an object"), { statusCode: 400 });
        const definitions = await ContactAttribute.find({ userId, key: { $in: Object.keys(attributes) } }).lean();
        if (definitions.length !== Object.keys(attributes).length) throw Object.assign(new Error("Attributes must use fields defined in this workspace"), { statusCode: 400 });
        for (const definition of definitions) {
            const value = attributes[definition.key];
            const valid = value === null || value === "" || (definition.type === "text" && typeof value === "string") || (definition.type === "number" && typeof value === "number" && Number.isFinite(value)) || (definition.type === "boolean" && typeof value === "boolean") || (definition.type === "date" && typeof value === "string" && !Number.isNaN(Date.parse(value)));
            if (!valid) throw Object.assign(new Error(`Value for ${definition.label} must be ${definition.type}`), { statusCode: 400 });
        }
    }
};

export const updateContact = async (req, res) => {
    try {
        await validateContactFields(req.user.id, req.body);
        const allowed = {};
        if (Array.isArray(req.body.tags)) allowed.tags = [...new Set(req.body.tags.map((tag) => String(tag).trim()).filter(Boolean))].slice(0, 50);
        if (req.body.attributes && typeof req.body.attributes === "object" && !Array.isArray(req.body.attributes)) allowed.attributes = req.body.attributes;
        if (req.body.name !== undefined) allowed.name = String(req.body.name).trim().slice(0, 100);
        if (req.body.email !== undefined) allowed.email = String(req.body.email).trim().toLowerCase().slice(0, 254);
        if (req.body.segment !== undefined) allowed.segment = String(req.body.segment).trim().slice(0, 50);
        const contact = await Contact.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { $set: allowed }, { new: true, runValidators: true }).lean();
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        res.json({ success: true, contact });
    } catch (error) { sendError(res, error); }
};

export const getContactById = async (req, res) => {
    try {
        const contact = await Contact.findOne({ _id: req.params.id, userId: req.user.id }).lean();
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        return res.json({ success: true, contact });
    } catch (error) { return sendError(res, error); }
};

export const getContactCampaignHistory = async (req, res) => {
    try {
        const contact = await Contact.findOne({ _id: req.params.id, userId: req.user.id }).select("phone").lean();
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        const campaigns = await Campaign.aggregate([
            { $match: { userId: new mongoose.Types.ObjectId(req.user.id), "recipients.phone": contact.phone } },
            { $project: {
                name: 1, status: 1, createdAt: 1,
                recipient: { $arrayElemAt: [{ $filter: { input: "$recipients", as: "recipient", cond: { $eq: ["$$recipient.phone", contact.phone] } } }, 0] },
            } },
            { $sort: { createdAt: -1 } },
            { $limit: 25 },
            { $project: { name: 1, status: 1, createdAt: 1, recipientStatus: "$recipient.status", sentAt: "$recipient.sentAt", deliveredAt: "$recipient.deliveredAt", readAt: "$recipient.readAt" } },
        ]);
        return res.json({ success: true, campaigns });
    } catch (error) { return sendError(res, error); }
};

export const getContactTimelineController = async (req, res) => {
    try {
        const data = await getContactTimeline(req.user.id, req.params.id);
        return res.json({ success: true, ...data });
    } catch (error) { return sendError(res, error); }
};

export const addContactNote = async (req, res) => {
    try {
        const body = typeof req.body.body === "string" ? req.body.body.trim() : "";
        if (!body || body.length > 2000) return res.status(400).json({ success: false, message: "Note must contain 1 to 2,000 characters" });
        const contact = await Contact.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.id },
            { $push: { notes: { body, createdBy: req.user.memberId, createdAt: new Date() } } },
            { new: true, projection: { notes: 1 } }
        ).lean();
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        return res.status(201).json({ success: true, notes: contact.notes });
    } catch (error) { return sendError(res, error); }
};

export const recordContactEvent = async (req, res) => {
    try {
        const result = await recordContactCommerceEvent(req.user.id, req.params.id, req.body || {});
        return res.status(result.duplicate ? 200 : 201).json({ success: true, ...result });
    } catch (error) { return sendError(res, error); }
};

export const deleteContact = async (req, res) => {
    try {
        const contact = await Contact.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        await ContactCommerceEvent.deleteMany({ userId: req.user.id, contactId: contact._id });
        await Conversation.updateMany({ userId: req.user.id, contactId: contact._id }, { $set: { contactId: null } });
        return res.status(200).json({ success: true, message: "Contact deleted" });
    } catch (error) { sendError(res, error); }
};

export const updateContactConsent = async (req, res) => {
    try {
        if (typeof req.body.optedIn !== "boolean") return res.status(400).json({ success: false, message: "optedIn must be true or false" });
        const now = new Date();
        const optedIn = req.body.optedIn;
        const update = { $set: { optedIn, optedInAt: optedIn ? now : null, optInSource: optedIn ? String(req.body.source || "manual").slice(0, 100) : "", optedOut: !optedIn, optedOutAt: optedIn ? null : now }, $push: { consentHistory: { status: optedIn ? "opted_in" : "opted_out", at: now, source: String(req.body.source || "manual").slice(0, 100), note: String(req.body.note || "").slice(0, 300) } } };
        const contact = await Contact.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, update, { new: true }).lean();
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        res.json({ success: true, contact });
    } catch (error) { sendError(res, error); }
};

export const updateSuppression = async (req, res) => {
    try {
        const listName = String(req.body.list || "Manual suppression").trim().slice(0, 80);
        if (typeof req.body.suppressed !== "boolean") return res.status(400).json({ success: false, message: "suppressed must be true or false" });
        const now = new Date();
        const listUpdate = req.body.suppressed ? { $addToSet: { suppressionLists: listName } } : { $pull: { suppressionLists: listName } };
        const contact = await Contact.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { ...listUpdate, $push: { consentHistory: { status: req.body.suppressed ? "suppressed" : "unsuppressed", at: now, source: String(req.body.source || "manual").slice(0, 100), note: String(req.body.note || "").slice(0, 300) } } }, { new: true }).lean();
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        const updated = await Contact.findOneAndUpdate({ _id: contact._id, userId: req.user.id }, { $set: { suppressed: contact.suppressionLists.length > 0 } }, { new: true }).lean();
        res.json({ success: true, contact: updated });
    } catch (error) { sendError(res, error); }
};

export const listAttributes = async (req, res) => res.json({ success: true, attributes: await ContactAttribute.find({ userId: req.user.id }).sort({ label: 1 }).lean() });
export const listTags = async (req, res) => res.json({ success: true, tags: await ContactTag.find({ userId: req.user.id }).sort({ name: 1 }).lean() });
export const createTag = async (req, res) => {
    try {
        const name = String(req.body.name || "").trim();
        if (!name) return res.status(400).json({ success: false, message: "Tag name is required" });
        const tag = await ContactTag.findOneAndUpdate({ userId: req.user.id, name }, { $setOnInsert: { userId: req.user.id, name } }, { new: true, upsert: true, runValidators: true }).lean();
        res.status(201).json({ success: true, tag });
    } catch (error) { sendError(res, error); }
};
export const createAttribute = async (req, res) => {
    try {
        const label = String(req.body.label || "").trim();
        const key = String(req.body.key || label).trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_|_$/g, "");
        if (!label || !key) return res.status(400).json({ success: false, message: "Attribute label is required" });
        const attribute = await ContactAttribute.create({ userId: req.user.id, label, key, type: req.body.type || "text" });
        res.status(201).json({ success: true, attribute });
    } catch (error) { sendError(res, error); }
};

export const listSegments = async (req, res) => {
    const segments = await ContactSegment.find({ userId: req.user.id }).sort({ name: 1 }).lean();
    const summaries = await Promise.all(segments.map(async (segment) => ({ ...segment, count: await Contact.countDocuments(getScopedSegmentFilter(req.user.id, segment)) })));
    res.json({ success: true, segments: summaries });
};
export const saveSegment = async (req, res) => {
    try {
        const name = String(req.body.name || "").trim();
        if (!name) return res.status(400).json({ success: false, message: "Segment name is required" });
        const type = req.body.type === "static" ? "static" : req.body.type === undefined || req.body.type === "dynamic" ? "dynamic" : null;
        const logic = req.body.logic === "or" ? "or" : req.body.logic === undefined || req.body.logic === "and" ? "and" : null;
        if (!type || !logic) return res.status(400).json({ success: false, message: "Choose a valid segment type and condition logic" });
        const conditions = type === "dynamic" ? req.body.conditions || [] : [];
        const contactIds = type === "static" && Array.isArray(req.body.contactIds) ? [...new Set(req.body.contactIds.map(String))] : [];
        if (type === "static") {
            if (!contactIds.length || contactIds.length > 10000 || contactIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
                return res.status(400).json({ success: false, message: "Choose between 1 and 10,000 valid contacts for a static segment" });
            }
            const matchingContacts = await Contact.countDocuments({ userId: req.user.id, _id: { $in: contactIds } });
            if (matchingContacts !== contactIds.length) return res.status(400).json({ success: false, message: "Static segments can only include contacts in this workspace" });
        } else {
            buildSegmentFilter(conditions, logic);
            const attributeKeys = [...new Set(conditions.map((condition) => condition?.field).filter((field) => typeof field === "string" && field.startsWith("attributes.")).map((field) => field.slice("attributes.".length)))];
            if (attributeKeys.length) {
                const definedAttributes = await ContactAttribute.countDocuments({ userId: req.user.id, key: { $in: attributeKeys } });
                if (definedAttributes !== attributeKeys.length) return res.status(400).json({ success: false, message: "Segment filters must use attributes defined in this workspace" });
            }
        }
        const filter = req.body.id ? { _id: req.body.id, userId: req.user.id } : { userId: req.user.id, name };
        const segment = await ContactSegment.findOneAndUpdate(filter, { $set: { name, type, logic, conditions, contactIds } }, { new: true, upsert: !req.body.id, runValidators: true }).lean();
        if (!segment) return res.status(404).json({ success: false, message: "Segment not found" });
        res.status(req.body.id ? 200 : 201).json({ success: true, segment, count: await Contact.countDocuments(getScopedSegmentFilter(req.user.id, segment)) });
    } catch (error) { sendError(res, error); }
};
export const deleteSegment = async (req, res) => {
    try {
        const [campaign, workflow] = await Promise.all([
            Campaign.exists({ userId: req.user.id, "audience.type": "segment", "audience.value": req.params.id, status: { $in: ["draft", "scheduled", "running", "paused"] } }),
            Workflow.exists({ userId: req.user.id, "trigger.segmentId": req.params.id }),
        ]);
        if (campaign || workflow) return res.status(409).json({ success: false, message: "This segment is used by a campaign or workflow. Update those items before deleting it." });
        const segment = await ContactSegment.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
        if (!segment) return res.status(404).json({ success: false, message: "Segment not found" });
        return res.json({ success: true, message: "Segment deleted" });
    } catch (error) { return sendError(res, error); }
};
export const getSegmentContacts = async (req, res) => {
    try {
        const segment = await ContactSegment.findOne({ _id: req.params.id, userId: req.user.id }).lean();
        if (!segment) return res.status(404).json({ success: false, message: "Segment not found" });
        const filter = getScopedSegmentFilter(req.user.id, segment);
        const [contacts, total] = await Promise.all([Contact.find(filter).sort({ createdAt: -1 }).limit(100).lean(), Contact.countDocuments(filter)]);
        res.json({ success: true, contacts, total });
    } catch (error) { sendError(res, error); }
};


const sendError = (res, error) => {

    const statusCode = error.code === 11000 ? 409 : error.statusCode || (error.name === "CastError" ? 400 : 500);

    if (statusCode === 500) {
        console.error(JSON.stringify({ level: "error", event: "contact_request_failed", errorName: error.name, code: error.code }));
    }

    res.status(statusCode).json({
        success: false,
        message: statusCode === 500
            ? "Something went wrong while processing contacts"
            : statusCode === 409 ? "A record with these details already exists" : error.message
    });
};


// ========================================
// ADD ONE CONTACT
// POST /api/contacts
// ========================================

export const addContact = async (req, res) => {

    try {

        await validateContactFields(req.user.id, req.body);

        const contact = await createContactService(
            req.user.id,
            req.body
        );

        res.status(201).json({
            success: true,
            message: "Contact added successfully",
            contact
        });

    } catch (error) {
        sendError(res, error);
    }
};


// ========================================
// ADD MANY CONTACTS (JSON)
// POST /api/contacts/bulk
// ========================================

export const addContactsBulk = async (req, res) => {

    try {

        const summary = await createContactsBulkService(
            req.user.id,
            req.body
        );

        res.status(201).json({
            success: true,
            message: `${summary.created} contact(s) added`,
            summary
        });

    } catch (error) {
        sendError(res, error);
    }
};


// ========================================
// IMPORT CSV
// POST /api/contacts/import   (multipart/form-data, field name: "file")
// ========================================

export const importContactsCsv = async (req, res) => {

    try {

        const summary = await importContactsFromCsvService(
            req.user.id,
            req.file,
            {
                // Multipart fields arrive as strings
                defaultOptedIn: parseBoolean(req.body?.defaultOptedIn) === true,
                defaultCountryCode: req.body?.defaultCountryCode
            }
        );

        res.status(201).json({
            success: true,
            message: `${summary.created} contact(s) imported`,
            summary
        });

    } catch (error) {
        sendError(res, error);
    }
};


// ========================================
// DOWNLOAD SAMPLE CSV
// GET /api/contacts/template
// ========================================

export const downloadCsvTemplate = (req, res) => {

    const csv = [
        "name,phone,email,segment,opted_in",
        "Asha Verma,+919876543210,asha@example.com,Customers,yes",
        "John Smith,+14155550123,john@example.com,Leads,no",
        ""
    ].join("\r\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"contacts-template.csv\"");

    res.status(200).send(csv);
};

export const exportContactsCsv = async (req, res) => {
    try {
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", "attachment; filename=\"contacts-export.csv\"");
        res.status(200);
        const attributes = new Set();
        const scan = Contact.find({ userId: req.user.id }).select("attributes").lean().cursor();
        for await (const contact of scan) {
            Object.keys(contact.attributes || {}).forEach((key) => attributes.add(key));
        }
        const attributeKeys = [...attributes].sort();
        const write = async (row) => { if (!res.write(`${row.map(csvCell).join(",")}\r\n`)) await once(res, "drain"); };
        await write(["name", "phone", "email", "segment", "opted_in", "opted_out", "suppressed", "tags", ...attributeKeys.map((key) => `attribute_${key}`)]);
        const cursor = Contact.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean().cursor();
        for await (const contact of cursor) await write([
            contact.name, contact.phone, contact.email, contact.segment,
            contact.optedIn ? "true" : "false", contact.optedOut ? "true" : "false", contact.suppressed ? "true" : "false", (contact.tags || []).join("|"),
            ...attributeKeys.map((key) => contact.attributes?.[key] ?? "")
        ]);
        return res.end();
    } catch (error) {
        if (res.headersSent) return res.destroy(error);
        return sendError(res, error);
    }
};


// ========================================
// LIST CONTACTS
// GET /api/contacts?search=&segment=&optedIn=&page=&limit=
// ========================================

export const getContacts = async (req, res) => {

    try {

        const result = await getContactsService(
            req.user.id,
            req.query
        );

        res.status(200).json({
            success: true,
            ...result
        });

    } catch (error) {
        sendError(res, error);
    }
};
