import { getIO } from "../core/socket.js";

export const emitToUser = (userId, event, data) => {
  try {
    getIO().to(`user:${userId}`).emit(event, data);
  } catch (error) {
    if (error.message !== "Socket.IO is not initialized") throw error;
  }
};

export const emitToMember = (memberId, event, data) => {
  try {
    getIO().to(`member:${memberId}`).emit(event, data);
  } catch (error) {
    if (error.message !== "Socket.IO is not initialized") throw error;
  }
};

export const disconnectMemberSockets = (memberId) => {
  try {
    getIO().in(`member:${memberId}`).disconnectSockets(true);
  } catch (error) {
    if (error.message !== "Socket.IO is not initialized") throw error;
  }
};
