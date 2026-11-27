import axios from "axios";

import config from "../core/config.js";

import WhatsAppAccount from "../models/whatsappAccount.js";
import { decryptToken, encryptToken } from "../utils/tokenEncryption.js";

const getPlaintextToken = async (account) => {
    if (!account.accessToken) return null;
    if (account.tokenExpiresAt && account.tokenExpiresAt <= new Date()) {
        account.status = "DISCONNECTED";
        await account.save();
        const error = new Error("WhatsApp access token expired. Reconnect your WhatsApp account.");
        error.statusCode = 409;
        throw error;
    }
    if (!account.accessToken.startsWith("enc:v1:")) {
        const token = account.accessToken;
        account.accessToken = encryptToken(token);
        await account.save();
        return token;
    }
    return decryptToken(account.accessToken);
};


const META_BASE_URL =
    `https://graph.facebook.com/${config.META_API_VERSION}`;


// 1. Exchange authorization code for access token

export const exchangeCodeForToken = async (code) => {

    const response = await axios.get(
        `${META_BASE_URL}/oauth/access_token`,
        {
            params: {
                client_id: config.META_APP_ID,
                client_secret: config.META_APP_SECRET,
                code
            }
        }
    );

    return {
        accessToken: response.data.access_token,
        expiresAt: response.data.expires_in ? new Date(Date.now() + Number(response.data.expires_in) * 1000) : null
    };
};


// 2. Subscribe your application to customer's WABA

export const subscribeWABA = async ({
    wabaId,
    accessToken
}) => {

    const response = await axios.post(
        `${META_BASE_URL}/${wabaId}/subscribed_apps`,
        {},
        {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    return response.data;
};


// 3. Get phone numbers associated with WABA

export const getPhoneNumbers = async ({
    wabaId,
    accessToken
}) => {

    const response = await axios.get(
        `${META_BASE_URL}/${wabaId}/phone_numbers`,
        {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    return response.data.data;
};


// 4. Get business account information

export const getWABAInformation = async ({
    wabaId,
    accessToken
}) => {

    const response = await axios.get(
        `${META_BASE_URL}/${wabaId}`,
        {
            params: {
                fields: "id,name"
            },

            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    return response.data;
};


// 5. Complete WhatsApp onboarding

export const connectWhatsAppAccount = async ({
    userId,
    code,
    wabaId,
    phoneNumberId
}) => {

    const callMeta = async (request) => {
        try {
            return await request();
        } catch {
            const error = new Error("Unable to connect the WhatsApp account right now. Please try again.");
            error.statusCode = 502;
            throw error;
        }
    };

    // Exchange authorization code

    const tokenData = await callMeta(() => exchangeCodeForToken(code));
    const { accessToken } = tokenData;


    // Subscribe application to WABA

    await callMeta(() => subscribeWABA({
        wabaId,
        accessToken
    }));


    // Get phone numbers

    const phoneNumbers = await callMeta(() => getPhoneNumbers({
        wabaId,
        accessToken
    }));


    const phone = Array.isArray(phoneNumbers)
        ? phoneNumbers.find(item => item.id === phoneNumberId)
        : null;

    if (!phone) {
        const error = new Error("Selected phone number does not belong to this WhatsApp Business Account");
        error.statusCode = 400;
        throw error;
    }


    // Get WABA information

    const business = await callMeta(() => getWABAInformation({
        wabaId,
        accessToken
    }));


    // Save account in MongoDB

    const account = await WhatsAppAccount.findOneAndUpdate(
        {
            userId,
            wabaId
        },
        {
            userId,

            wabaId,

            phoneNumberId,

            displayPhoneNumber: phone.display_phone_number,

            businessName: business.name,

            accessToken: encryptToken(accessToken),

            tokenExpiresAt: tokenData.expiresAt,

            status: "CONNECTED"
        },
        {
            upsert: true,
            new: true,
            runValidators: true
        }
    ).select("-accessToken");


    return account;
};

export const getBusinessWhatsAppAccount = async (userId) => {

    const account = await WhatsAppAccount.findOne({
        userId,
        status: "CONNECTED"
    }).select("-accessToken");

    if (!account) {
        const error = new Error("WhatsApp account is not connected");
        error.statusCode = 409;
        throw error;
    }

    return account;
};

export const listBusinessWhatsAppAccounts = async (userId) => WhatsAppAccount.find({ userId, status: "CONNECTED" }).select("-accessToken").sort({ createdAt: -1 }).lean();

export const encryptLegacyWhatsAppTokens = async () => {
    const accounts = await WhatsAppAccount.find({ accessToken: { $not: /^enc:v1:/ } }).select("+accessToken");
    for (const account of accounts) {
        account.accessToken = encryptToken(account.accessToken);
        await account.save();
    }
    return accounts.length;
};

export const getBusinessWhatsAppAccountWithToken = async (userId, wabaId) => {
    const query = { userId, status: "CONNECTED" };
    if (wabaId) query.wabaId = wabaId;
    const account = await WhatsAppAccount.findOne(query).select("+accessToken");
    if (!account) {
        const error = new Error("No connected WhatsApp account found");
        error.statusCode = 404;
        throw error;
    }
    account.accessToken = await getPlaintextToken(account);
    return account;
};
// 6. Get WhatsApp access token for a business user

export const getWhatsAppAccessToken = async (userId, phoneNumberId) => {

    const query = {
        userId,
        status: "CONNECTED"
    };
    if (phoneNumberId) query.phoneNumberId = phoneNumberId;
    const account = await WhatsAppAccount.findOne(query).select("+accessToken");

    if (!account) {
        const error = new Error("WhatsApp account is not connected");
        error.statusCode = 409;
        throw error;
    }

    if (!account.accessToken) {
        throw new Error("WhatsApp access token not found");
    }

    return getPlaintextToken(account);
};
