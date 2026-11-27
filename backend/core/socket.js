import { Server } from "socket.io";

import config from "./config.js";
import { authenticateSocketCookie, getSocketRooms } from "./socketAuth.js";
import User from "../models/user.js";

let io;

export const initializeSocket = (httpServer) => {

  io = new Server(httpServer, {
    cors: {
      origin: config.frontendUrls,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {

      let decoded;
      try {
        decoded = authenticateSocketCookie(socket.handshake.headers.cookie || "");
      } catch (error) {
        return next(error);
      }

      const member = await User.findById(decoded.sub).select("workspaceId workspaceRole memberStatus");
      if (!member || member.memberStatus !== "active") return next(new Error("Workspace membership is inactive"));
      if (!member.workspaceId) {
        member.workspaceId = member._id;
        member.workspaceRole = "owner";
        await member.save();
      }
      socket.userId = member.workspaceId.toString();
      socket.memberId = member._id.toString();

      next();

    } catch {
      next(new Error("Authentication verification failed"));
    }
  });

  io.on("connection", (socket) => {

    for (const room of getSocketRooms({ workspaceId: socket.userId, memberId: socket.memberId })) {
      socket.join(room);
    }

    console.log("User connected:", socket.userId);

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.userId);
    });

  });

  return io;
};

export const getIO = () => {

  if (!io) {
    throw new Error("Socket.IO is not initialized");
  }

  return io;
};
