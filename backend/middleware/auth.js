import jwt from "jsonwebtoken";

import config from "../core/config.js";

export const authMiddleware = (req, res, next) => {
    try {
        const token = req.cookies.access_token;

        if (!token) {
            return res.status(401).json({
                message: "Please log in to access this resource"
            });
        }

        const decoded = jwt.verify(
            token,
            config.JWT_SECRET
        );

        req.user = {
            id: decoded.sub
        };

        next();

    } catch (error) {

        return res.status(401).json({
            message: "Invalid or expired authentication token"
        });
    }
};