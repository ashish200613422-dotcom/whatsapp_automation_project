import crypto from "crypto";

import config from "../core/config.js";


export const verifyMetaSignature = (req) => {

    const signature = req.headers["x-hub-signature-256"];

    if (!signature || !req.rawBody || !config.META_APP_SECRET) {
        return false;
    }


    const expectedSignature =
        "sha256=" +
        crypto
            .createHmac("sha256", config.META_APP_SECRET)
            .update(req.rawBody)
            .digest("hex");


    const receivedBuffer = Buffer.from(signature);

    const expectedBuffer = Buffer.from(expectedSignature);


    if (receivedBuffer.length !== expectedBuffer.length) {
        return false;
    }


    return crypto.timingSafeEqual(
        receivedBuffer,
        expectedBuffer
    );

};
