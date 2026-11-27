import {
    connectWhatsAppAccount,
    listBusinessWhatsAppAccounts
} from "../services/whatsappAccount.js";

export const listWhatsAppAccounts = async (req, res, next) => {
    try {
        const accounts = await listBusinessWhatsAppAccounts(req.user.id);
        return res.status(200).json({ success: true, accounts });
    } catch (error) { next(error); }
};


export const onboardWhatsAppAccount = async (req, res, next) => {

    try {

        const {
            code,
            wabaId,
            phoneNumberId
        } = req.body;


        // Validate request

        if (!code || !wabaId || !phoneNumberId) {

            return res.status(400).json({
                success: false,
                message: "Missing WhatsApp onboarding information"
            });

        }


        // Get logged-in user

        const userId = req.user.id;


        // Connect WhatsApp account

        const account = await connectWhatsAppAccount({

            userId,

            code,

            wabaId,

            phoneNumberId

        });


        return res.status(200).json({

            success: true,

            message: "WhatsApp account connected successfully",

            account

        });

    }

    catch (error) {
        if (error.statusCode === 502) {
            return res.status(502).json({ success: false, message: error.message });
        }
        next(error);

    }

};
