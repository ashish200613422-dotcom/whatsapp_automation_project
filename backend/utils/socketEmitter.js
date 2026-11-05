import { getIO } from "../core/socket.js";

export const emitToUser = (userId, event, data) => {

  getIO()
    .to(`user:${userId}`)
    .emit(event, data);

};