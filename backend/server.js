import http from "http";

import app from "./app.js";

import connection from "./core/database.js";

import { initializeSocket } from "./core/socket.js";

import config from "./core/config.js";

import {
  startWorkflowWorker,
} from "./workers/workflowWorker.js";


const server = http.createServer(app);


// Initialize Socket.IO

initializeSocket(server);


// Start server

const startServer = async () => {
    try {

        await connection.asPromise();

        console.log("MongoDB connected successfully");

        startWorkflowWorker();

        server.listen(config.port, () => {

            console.log(
                `Server running on port ${config.port}`
            );

            console.log(
                "Socket.IO server initialized successfully"
            );

        });

    } catch (error) {

        console.error(
            "Server startup failed:",
            error
        );

        process.exit(1);

    }
};


startServer();