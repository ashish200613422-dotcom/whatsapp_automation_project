import {
    connectWhatsAppAccount
} from "../services/whatsappAccount.js";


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

        next(error);

    }

};