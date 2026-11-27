// Pure helper functions for validating and normalising contact data.
// No database or framework code in here, so it is easy to test.

export const MAX_CSV_ROWS = 10000;
export const MAX_JSON_BULK = 500; // express.json() default body limit is 100kb

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SCIENTIFIC_NOTATION = /^[+-]?\d+(\.\d+)?e[+-]?\d+$/i;

const TRUE_VALUES = ["true", "yes", "y", "1", "opted in", "opted-in", "optedin", "opt-in", "optin", "subscribed"];
const FALSE_VALUES = ["false", "no", "n", "0", "opted out", "opted-out", "optedout", "opt-out", "optout", "unsubscribed"];


// ----------------------------------------
// Default country code
// ----------------------------------------

export const resolveCountryCode = (value) => {

    const fromInput = String(value ?? "").replace(/\D/g, "");

    if (fromInput.length >= 1 && fromInput.length <= 3) {
        return fromInput;
    }

    const fromEnv = String(process.env.DEFAULT_COUNTRY_CODE ?? "").replace(/\D/g, "");

    return fromEnv || "91";
};


// ----------------------------------------
// Phone -> digits with country code
// ----------------------------------------

export const normalizePhone = (raw, defaultCountryCode = "91") => {

    const value = String(raw ?? "").trim();

    if (!value) {
        return { error: "Phone number is required" };
    }

    // Excel turns long numbers into things like 9.19876E+11 and the digits are lost
    if (SCIENTIFIC_NOTATION.test(value)) {
        return {
            error: "Phone number was converted to scientific notation by Excel. Format the column as Text and export again"
        };
    }

    const hasPlus = value.startsWith("+");

    let digits = value.replace(/\D/g, "");

    if (!digits) {
        return { error: "Phone number has no digits" };
    }

    if (!hasPlus) {

        if (digits.startsWith("00")) {
            // International dialling prefix: 0091 98765 43210
            digits = digits.slice(2);

        } else if (digits.startsWith("0")) {
            // National trunk prefix: 098765 43210
            digits = defaultCountryCode + digits.replace(/^0+/, "");

        } else if (digits.length <= 10) {
            // Local number with no country code
            digits = defaultCountryCode + digits;
        }
    }

    // E.164 allows at most 15 digits
    if (digits.length < 8 || digits.length > 15) {
        return { error: "Phone number must be 8 to 15 digits including the country code" };
    }

    return { phone: digits };
};


// ----------------------------------------
// Email
// ----------------------------------------

export const normalizeEmail = (raw) => {

    const value = String(raw ?? "").trim().toLowerCase();

    if (!value) {
        return { email: "" };
    }

    if (value.length > 254 || !EMAIL_REGEX.test(value)) {
        return { error: "Invalid email address" };
    }

    return { email: value };
};


// ----------------------------------------
// Opt-in value: true / false / null (blank) / undefined (unrecognised)
// ----------------------------------------

export const parseBoolean = (raw) => {

    if (typeof raw === "boolean") {
        return raw;
    }

    const value = String(raw ?? "").trim().toLowerCase();

    if (!value) {
        return null;
    }

    if (TRUE_VALUES.includes(value)) {
        return true;
    }

    if (FALSE_VALUES.includes(value)) {
        return false;
    }

    return undefined;
};


// ----------------------------------------
// CSV header handling
// ----------------------------------------

// "Phone Number", "phone_number", "PHONE-NUMBER" all become "phonenumber"
export const normalizeHeader = (header) =>
    String(header ?? "")
        .replace(/^\uFEFF/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

export const FIELD_ALIASES = {
    name: ["name", "fullname", "contactname", "customername"],
    phone: ["phone", "phonenumber", "mobile", "mobilenumber", "whatsapp", "whatsappnumber", "contactnumber", "number", "cell"],
    email: ["email", "emailaddress", "mail"],
    segment: ["segment", "group", "category", "list"],
    tags: ["tag", "tags"],
    optedIn: ["optedin", "optin", "consent", "whatsappconsent", "subscribed"],
    optedOut: ["optedout", "optout", "unsubscribed"],
    suppressed: ["suppressed"]
};

const pickField = (record, field) => {

    for (const alias of FIELD_ALIASES[field]) {
        if (record[alias] !== undefined) {
            return record[alias];
        }
    }

    return undefined;
};

export const hasPhoneColumn = (record) =>
    FIELD_ALIASES.phone.some((alias) => alias in record);

// Convert one CSV record (already header-normalised) into contact fields
export const recordToContactFields = (record) => ({
    name: pickField(record, "name"),
    phone: pickField(record, "phone"),
    email: pickField(record, "email"),
    segment: pickField(record, "segment"),
    optedIn: pickField(record, "optedIn"),
    optedOut: pickField(record, "optedOut"),
    suppressed: pickField(record, "suppressed"),
    tags: String(pickField(record, "tags") || "").split(/[|;]/).map((tag) => tag.trim()).filter(Boolean),
    attributes: Object.fromEntries(Object.entries(record).filter(([header]) => header.startsWith("attribute")).map(([header, value]) => [header.slice("attribute".length).replace(/^_+/, ""), value]).filter(([key, value]) => key && String(value ?? "").trim() !== ""))
});


// Pick the delimiter from the header line: Excel in some regions exports ";"
export const detectDelimiter = (text) => {

    const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/).find((line) => line.trim()) || "";

    const counts = [",", ";", "\t"].map((delimiter) => ({
        delimiter,
        count: firstLine.split(delimiter).length - 1
    }));

    counts.sort((a, b) => b.count - a.count);

    return counts[0].count > 0 ? counts[0].delimiter : ",";
};


// ----------------------------------------
// Validate a list of rows
// rows: [{ row: <number>, data: { name, phone, email, segment, optedIn } }]
// ----------------------------------------

export const processContactRows = (rows, options = {}) => {

    const defaultCountryCode = resolveCountryCode(options.defaultCountryCode);

    // Used only when a row has no opt-in value of its own
    const defaultOptedIn = options.defaultOptedIn === true;

    const valid = [];
    const invalid = [];
    const duplicatesInFile = [];
    const seenPhones = new Set();

    for (const { row, data } of rows) {

        const rawPhone = String(data.phone ?? "").trim();

        const fail = (reason) => invalid.push({ row, phone: rawPhone, reason });

        const phoneResult = normalizePhone(data.phone, defaultCountryCode);

        if (phoneResult.error) {
            fail(phoneResult.error);
            continue;
        }

        const emailResult = normalizeEmail(data.email);

        if (emailResult.error) {
            fail(emailResult.error);
            continue;
        }

        const name = String(data.name ?? "").trim();

        if (name.length > 100) {
            fail("Name must be 100 characters or fewer");
            continue;
        }

        const segment = String(data.segment ?? "").trim() || "General";

        if (segment.length > 50) {
            fail("Segment must be 50 characters or fewer");
            continue;
        }

        const parsedOptIn = parseBoolean(data.optedIn);

        if (parsedOptIn === undefined) {
            fail("Opt-in value not recognised. Use yes/no or true/false");
            continue;
        }

        const parsedOptOut = parseBoolean(data.optedOut);
        const parsedSuppressed = parseBoolean(data.suppressed);
        if (parsedOptOut === undefined || parsedSuppressed === undefined) {
            fail("Opt-out and suppression values must be yes/no or true/false");
            continue;
        }
        if (parsedOptIn === true && parsedOptOut === true) {
            fail("A contact cannot be opted in and opted out at the same time");
            continue;
        }

        if (seenPhones.has(phoneResult.phone)) {
            duplicatesInFile.push({ row, phone: rawPhone });
            continue;
        }

        seenPhones.add(phoneResult.phone);

        valid.push({
            row,
            name,
            phone: phoneResult.phone,
            email: emailResult.email,
            segment,
            optedIn: parsedOptIn ?? defaultOptedIn,
            optedOut: parsedOptOut === true,
            suppressed: parsedSuppressed === true,
            tags: Array.isArray(data.tags) ? [...new Set(data.tags.map((tag) => String(tag).trim()).filter(Boolean))] : [],
            attributes: data.attributes && typeof data.attributes === "object" && !Array.isArray(data.attributes) ? data.attributes : {}
        });
    }

    return { valid, invalid, duplicatesInFile };
};
