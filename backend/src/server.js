
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { createServer } from "node:http";
import "dotenv/config";
import workerRoutes from "./routes/worker.routes.js";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/auth.routes.js";
import { requireAuth } from "./middleware/auth.middleware.js";
import { validateJwtSecret } from "./utils/token.js";

import redis from "./config/redis.js";
import connectDB from "./config/db.js";
import initSocket from "./config/socket.js";

import Job from "./models/job.model.js";
import jobQueue from "./queues/job.queue.js";

import jobRoutes from "./routes/job.routes.js";
import historyRoutes from "./routes/history.routes.js";

import {
    startHistorySync
} from "./services/history.service.js";

import initQueueEvents from "./services/queueEvents.service.js";

const app = express();

if (process.env.TRUST_PROXY === "1") {
    app.set("trust proxy", 1);
}

app.use(helmet());
const PORT = process.env.PORT || 5000;

// HTTP server shared by Express and Socket.IO
const httpServer = createServer(app);

const io = initSocket(httpServer);

let queueEvents;
let historyTimer;
let shuttingDown = false;

app.use(cors({
    origin: [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        process.env.APP_ORIGIN
    ].filter(Boolean)
}));

app.use(express.json({ limit: "32kb" }));

app.use("/api/auth", authRoutes);

app.use("/api", requireAuth);

app.use("/api", rateLimit({

    windowMs: 60 * 1000,

    limit: 900,

    standardHeaders: true,

    legacyHeaders: false
}));
app.use("/api/jobs", jobRoutes);
app.use("/api/history", historyRoutes);
app.use("/api/workers", workerRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "TaskForge API is running"
    });
});

app.get("/api/health", async (req, res) => {

    const mongoConnected =
        mongoose.connection.readyState === 1;

    try {
        const redisStatus = await redis.ping();

        const healthy =
            redisStatus === "PONG" && mongoConnected;

        return res.status(healthy ? 200 : 503).json({
            status: healthy ? "healthy" : "unhealthy",
            server: "running",
            redis: redisStatus === "PONG"
                ? "connected"
                : "unexpected response",
            mongodb: mongoConnected
                ? "connected"
                : "disconnected",
            socketConnections: io.engine.clientsCount,
            timestamp: new Date().toISOString()
        });

    } catch (error) {

        return res.status(503).json({
            status: "unhealthy",
            server: "running",
            redis: "disconnected",
            mongodb: mongoConnected
                ? "connected"
                : "disconnected"
        });
    }
});

app.use("/api/jobs", jobRoutes);
app.use("/api/history", historyRoutes);

const startServer = async () => {
    try {
        validateJwtSecret();
        await connectDB();

        await Job.init();

        queueEvents = await initQueueEvents(io);

        historyTimer = startHistorySync();

        httpServer.listen(PORT, "0.0.0.0", () => {
            console.log(
                `TaskForge server running on port ${PORT}`
            );

            console.log("Socket.IO server is ready");
        });

    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        );

        process.exit(1);
    }
};

const shutdown = async () => {

    if (shuttingDown) return;

    shuttingDown = true;

    console.log("Shutting down backend...");

    clearInterval(historyTimer);

    try {
        await new Promise(resolve => io.close(resolve));

        if (queueEvents) {
            await queueEvents.close();
        }

        await jobQueue.close();
        await redis.quit();
        await mongoose.disconnect();

        process.exit(0);

    } catch (error) {
        console.error(error.message);
        process.exit(1);
    }
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
