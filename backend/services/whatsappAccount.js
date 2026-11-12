import axios from "axios";

import config from "../core/config.js";

import WhatsAppAccount from "../models/whatsappAccount.js";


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

    return response.data.access_token;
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

    // Exchange authorization code

    const accessToken = await exchangeCodeForToken(code);


    // Subscribe application to WABA

    await subscribeWABA({
        wabaId,
        accessToken
    });


    // Get phone numbers

    const phoneNumbers = await getPhoneNumbers({
        wabaId,
        accessToken
    });


    const phone = phoneNumbers.find(
        item => item.id === phoneNumberId
    );

    if (!phone) {
        throw new Error(
            "Phone number does not belong to this WhatsApp Business Account"
        );
    }


    // Get WABA information

    const business = await getWABAInformation({
        wabaId,
        accessToken
    });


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

            accessToken,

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
        throw new Error("WhatsApp account is not connected");
    }

    return account;
};
// 6. Get WhatsApp access token for a business user

export const getWhatsAppAccessToken = async (userId) => {

    const account = await WhatsAppAccount.findOne({
        userId,
        status: "CONNECTED"
    }).select("+accessToken");

    if (!account) {
        throw new Error("WhatsApp account is not connected");
    }

    if (!account.accessToken) {
        throw new Error("WhatsApp access token not found");
    }

    return account.accessToken;
};