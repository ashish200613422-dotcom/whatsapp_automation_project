const invalidSegment = (message) => Object.assign(new Error(message), { statusCode: 400 });
const ALLOWED_FIELDS = /^(name|email|phone|segment|tags|optedIn|optedOut|suppressed|attributes\.[a-z0-9_]+)$/;
const OPERATORS = new Set(["equals", "not_equals", "contains", "gt", "gte", "lt", "lte", "exists"]);

export const buildSegmentFilter = (conditions = [], logic = "and") => {
    if (!Array.isArray(conditions) || conditions.length > 20) throw invalidSegment("Use up to 20 segment conditions");
    if (!conditions.length) return {};
    if (!["and", "or"].includes(logic)) throw invalidSegment("Segment logic must be AND or OR");

    const clauses = conditions.map((condition) => {
        const { field, operator, value } = condition || {};
        if (!ALLOWED_FIELDS.test(field || "")) throw invalidSegment("Unsupported segment field");
        if (!OPERATORS.has(operator)) throw invalidSegment("Unsupported segment operator");
        if (operator !== "exists" && (value !== null && typeof value === "object" || String(value ?? "").length > 500)) {
            throw invalidSegment("Segment values must be short scalar values");
        }
        if (operator === "exists") return { [field]: { $exists: Boolean(value) } };
        if (operator === "contains") {
            return { [field]: field === "tags"
                ? { $in: [String(value)] }
                : { $regex: String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } };
        }
        const mongoOperators = { equals: "$eq", not_equals: "$ne", gt: "$gt", gte: "$gte", lt: "$lt", lte: "$lte" };
        return { [field]: { [mongoOperators[operator]]: value } };
    });

    if (clauses.length === 1) return clauses[0];
    return logic === "or" ? { $or: clauses } : { $and: clauses };
};

export const getSegmentContactFilter = (segment) => {
    if (segment.type === "static") return { _id: { $in: segment.contactIds || [] } };
    return buildSegmentFilter(segment.conditions, segment.logic || "and");
};

export const getScopedSegmentFilter = (userId, segment) => ({
    userId,
    ...getSegmentContactFilter(segment),
});
