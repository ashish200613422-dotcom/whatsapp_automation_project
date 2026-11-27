import { randomUUID } from "node:crypto";
import Campaign from "../models/Campaign.js";
import CampaignEvent from "../models/CampaignEvent.js";
import config from "../core/config.js";
import Contact from "../models/contacts.js";
import WhatsAppAccount from "../models/whatsappAccount.js";
import Template from "../models/templates.js";
import { ContactAttribute, ContactSegment, ContactTag } from "../models/contactMetadata.js";
import { getSegmentContactFilter } from "../utils/contactSegments.js";

import {
    sendCampaignMessage
} from "./metaCampaign.js";

import {
    calculateCampaignStats
} from "../utils/campaignHelpers.js";


// ========================================
// CREATE CAMPAIGN
// ========================================

const prepareCampaignInput = async (userId, data = {}) => {
    const phoneNumberId = String(data.phoneNumberId || "").trim();
    if (!phoneNumberId) throw Object.assign(new Error("A connected WhatsApp phone number is required"), { statusCode: 400 });
    const account = await WhatsAppAccount.findOne({ userId, phoneNumberId, status: "CONNECTED" }).select("wabaId").lean();
    if (!account) throw Object.assign(new Error("Choose a connected WhatsApp account"), { statusCode: 400 });

    const templateName = String(data.templateName || "").trim();
    const language = String(data.language || "").trim();
    const template = await Template.findOne({ userId, wabaId: account.wabaId, name: templateName, language, status: "APPROVED" }).lean();
    if (!template) throw Object.assign(new Error("Select an approved template for this WhatsApp account and language"), { statusCode: 400 });
    const variableSlots = (template.components || []).flatMap((component) => {
        if (!["BODY", "HEADER"].includes(String(component.type).toUpperCase()) || (String(component.type).toUpperCase() === "HEADER" && String(component.format || "TEXT").toUpperCase() !== "TEXT")) return [];
        return [...new Set(Array.from(String(component.text || "").matchAll(/\{\{(\d+)\}\}/g), (match) => match[1]))].map((number) => `${String(component.type).toUpperCase()}.${number}`);
    });
    const trackingUrlBase = `${String(config.frontendUrl || "").replace(/\/+$/, "")}/r/{{1}}`;
    const trackingButtons = (template.components || []).flatMap((component) => String(component.type).toUpperCase() === "BUTTONS"
        ? (component.buttons || []).flatMap((button, buttonIndex) => String(button.type).toUpperCase() === "URL" && button.url === trackingUrlBase ? [{ buttonIndex, key: `button:${buttonIndex}`, label: button.text || `URL button ${buttonIndex + 1}` }] : [])
        : []);

    const audience = data.audience && typeof data.audience === "object" ? data.audience : { type: "manual" };
    let contacts;
    if (audience.type === "manual") {
        if (!Array.isArray(data.recipients) || !data.recipients.length || data.recipients.length > 10000) throw Object.assign(new Error("Choose between 1 and 10,000 recipients"), { statusCode: 400 });
        const phones = data.recipients.map((recipient) => String(recipient.phone || "").replace(/\D/g, ""));
        if (phones.some((phone) => !phone) || new Set(phones).size !== phones.length) throw Object.assign(new Error("Recipient phone numbers must be valid and unique"), { statusCode: 400 });
        contacts = await Contact.find({ userId, phone: { $in: phones } }).select("name phone email segment attributes optedIn optedOut suppressed").lean();
        if (contacts.length !== phones.length) throw Object.assign(new Error("Every manual recipient must be a saved contact"), { statusCode: 400 });
        contacts = phones.map((phone) => contacts.find((contact) => contact.phone === phone));
    } else if (audience.type === "campaign") {
        const sourceCampaign = await Campaign.findOne({ _id: audience.campaignId, userId }).select("recipients").lean();
        if (!sourceCampaign) throw Object.assign(new Error("Choose a previous campaign in this workspace"), { statusCode: 400 });
        const retargetFilter = String(audience.filter || "sent");
        const matchesRetargetFilter = (recipient) => {
            if (retargetFilter === "clicked") return Boolean(recipient.clickedAt);
            if (retargetFilter === "replied") return Number(recipient.replyCount || 0) > 0;
            if (retargetFilter === "failed") return recipient.status === "failed";
            if (retargetFilter === "delivered") return ["delivered", "read"].includes(recipient.status);
            if (retargetFilter === "read") return recipient.status === "read";
            if (retargetFilter === "sent") return ["sent", "delivered", "read"].includes(recipient.status);
            return false;
        };
        if (!["clicked", "replied", "failed", "delivered", "read", "sent"].includes(retargetFilter)) throw Object.assign(new Error("Choose a supported retargeting filter"), { statusCode: 400 });
        const phones = [...new Set(sourceCampaign.recipients.filter(matchesRetargetFilter).map((recipient) => recipient.phone))];
        if (!phones.length) throw Object.assign(new Error("The previous campaign has no recipients matching this retargeting filter"), { statusCode: 400 });
        contacts = await Contact.find({ userId, phone: { $in: phones }, optedIn: true, optedOut: { $ne: true }, suppressed: { $ne: true } })
            .select("name phone email segment attributes optedIn optedOut suppressed")
            .sort({ createdAt: 1 })
            .limit(10001)
            .lean();
        if (contacts.length > 10000) throw Object.assign(new Error("Retargeting audiences are limited to 10,000 contacts"), { statusCode: 400 });
    } else {
        const filter = { userId, optedIn: true, optedOut: { $ne: true }, suppressed: { $ne: true } };
        if (audience.type === "tag") {
            const tag = await ContactTag.findOne({ userId, name: audience.value }).lean();
            if (!tag) throw Object.assign(new Error("Choose a tag defined in this workspace"), { statusCode: 400 });
            filter.tags = tag.name;
        } else if (audience.type === "segment") {
            const segment = await ContactSegment.findOne({ _id: audience.value, userId }).lean();
            if (!segment) throw Object.assign(new Error("Choose a saved segment in this workspace"), { statusCode: 400 });
            Object.assign(filter, getSegmentContactFilter(segment));
        } else if (audience.type !== "all") {
            throw Object.assign(new Error("Unsupported campaign audience"), { statusCode: 400 });
        }
        contacts = await Contact.find(filter).select("name phone email segment attributes optedIn optedOut suppressed").sort({ createdAt: 1 }).limit(10001).lean();
        if (contacts.length > 10000) throw Object.assign(new Error("Campaign audiences are limited to 10,000 contacts; use a tag or saved segment"), { statusCode: 400 });
    }
    const ineligible = contacts.find((contact) => !contact.optedIn || contact.optedOut || contact.suppressed);
    if (ineligible) throw Object.assign(new Error(`Contact ${ineligible.phone} is not eligible for WhatsApp messaging`), { statusCode: 400 });
    if (!contacts.length) throw Object.assign(new Error("The selected audience has no eligible contacts"), { statusCode: 400 });
    const variableMappings = data.variableMappings && typeof data.variableMappings === "object" && !Array.isArray(data.variableMappings) ? data.variableMappings : {};
    const unexpectedSlots = Object.keys(variableMappings).filter((slot) => !variableSlots.includes(slot));
    if (unexpectedSlots.length) throw Object.assign(new Error(`Remove mappings for template variables that do not exist: ${unexpectedSlots.join(", ")}`), { statusCode: 400 });
    const missingSlots = variableSlots.filter((slot) => typeof variableMappings[slot] !== "string" || !variableMappings[slot].trim());
    if (missingSlots.length) throw Object.assign(new Error(`Choose a contact field for every template variable: ${missingSlots.join(", ")}`), { statusCode: 400 });
    const additionalComponents = data.components === undefined ? [] : data.components;
    if (!Array.isArray(additionalComponents) || additionalComponents.some((component) => !component || typeof component !== "object" || Array.isArray(component) || typeof component.type !== "string")) {
        throw Object.assign(new Error("Additional template components must be an array of Meta component objects"), { statusCode: 400 });
    }
    const generatedTypes = new Set(variableSlots.map((slot) => slot.split(".")[0].toLowerCase()));
    const conflictingComponents = additionalComponents.filter((component) => generatedTypes.has(component.type.toLowerCase()));
    if (conflictingComponents.length) throw Object.assign(new Error(`Variable mappings already generate the ${conflictingComponents.map((component) => component.type.toLowerCase()).join(", ")} component; remove it from additional components`), { statusCode: 400 });
    const trackingTargets = data.trackingTargets && typeof data.trackingTargets === "object" && !Array.isArray(data.trackingTargets) ? data.trackingTargets : {};
    const unexpectedTrackingTargets = Object.keys(trackingTargets).filter((key) => !trackingButtons.some((button) => button.key === key));
    if (unexpectedTrackingTargets.length) throw Object.assign(new Error(`Remove tracking targets for URL buttons that are not trackable: ${unexpectedTrackingTargets.join(", ")}`), { statusCode: 400 });
    const missingTrackingTargets = trackingButtons.filter((button) => typeof trackingTargets[button.key] !== "string" || !trackingTargets[button.key].trim());
    if (missingTrackingTargets.length) throw Object.assign(new Error(`Add a destination URL for each tracked button: ${missingTrackingTargets.map((button) => button.label).join(", ")}`), { statusCode: 400 });
    const parsedTrackingTargets = Object.fromEntries(trackingButtons.map((button) => {
        let destination;
        try { destination = new URL(trackingTargets[button.key].trim()); }
        catch { throw Object.assign(new Error(`Enter a valid destination URL for ${button.label}`), { statusCode: 400 }); }
        if (!['https:', 'http:'].includes(destination.protocol) || destination.username || destination.password) throw Object.assign(new Error(`${button.label} must use an HTTP or HTTPS URL without embedded credentials`), { statusCode: 400 });
        return [button.key, destination.toString()];
    }));
    const conflictingButtonParameters = additionalComponents.filter((component) => String(component.type).toLowerCase() === "button" && trackingButtons.some((button) => String(component.index) === String(button.buttonIndex)));
    if (conflictingButtonParameters.length) throw Object.assign(new Error("Tracked URL button parameters are generated automatically; remove matching button components from additional components"), { statusCode: 400 });
    const builtInFields = new Set(["name", "phone", "email", "segment"]);
    const invalidSources = Object.values(variableMappings).filter((source) => typeof source !== "string" || (!builtInFields.has(source) && !source.startsWith("attribute:")));
    if (invalidSources.length) throw Object.assign(new Error("Choose a supported contact field for each template variable"), { statusCode: 400 });
    const attributeKeys = [...new Set(Object.values(variableMappings).filter((source) => typeof source === "string" && source.startsWith("attribute:")).map((source) => source.slice("attribute:".length)))];
    const knownAttributeKeys = attributeKeys.length ? await ContactAttribute.find({ userId, key: { $in: attributeKeys } }).distinct("key") : [];
    if (knownAttributeKeys.length !== attributeKeys.length) throw Object.assign(new Error("Variable mappings must use custom attributes defined in this workspace"), { statusCode: 400 });

    const personalizationErrors = [];
    const recipients = contacts.map((contact) => {
        const personalized = {};
        for (const slot of variableSlots) {
            const source = variableMappings[slot];
            const value = source.startsWith("attribute:") ? contact.attributes?.[source.slice("attribute:".length)] : contact[source];
            if (value === undefined || value === null || String(value).trim() === "") {
                personalizationErrors.push(`Contact ${contact.phone} is missing ${slot}`);
                continue;
            }
            const text = value instanceof Date ? value.toISOString() : String(value).trim();
            if (text.length > 1024) {
                personalizationErrors.push(`Contact ${contact.phone} has a value over 1,024 characters for ${slot}`);
                continue;
            }
            personalized[slot] = text;
        }
        const components = [];
        for (const componentType of ["HEADER", "BODY"]) {
            const parameters = variableSlots.filter((slot) => slot.startsWith(`${componentType}.`)).sort((a, b) => Number(a.split(".")[1]) - Number(b.split(".")[1])).map((slot) => ({ type: "text", text: personalized[slot] }));
            if (parameters.length) components.push({ type: componentType.toLowerCase(), parameters });
        }
        const trackedLinks = trackingButtons.map((button) => ({ token: randomUUID(), buttonIndex: button.buttonIndex, targetUrl: parsedTrackingTargets[button.key], clickCount: 0 }));
        const trackingComponents = trackedLinks.map((link) => ({ type: "button", sub_type: "url", index: String(link.buttonIndex), parameters: [{ type: "text", text: link.token }] }));
        const recipientComponents = [...components, ...trackingComponents, ...additionalComponents];
        return { phone: contact.phone, name: contact.name, optedIn: true, ...(recipientComponents.length ? { components: recipientComponents } : {}), ...(variableSlots.length ? { personalizedValues: personalized } : {}), ...(trackedLinks.length ? { trackedLinks } : {}) };
    });
    if (personalizationErrors.length) {
        const shownErrors = personalizationErrors.slice(0, 10);
        const additional = personalizationErrors.length - shownErrors.length;
        throw Object.assign(new Error(`Fix template variable values before launch: ${shownErrors.join("; ")}${additional > 0 ? `; and ${additional} more issue(s)` : ""}`), { statusCode: 400 });
    }

    let scheduledAt = null;
    if (data.scheduledAt) {
        scheduledAt = new Date(data.scheduledAt);
        if (Number.isNaN(scheduledAt.getTime()) || scheduledAt <= new Date()) throw Object.assign(new Error("Scheduled time must be a valid future date"), { statusCode: 400 });
    }
    const timezone = String(data.timezone || "UTC").trim();
    try { new Intl.DateTimeFormat("en", { timeZone: timezone }); }
    catch { throw Object.assign(new Error("Choose a valid IANA timezone for the campaign schedule"), { statusCode: 400 }); }
    return { ...data, phoneNumberId, templateName, language, recipients, audience, scheduledAt, timezone, wabaId: account.wabaId, variableMappings };
};

export const previewCampaignService = async (userId, data) => {
    const prepared = await prepareCampaignInput(userId, { ...data, scheduledAt: undefined });
    const template = await Template.findOne({ userId, wabaId: prepared.wabaId, name: prepared.templateName, language: prepared.language, status: "APPROVED" })
        .select("name language category components")
        .lean();
    const components = (template.components || []).map((component) => {
        if (!component.text) return component;
        const samples = component.type === "HEADER" ? component.example?.header_text : component.example?.body_text?.[0];
        return { ...component, text: component.text.replace(/\{\{(\d+)\}\}/g, (_match, variable) => String(prepared.recipients[0]?.personalizedValues?.[`${String(component.type).toUpperCase()}.${variable}`] || samples?.[Number(variable) - 1] || `{{${variable}}}`)) };
    });
    return {
        audience: prepared.audience,
        eligibleRecipients: prepared.recipients.length,
        template: { name: template.name, language: template.language, category: template.category, components },
    };
};

export const createCampaignService = async (
    userId,
    data
) => {

    data = await prepareCampaignInput(userId, data);
    const { recipients } = data;

    const campaign = await Campaign.create({

        userId,
        duplicatedFrom: data.duplicatedFrom || null,
        retryOf: data.retryOf || null,

        name: data.name,

        description: data.description,

        type: data.type,

        templateName: data.templateName,

        language: data.language || "en",

        components: data.components || [],
        variableMappings: data.variableMappings || {},
        timezone: data.timezone,

        phoneNumberId: data.phoneNumberId,

        recipients,
        audience: data.audience,

        status: data.scheduledAt
            ? "scheduled"
            : "draft",

        scheduledAt: data.scheduledAt || null,

        stats: {
            total: recipients.length,
            sent: 0,
            delivered: 0,
            read: 0,
            failed: 0
        }

    });

    return campaign;

};

const getStoredTrackingTargets = (campaign) => {
    const links = campaign.recipients?.[0]?.trackedLinks || [];
    return Object.fromEntries(links.map((link) => [`button:${link.buttonIndex}`, link.targetUrl]));
};

export const duplicateCampaignService = async (userId, campaignId) => {
    const source = await Campaign.findOne({ _id: campaignId, userId }).lean();
    if (!source) throw Object.assign(new Error("Campaign not found"), { statusCode: 404 });
    return createCampaignService(userId, {
        name: `Copy of ${source.name}`.slice(0, 120),
        description: source.description,
        type: source.type,
        templateName: source.templateName,
        language: source.language,
        phoneNumberId: source.phoneNumberId,
        components: source.components || [],
        variableMappings: source.variableMappings || {},
        trackingTargets: getStoredTrackingTargets(source),
        audience: source.audience || { type: "manual" },
        recipients: (source.recipients || []).map((recipient) => ({ phone: recipient.phone })),
        timezone: source.timezone || "UTC",
        duplicatedFrom: source._id,
    });
};

export const retryFailedCampaignService = async (userId, campaignId) => {
    const source = await Campaign.findOne({ _id: campaignId, userId, status: { $in: ["completed", "failed"] } }).lean();
    if (!source) throw Object.assign(new Error("Only completed or failed campaigns can retry failed recipients"), { statusCode: 409 });
    const existingRetry = await Campaign.findOne({ retryOf: source._id }).lean();
    if (existingRetry) return existingRetry;
    const failedPhones = [...new Set(source.recipients.filter((recipient) => recipient.status === "failed").map((recipient) => recipient.phone))];
    if (!failedPhones.length) throw Object.assign(new Error("This campaign has no failed recipients to retry"), { statusCode: 409 });
    const eligibleContacts = await Contact.find({ userId, phone: { $in: failedPhones }, optedIn: true, optedOut: { $ne: true }, suppressed: { $ne: true } }).select("phone").lean();
    if (!eligibleContacts.length) throw Object.assign(new Error("None of the failed recipients currently have valid WhatsApp consent"), { statusCode: 409 });
    try {
        return await createCampaignService(userId, {
        name: `Retry: ${source.name}`.slice(0, 120),
        description: `Retry of failed recipients from ${source.name}`,
        type: source.type,
        templateName: source.templateName,
        language: source.language,
        phoneNumberId: source.phoneNumberId,
        components: source.components || [],
        variableMappings: source.variableMappings || {},
        trackingTargets: getStoredTrackingTargets(source),
        audience: { type: "manual" },
        recipients: eligibleContacts.map((contact) => ({ phone: contact.phone })),
        timezone: source.timezone || "UTC",
            retryOf: source._id,
        });
    } catch (error) {
        if (error.code !== 11000) throw error;
        const retry = await Campaign.findOne({ retryOf: source._id }).lean();
        if (retry) return retry;
        throw error;
    }
};


// ========================================
// GET ALL CAMPAIGNS
// ========================================

export const getCampaignsService = async (userId) => {

    return await Campaign.find({
        userId
    })
        .select("-recipients")
        .sort({ createdAt: -1 });

};


// ========================================
// GET SINGLE CAMPAIGN
// ========================================

export const getCampaignByIdService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId

    });

    if (!campaign) {
        throw new Error("Campaign not found");
    }

    return campaign;

};


// ========================================
// UPDATE CAMPAIGN
// ========================================

export const updateCampaignService = async (
    userId,
    campaignId,
    data
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId,

        status: "draft"

    });

    if (!campaign) {
        throw new Error(
            "Only draft campaigns can be updated"
        );
    }

    const allowedFields = [
        "name",
        "description",
        "type",
        "templateName",
        "language",
        "components",
        "variableMappings",
        "timezone",
        "phoneNumberId",
        "recipients",
        "audience",
        "scheduledAt"
    ];

    allowedFields.forEach((field) => {

        if (data[field] !== undefined) {
            campaign[field] = data[field];
        }

    });

    const campaignInput = campaign.toObject();
    if (data.trackingTargets === undefined && campaignInput.recipients?.[0]?.trackedLinks?.length) {
        campaignInput.trackingTargets = Object.fromEntries(campaignInput.recipients[0].trackedLinks.map((link) => [`button:${link.buttonIndex}`, link.targetUrl]));
    } else if (data.trackingTargets !== undefined) {
        campaignInput.trackingTargets = data.trackingTargets;
    }
    const prepared = await prepareCampaignInput(userId, campaignInput);
    campaign.recipients = prepared.recipients;

    if (
        campaign.recipients.some(
            recipient => recipient.optedIn !== true
        )
    ) {
        throw new Error(
            "All recipients must have WhatsApp opt-in"
        );
    }

    const blocked = await Contact.exists({ userId, phone: { $in: campaign.recipients.map((r) => String(r.phone)) }, $or: [{ optedIn: false }, { optedOut: true }, { suppressed: true }] });
    if (blocked) throw new Error("A recipient is opted out or suppressed and cannot be added to a campaign");

    campaign.stats = calculateCampaignStats(
        campaign.recipients
    );

    return await campaign.save();

};


// ========================================
// DELETE CAMPAIGN
// ========================================

export const deleteCampaignService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId,

        status: "draft"

    });

    if (!campaign) {
        throw new Error(
            "Only draft campaigns can be deleted"
        );
    }

    await campaign.deleteOne();

    return true;

};

export const cancelScheduledCampaignService = async (userId, campaignId) => {
    const campaign = await Campaign.findOneAndUpdate(
        { _id: campaignId, userId, status: "scheduled" },
        { $set: { status: "cancelled", workerLeaseUntil: null } },
        { new: true }
    );
    if (!campaign) throw Object.assign(new Error("Only scheduled campaigns can be cancelled"), { statusCode: 409 });
    return campaign;
};


// ========================================
// CAMPAIGN EXECUTION
// ========================================

const sleep = (ms) => {

    return new Promise(resolve => setTimeout(resolve, ms));

};


const saveRecipientOutcome = async (campaignId, index, outcome, expectedStatus = "pending") => {
    await Campaign.updateOne(
        { _id: campaignId, status: "running", [`recipients.${index}.status`]: expectedStatus },
        { $set: Object.fromEntries(Object.entries(outcome).map(([key, value]) => [`recipients.${index}.${key}`, value])) }
    );
    const current = await Campaign.findById(campaignId).select("recipients").lean();
    if (current) await Campaign.updateOne({ _id: campaignId }, { $set: { stats: calculateCampaignStats(current.recipients) } });
};


export const executeCampaignService = async (
    campaignId,
    accessToken,
    { recoverInterrupted = false } = {}
) => {

    try {

        const campaign = await Campaign.findById(
            campaignId
        );

        if (!campaign || campaign.status !== "running") {
            return;
        }

        if (recoverInterrupted) {
            await Campaign.updateMany(
                { _id: campaignId, status: "running", "recipients.status": "sending" },
                { $set: { "recipients.$[recipient].status": "unknown", "recipients.$[recipient].error": "A previous worker stopped during delivery. The send outcome is unknown; do not retry until reconciled." } },
                { arrayFilters: [{ "recipient.status": "sending" }] }
            );
        }

        await Campaign.updateOne({ _id: campaignId, status: "running" }, { $set: { workerLeaseUntil: new Date(Date.now() + 10 * 60 * 1000) } });
        if (!campaign.startedAt) await Campaign.updateOne({ _id: campaignId, startedAt: null }, { $set: { startedAt: new Date() } });

        for (let i = 0; i < campaign.recipients.length; i++) {

            const recipient = campaign.recipients[i];

            // Stop if paused
            const currentCampaign = await Campaign.findById(
                campaignId
            );

            if (
                !currentCampaign ||
                currentCampaign.status !== "running"
            ) {
                return;
            }

            await Campaign.updateOne({ _id: campaignId, status: "running" }, { $set: { workerLeaseUntil: new Date(Date.now() + 10 * 60 * 1000) } });

            // Skip already processed recipients
            if (recipient.status !== "pending") {
                continue;
            }
            if (recipient.nextAttemptAt && recipient.nextAttemptAt > new Date()) continue;

            // Never send without opt-in
            if (recipient.optedIn !== true) {
                await saveRecipientOutcome(campaignId, i, { status: "failed", error: "Missing WhatsApp opt-in" });
                continue;

            }

            const contact = await Contact.findOne({ userId: campaign.userId, phone: String(recipient.phone) }).select("optedIn optedOut suppressed").lean();
            if (!contact || !contact.optedIn || contact.optedOut || contact.suppressed) {
                await saveRecipientOutcome(campaignId, i, { status: "failed", error: "Contact is missing, opted out, or suppressed" });
                continue;
            }

            const requestKey = randomUUID();
            const now = new Date();
            const claimed = await Campaign.updateOne(
                { _id: campaignId, status: "running", [`recipients.${i}.status`]: "pending", $or: [{ [`recipients.${i}.nextAttemptAt`]: null }, { [`recipients.${i}.nextAttemptAt`]: { $lte: now } }] },
                { $set: { [`recipients.${i}.status`]: "sending", [`recipients.${i}.requestKey`]: requestKey, [`recipients.${i}.sendStartedAt`]: now, [`recipients.${i}.nextAttemptAt`]: null, [`recipients.${i}.error`]: null }, $inc: { [`recipients.${i}.attemptCount`]: 1 } }
            );
            if (!claimed.modifiedCount) continue;

            const result = await sendCampaignMessage({
                phoneNumberId: campaign.phoneNumberId,
                accessToken,
                phone: recipient.phone,
                templateName: campaign.templateName,
                language: campaign.language,
                components: recipient.components?.length ? recipient.components : campaign.components,
                requestKey,
            });

            const attemptNumber = Number(recipient.attemptCount || 0) + 1;
            if (result.retryable && attemptNumber < 3) {
                const nextAttemptAt = new Date(Date.now() + (attemptNumber === 1 ? 5_000 : 30_000));
                await saveRecipientOutcome(campaignId, i, { status: "pending", error: result.error || "Meta rate limit; retry scheduled", nextAttemptAt }, "sending");
                await Campaign.updateOne({ _id: campaignId, status: "running" }, { $set: { workerLeaseUntil: nextAttemptAt } });
                await sleep(1000);
                continue;
            }

            if (result?.success && result.messageId) {
                await saveRecipientOutcome(campaignId, i, { status: "sent", messageId: result.messageId, sentAt: new Date(), error: null }, "sending");
            } else if (result?.ambiguous || (result?.success && !result.messageId)) {
                await saveRecipientOutcome(campaignId, i, { status: "unknown", error: "Meta may have accepted this send, but no message ID was confirmed. Waiting for status reconciliation." }, "sending");
            } else {
                await saveRecipientOutcome(campaignId, i, { status: "failed", error: result?.error || "Meta rejected the message" }, "sending");
            }

            // Basic rate control. Adjust according to Meta limits.
            await sleep(1000);

        }

        const finalCampaign = await Campaign.findById(
            campaignId
        );

        if (
            finalCampaign &&
            finalCampaign.status === "running" &&
            finalCampaign.recipients.every((recipient) => !["pending", "sending"].includes(recipient.status))
        ) {

            await Campaign.updateOne({ _id: campaignId, status: "running" }, { $set: {
                status: "completed",
                workerLeaseUntil: null,
                completedAt: new Date(),
                stats: calculateCampaignStats(finalCampaign.recipients),
            } });

        } else if (finalCampaign?.status === "running" && !finalCampaign.recipients.some((recipient) => recipient.status === "sending")) {
            const pendingRetries = finalCampaign.recipients
                .filter((recipient) => recipient.status === "pending")
                .map((recipient) => recipient.nextAttemptAt)
                .filter(Boolean)
                .map((date) => new Date(date).getTime());
            const nextRunAt = pendingRetries.length ? new Date(Math.min(...pendingRetries)) : new Date(Date.now() + 5_000);
            await Campaign.updateOne({ _id: campaignId, status: "running" }, { $set: { workerLeaseUntil: nextRunAt } });
        }

    } catch (error) {

        console.error(
            "Campaign execution error:",
            error
        );

        await Campaign.updateMany(
            { _id: campaignId, "recipients.status": "sending" },
            { $set: { "recipients.$[recipient].status": "unknown", "recipients.$[recipient].error": "Campaign execution stopped before the send outcome was confirmed." } },
            { arrayFilters: [{ "recipient.status": "sending" }] }
        );

        await Campaign.updateOne(
            { _id: campaignId, status: "running" },
            { $set: {
                status: "failed",
                workerLeaseUntil: null
            } }
        );
        const failedCampaign = await Campaign.findById(campaignId).select("recipients").lean();
        if (failedCampaign) await Campaign.updateOne({ _id: campaignId }, { $set: { stats: calculateCampaignStats(failedCampaign.recipients) } });

    }

};


// ========================================
// PAUSE CAMPAIGN
// ========================================

export const pauseCampaignService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOneAndUpdate(

        {
            _id: campaignId,
            userId,
            status: "running"
        },

        {
            status: "paused",
            workerLeaseUntil: null
        },

        {
            new: true
        }

    );

    if (!campaign) {
        throw new Error("Running campaign not found");
    }

    return campaign;

};


// ========================================
// RESUME CAMPAIGN
// ========================================

export const resumeCampaignService = async (
    userId,
    campaignId,
    accessToken
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId,

        status: "paused"

    });

    if (!campaign) {
        throw new Error("Paused campaign not found");
    }

    campaign.status = "running";
    campaign.workerLeaseUntil = new Date(Date.now() + 10 * 60 * 1000);

    await campaign.save();

    executeCampaignService(
        campaign._id.toString(),
        accessToken,
        { recoverInterrupted: true }
    ).catch(console.error);

    return campaign;

};


// ========================================
// CAMPAIGN ANALYTICS
// ========================================

export const getCampaignAnalyticsService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId

    });

    if (!campaign) {
        throw new Error("Campaign not found");
    }

    campaign.stats = calculateCampaignStats(
        campaign.recipients
    );

    await campaign.save();

    const conversions = await CampaignEvent.aggregate([
        { $match: { userId: campaign.userId, campaignId: campaign._id, eventType: "conversion" } },
        { $group: { _id: "$currency", count: { $sum: 1 }, value: { $sum: { $ifNull: ["$value", 0] } } } },
    ]);

    return {

        campaignId: campaign._id,

        name: campaign.name,

        status: campaign.status,

        ...campaign.stats,
        conversionCount: conversions.reduce((total, group) => total + group.count, 0),
        conversionsByCurrency: conversions.filter((group) => group._id).map((group) => ({ currency: group._id, value: group.value, count: group.count })),

    };

};
