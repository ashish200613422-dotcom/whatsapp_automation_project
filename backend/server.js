import http from "http";

import app from "./app.js";

import connection from "./core/database.js";

import { initializeSocket } from "./core/socket.js";

import config from "./core/config.js";


const server = http.createServer(app);

// Attach Socket.IO
initializeSocket(server);


const startServer = async () => {
    try {
        await connection.asPromise();

        console.log("MongoDB connected successfully");

        app.listen(config.PORT, () => {
            console.log(`Server running on port ${config.PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
};

startServer();