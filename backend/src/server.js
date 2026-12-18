
import express from "express";
import cors from "cors";
import "dotenv/config";
import redis from "./config/redis.js";
import jobRoutes from "./routes/job.routes.js";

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
    try {
        const redisStatus = await redis.ping();

        res.status(200).json({
            status: "healthy",
            server: "running",
            redis: redisStatus === "PONG" ? "connected" : "unexpected response",
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        res.status(503).json({
            status: "unhealthy",
            server: "running",
            redis: "disconnected"
        });
    }
});

app.use("/api/jobs", jobRoutes);

app.listen(PORT, "127.0.0.1", () => {
    console.log(`TaskForge server running on port ${PORT}`);
});
