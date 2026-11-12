import {
    createContactService,
    createContactsBulkService,
    importContactsFromCsvService,
    getContactsService
} from "../services/contacts.js";

import { parseBoolean } from "../utils/contacthelpers.js";
import Contact from "../models/contacts.js";
import { ContactAttribute, ContactSegment, ContactTag } from "../models/contactMetadata.js";

export const updateContact = async (req, res) => {
    try {
        const allowed = {};
        if (Array.isArray(req.body.tags)) allowed.tags = [...new Set(req.body.tags.map((tag) => String(tag).trim()).filter(Boolean))].slice(0, 50);
        if (req.body.attributes && typeof req.body.attributes === "object" && !Array.isArray(req.body.attributes)) allowed.attributes = req.body.attributes;
        if (req.body.name !== undefined) allowed.name = String(req.body.name).trim().slice(0, 100);
        if (req.body.email !== undefined) allowed.email = String(req.body.email).trim().toLowerCase().slice(0, 254);
        const contact = await Contact.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { $set: allowed }, { new: true, runValidators: true }).lean();
        if (!contact) return res.status(404).json({ success: false, message: "Contact not found" });
        res.json({ success: true, contact });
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

const segmentFilter = (conditions = []) => {
    if (!Array.isArray(conditions) || conditions.length > 20) throw Object.assign(new Error("Use up to 20 segment conditions"), { statusCode: 400 });
    const clauses = conditions.map(({ field, operator, value }) => {
        if (!/^(name|email|phone|segment|tags|optedIn|optedOut|suppressed|attributes\.[a-z0-9_]+)$/.test(field || "")) throw Object.assign(new Error("Unsupported segment field"), { statusCode: 400 });
        if (operator !== "exists" && (value !== null && typeof value === "object" || String(value ?? "").length > 500)) throw Object.assign(new Error("Segment values must be short scalar values"), { statusCode: 400 });
        const path = field.startsWith("attributes.") ? field : field;
        if (operator === "exists") return { [path]: { $exists: Boolean(value) } };
        const ops = { equals: "$eq", not_equals: "$ne", contains: field === "tags" ? "$in" : "$regex", gt: "$gt", gte: "$gte", lt: "$lt", lte: "$lte" };
        const mongoOp = ops[operator];
        if (!mongoOp) throw Object.assign(new Error("Unsupported segment operator"), { statusCode: 400 });
        if (operator === "contains") return { [path]: field === "tags" ? { $in: [String(value)] } : { $regex: String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } };
        return { [path]: { [mongoOp]: value } };
    });
    return clauses.length ? { $and: clauses } : {};
};
export const listSegments = async (req, res) => {
    const segments = await ContactSegment.find({ userId: req.user.id }).sort({ name: 1 }).lean();
    const summaries = await Promise.all(segments.map(async (segment) => ({ ...segment, count: await Contact.countDocuments({ userId: req.user.id, ...segmentFilter(segment.conditions) }) })));
    res.json({ success: true, segments: summaries });
};
export const saveSegment = async (req, res) => {
    try {
        const name = String(req.body.name || "").trim();
        if (!name) return res.status(400).json({ success: false, message: "Segment name is required" });
        segmentFilter(req.body.conditions);
        const segment = await ContactSegment.findOneAndUpdate({ userId: req.user.id, name }, { $set: { conditions: req.body.conditions || [] } }, { new: true, upsert: true, runValidators: true }).lean();
        res.status(201).json({ success: true, segment, count: await Contact.countDocuments({ userId: req.user.id, ...segmentFilter(segment.conditions) }) });
    } catch (error) { sendError(res, error); }
};
export const getSegmentContacts = async (req, res) => {
    try {
        const segment = await ContactSegment.findOne({ _id: req.params.id, userId: req.user.id }).lean();
        if (!segment) return res.status(404).json({ success: false, message: "Segment not found" });
        const filter = { userId: req.user.id, ...segmentFilter(segment.conditions) };
        const [contacts, total] = await Promise.all([Contact.find(filter).sort({ createdAt: -1 }).limit(100).lean(), Contact.countDocuments(filter)]);
        res.json({ success: true, contacts, total });
    } catch (error) { sendError(res, error); }
};


const sendError = (res, error) => {

    const statusCode = error.statusCode || 500;

    if (statusCode === 500) {
        console.error("Contact request failed:", error);
    }

    res.status(statusCode).json({
        success: false,
        message: statusCode === 500
            ? "Something went wrong while processing contacts"
            : error.message
    });
};


// ========================================
// ADD ONE CONTACT
// POST /api/contacts
// ========================================

export const addContact = async (req, res) => {

    try {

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
