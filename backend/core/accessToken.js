import jwt from "jsonwebtoken";
import config from "./config.js";

// Shared by HTTP and Socket.IO authentication so both accept the same JWTs.
export const verifyAccessToken = (token) => jwt.verify(token, config.JWT_SECRET);
