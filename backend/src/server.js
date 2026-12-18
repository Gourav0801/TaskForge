
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import "dotenv/config";

import redis from "./config/redis.js";
import connectDB from "./config/db.js";
import Job from "./models/job.model.js";

import jobRoutes from "./routes/job.routes.js";
import historyRoutes from "./routes/history.routes.js";

import { startHistorySync } from "./services/history.service.js";

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());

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
        await connectDB();

        await Job.init();

        startHistorySync();

        app.listen(PORT, "127.0.0.1", () => {
            console.log(
                `TaskForge server running on port ${PORT}`
            );
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
