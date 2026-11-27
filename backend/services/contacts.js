import { parse } from "csv-parse/sync";

import Contact from "../models/contacts.js";
import { ContactAttribute, ContactTag } from "../models/contactMetadata.js";
import { ContactSegment } from "../models/contactMetadata.js";
import { getSegmentContactFilter } from "../utils/contactSegments.js";

import {
    MAX_CSV_ROWS,
    MAX_JSON_BULK,
    normalizeHeader,
    detectDelimiter,
    hasPhoneColumn,
    recordToContactFields,
    processContactRows
} from "../utils/contacthelpers.js";


const BATCH_SIZE = 1000;
const MAX_ERRORS_RETURNED = 100;


const httpError = (message, statusCode = 400) =>
    Object.assign(new Error(message), { statusCode });


const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const mapAndValidateMetadata = async (userId, contacts, invalidRows = []) => {
    const [tagDefinitions, attributeDefinitions] = await Promise.all([
        ContactTag.find({ userId }).lean(),
        ContactAttribute.find({ userId }).lean()
    ]);
    const tagsByName = new Map(tagDefinitions.map((tag) => [tag.name.toLowerCase(), tag.name]));
    const attributesByNormalizedKey = new Map(attributeDefinitions.map((attribute) => [normalizeHeader(attribute.key), attribute]));
    const accepted = [];
    for (const contact of contacts) {
        const rowNumber = contact.row;
        const fail = (reason) => invalidRows.push({ row: rowNumber || 1, phone: contact.phone, reason });
        const tags = contact.tags || [];
        const canonicalTags = tags.map((tag) => tagsByName.get(tag.toLowerCase()));
        if (canonicalTags.some((tag) => !tag)) { fail("CSV contains a tag that is not defined in this workspace"); continue; }
        const attributes = {};
        let invalidAttribute = false;
        for (const [key, rawValue] of Object.entries(contact.attributes || {})) {
            const definition = attributesByNormalizedKey.get(normalizeHeader(key));
            if (!definition) { fail(`CSV attribute '${key}' is not defined in this workspace`); invalidAttribute = true; break; }
            let value = rawValue;
            if (definition.type === "number") value = Number(rawValue);
            if (definition.type === "boolean") value = parseBoolean(rawValue);
            const valid = definition.type === "text" ? typeof value === "string" : definition.type === "number" ? Number.isFinite(value) : definition.type === "boolean" ? typeof value === "boolean" : definition.type === "date" ? typeof value === "string" && !Number.isNaN(Date.parse(value)) : false;
            if (!valid) { fail(`CSV value for '${definition.label}' must be ${definition.type}`); invalidAttribute = true; break; }
            attributes[definition.key] = value;
        }
        if (invalidAttribute) continue;
        accepted.push({ ...contact, tags: [...new Set(canonicalTags)], attributes });
    }
    return accepted;
};


// ========================================
// INSERT VALIDATED CONTACTS (skips existing phone numbers)
// Returns how many were actually created.
// ========================================

const insertNewContacts = async (userId, validContacts, source) => {

    const now = new Date();

    let created = 0;

    for (let i = 0; i < validContacts.length; i += BATCH_SIZE) {

        const batch = validContacts.slice(i, i + BATCH_SIZE);

        // $setOnInsert only: a phone number that already exists is left untouched,
        // so an import can never overwrite a contact's details or change its consent.
        // timestamps:false keeps existing documents' updatedAt unchanged.
        const operations = batch.map((contact) => ({
            updateOne: {
                filter: { userId, phone: contact.phone },
                update: {
                    $setOnInsert: {
                        name: contact.name,
                        email: contact.email,
                        segment: contact.segment,
                        optedIn: contact.optedIn,
                        optedInAt: contact.optedIn ? now : null,
                        optInSource: contact.optedIn ? "import" : "",
                        optedOut: contact.optedOut === true,
                        optedOutAt: contact.optedOut ? now : null,
                        suppressed: contact.suppressed === true,
                        suppressionLists: contact.suppressed ? ["CSV import"] : [],
                        tags: Array.isArray(contact.tags) ? contact.tags : [],
                        attributes: contact.attributes || {},
                        consentHistory: [
                            ...(contact.optedIn ? [{ status: "opted_in", at: now, source: "import" }] : []),
                            ...(contact.optedOut ? [{ status: "opted_out", at: now, source: "import" }] : []),
                            ...(contact.suppressed ? [{ status: "suppressed", at: now, source: "import" }] : [])
                        ],
                        source,
                        createdAt: now,
                        updatedAt: now
                    }
                },
                upsert: true,
                timestamps: false
            }
        }));

        const result = await Contact.bulkWrite(operations, { ordered: false });

        created += result.upsertedCount;
    }

    return created;
};


// ========================================
// BUILD THE SUMMARY RETURNED TO THE CLIENT
// ========================================

const buildSummary = ({ totalRows, created, valid, invalid, duplicatesInFile }) => {

    const errors = invalid.slice(0, MAX_ERRORS_RETURNED);

    return {
        totalRows,
        created,
        alreadyExisting: valid.length - created,
        duplicatesInFile: duplicatesInFile.length,
        invalid: invalid.length,
        errors,
        errorsTruncated: invalid.length > errors.length
    };
};


// ========================================
// ADD ONE CONTACT (manual)
// ========================================

export const createContactService = async (userId, data = {}) => {

    const { valid, invalid } = processContactRows(
        [{ row: 1, data }],
        { defaultCountryCode: data.defaultCountryCode }
    );

    if (invalid.length) {
        throw httpError(invalid[0].reason);
    }

    const contact = valid[0];

    try {

        return await Contact.create({
            userId,
            name: contact.name,
            phone: contact.phone,
            email: contact.email,
            segment: contact.segment,
            optedIn: contact.optedIn,
            optedInAt: contact.optedIn ? new Date() : null,
            optInSource: contact.optedIn ? String(data.optInSource || "manual") : "",
            optedOut: false,
            optedOutAt: null,
            tags: Array.isArray(data.tags) ? [...new Set(data.tags.map((tag) => String(tag).trim()).filter(Boolean))].slice(0, 50) : [],
            attributes: data.attributes && typeof data.attributes === "object" && !Array.isArray(data.attributes) ? data.attributes : {},
            consentHistory: contact.optedIn ? [{ status: "opted_in", at: new Date(), source: String(data.optInSource || "manual") }] : [],
            source: "manual"
        });

    } catch (error) {

        if (error.code === 11000) {
            throw httpError("A contact with this phone number already exists", 409);
        }

        throw error;
    }
};


// ========================================
// ADD MANY CONTACTS (JSON body, e.g. several typed in manually)
// ========================================

export const createContactsBulkService = async (userId, body = {}) => {

    const contacts = body.contacts;

    if (!Array.isArray(contacts) || contacts.length === 0) {
        throw httpError("contacts must be a non-empty array");
    }

    if (contacts.length > MAX_JSON_BULK) {
        throw httpError(
            `You can add at most ${MAX_JSON_BULK} contacts at once. Use the CSV import for larger lists`
        );
    }

    const rows = contacts.map((data, index) => ({
        row: index + 1,
        data: data && typeof data === "object" ? data : {}
    }));

    const { valid, invalid, duplicatesInFile } = processContactRows(rows, {
        defaultCountryCode: body.defaultCountryCode,
        defaultOptedIn: body.defaultOptedIn === true
    });

    const metadataValid = await mapAndValidateMetadata(userId, valid, invalid);
    const created = await insertNewContacts(userId, metadataValid, "bulk_api");

    return buildSummary({
        totalRows: contacts.length,
        created,
        valid: metadataValid,
        invalid,
        duplicatesInFile
    });
};


// ========================================
// IMPORT CONTACTS FROM A CSV FILE
// ========================================

export const importContactsFromCsvService = async (userId, file, options = {}) => {

    if (!file || !file.buffer || file.buffer.length === 0) {
        throw httpError("Please upload a CSV file");
    }

    const text = file.buffer.toString("utf8");

    let records;

    try {

        records = parse(text, {
            columns: (headers) => headers.map(normalizeHeader),
            delimiter: detectDelimiter(text),
            bom: true,
            trim: true,
            skip_empty_lines: true,
            skip_records_with_empty_values: true,
            relax_column_count: true
        });

    } catch (error) {
        throw httpError(`Could not read the CSV file: ${error.message}`);
    }

    if (records.length === 0) {
        throw httpError("The CSV file has no data rows");
    }

    if (!hasPhoneColumn(records[0])) {
        throw httpError(
            "The CSV file needs a phone column. Name it \"phone\", \"phone number\" or \"mobile\""
        );
    }

    if (records.length > MAX_CSV_ROWS) {
        throw httpError(`The CSV file has too many rows. The limit is ${MAX_CSV_ROWS}`);
    }

    // Row 1 is the header, so the first data row is row 2 (matches a spreadsheet)
    const rows = records.map((record, index) => ({
        row: index + 2,
        data: recordToContactFields(record)
    }));

    const { valid, invalid, duplicatesInFile } = processContactRows(rows, {
        defaultCountryCode: options.defaultCountryCode,
        defaultOptedIn: options.defaultOptedIn === true
    });

    const metadataValid = await mapAndValidateMetadata(userId, valid, invalid);
    const created = await insertNewContacts(userId, metadataValid, "csv_import");

    return buildSummary({
        totalRows: records.length,
        created,
        valid: metadataValid,
        invalid,
        duplicatesInFile
    });
};


// ========================================
// LIST CONTACTS
// ========================================

export const getContactsService = async (userId, query = {}) => {

    const page = Math.max(parseInt(query.page, 10) || 1, 1);

    const limit = Math.min(Math.max(parseInt(query.limit, 10) || 25, 1), 100);

    const filter = { userId };
    const allConditions = [];

    if (typeof query.search === "string" && query.search.trim()) {

        const term = query.search.trim();

        const matchers = [
            { name: new RegExp(escapeRegex(term), "i") },
            { email: new RegExp(escapeRegex(term), "i") }
        ];

        const digits = term.replace(/\D/g, "");

        if (digits) {
            matchers.push({ phone: new RegExp(digits) });
        }

        allConditions.push({ $or: matchers });
    }

    if (typeof query.segment === "string" && query.segment.trim()) {
        filter.segment = query.segment.trim();
    }

    if (query.segmentId) {
        const savedSegment = await ContactSegment.findOne({ _id: query.segmentId, userId }).lean();
        if (!savedSegment) throw httpError("Saved segment not found", 404);
        allConditions.push(getSegmentContactFilter(savedSegment));
    }

    if (typeof query.tag === "string" && query.tag.trim()) filter.tags = query.tag.trim();
    if (["manual", "csv_import", "bulk_api"].includes(query.source)) filter.source = query.source;

    if (typeof query.attributeKey === "string" && query.attributeKey.trim() && typeof query.attributeValue === "string") {
        const definition = await ContactAttribute.findOne({ userId, key: query.attributeKey.trim() }).lean();
        if (!definition) throw httpError("Contact attribute is not defined in this workspace");
        const rawValue = query.attributeValue.trim();
        let value = rawValue;
        if (definition.type === "number") {
            value = Number(rawValue);
            if (!Number.isFinite(value)) throw httpError("Attribute filter must be a valid number");
        } else if (definition.type === "boolean") {
            if (!["true", "false"].includes(rawValue)) throw httpError("Attribute filter must be true or false");
            value = rawValue === "true";
        } else if (definition.type === "date") {
            value = new Date(rawValue);
            if (Number.isNaN(value.getTime())) throw httpError("Attribute filter must be a valid date");
        }
        filter[`attributes.${definition.key}`] = value;
    }

    if (query.optedIn === "true" || query.optedIn === "false") {
        filter.optedIn = query.optedIn === "true";
    }

    if (allConditions.length) filter.$and = allConditions;

    const [contacts, total] = await Promise.all([
        Contact.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Contact.countDocuments(filter)
    ]);

    return {
        contacts,
        pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit)
        }
    };
};
