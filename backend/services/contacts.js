import { parse } from "csv-parse/sync";

import Contact from "../models/contacts.js";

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
                        optedOut: false,
                        optedOutAt: null,
                        tags: Array.isArray(contact.tags) ? contact.tags : [],
                        attributes: contact.attributes || {},
                        consentHistory: contact.optedIn ? [{ status: "opted_in", at: now, source: "import" }] : [],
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

    const created = await insertNewContacts(userId, valid, "bulk_api");

    return buildSummary({
        totalRows: contacts.length,
        created,
        valid,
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

    const created = await insertNewContacts(userId, valid, "csv_import");

    return buildSummary({
        totalRows: records.length,
        created,
        valid,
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

        filter.$or = matchers;
    }

    if (typeof query.segment === "string" && query.segment.trim()) {
        filter.segment = query.segment.trim();
    }

    if (query.optedIn === "true" || query.optedIn === "false") {
        filter.optedIn = query.optedIn === "true";
    }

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
