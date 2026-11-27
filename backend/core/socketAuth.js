import { parseCookie } from "cookie";
import { verifyAccessToken } from "./accessToken.js";

export const authenticateSocketCookie = (cookieHeader = "") => {
    const token = parseCookie(cookieHeader || "").access_token;
    if (!token) throw new Error("Authentication required");

    try {
        return verifyAccessToken(token);
    } catch (error) {
        throw new Error(error.name === "TokenExpiredError" ? "Authentication expired" : "Invalid authentication");
    }
};

export const getSocketRooms = ({ workspaceId, memberId }) => [
    `user:${String(workspaceId)}`,
    `member:${String(memberId)}`,
];
