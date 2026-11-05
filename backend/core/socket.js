import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import * as cookie from "cookie";;

import config from "./config.js";

let io;

export const initializeSocket = (httpServer) => {

  io = new Server(httpServer, {
    cors: {
      origin: config.frontendUrl,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {

      const cookies = cookie.parse(
        socket.handshake.headers.cookie || ""
      );

      const token = cookies.access_token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(
        token,
        config.JWT_SECRET
      );

      socket.userId = decoded.sub;

      next();

    } catch (error) {
      next(new Error("Invalid authentication"));
    }
  });

  io.on("connection", (socket) => {

    const room = `user:${socket.userId}`;

    socket.join(room);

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