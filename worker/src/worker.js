import { Worker, UnrecoverableError } from "bullmq";
import Redis from "ioredis";
import os from "node:os";
import "dotenv/config";

const workerId = `${os.hostname()}-${process.pid}`;

const connection = new Redis({
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT || 6379),
    maxRetriesPerRequest: null
});

const sleep = (ms) => new Promise(
    (resolve) => setTimeout(resolve, ms)
);

const worker = new Worker(
    "taskforge-jobs",

    async (job) => {
        const attempt = job.attemptsMade + 1;
        const durationMs = job.data.durationMs ?? 5000;
        const failUntil = job.data.failUntil ?? 0;

        if (
            !Number.isInteger(durationMs) ||
            durationMs < 1000 ||
            durationMs > 60000 ||
            !Number.isInteger(failUntil) ||
            failUntil < 0 ||
            failUntil > 3
        ) {
            throw new UnrecoverableError(
                "Invalid simulation parameters"
            );
        }

        console.log(
            `[${workerId}] Processing job ${job.id}, attempt ${attempt}`
        );

        await job.updateProgress(0);

        // Simulate a temporary failure
        if (job.attemptsMade < failUntil) {
            await sleep(1000);

            throw new Error(
                `Simulated failure on attempt ${attempt}`
            );
        }

        // Simulate job execution
        for (
            let progress = 20;
            progress <= 100;
            progress += 20
        ) {
            await sleep(durationMs / 5);
            await job.updateProgress(progress);

            console.log(
                `[${workerId}] Job ${job.id}: ${progress}%`
            );
        }

        return {
            message: "Job executed successfully",
            processedBy: workerId,
            attempt: attempt,
            completedAt: new Date().toISOString()
        };
    },

    {
        connection,
        concurrency: 2,
        lockDuration: 30000,
        stalledInterval: 15000,
        maxStalledCount: 1
    }
);

worker.on("ready", () => {
    console.log(`Worker ${workerId} is ready`);
    console.log(`Process ID: ${process.pid}`);
});

worker.on("completed", (job) => {
    console.log(
        `[${workerId}] Job ${job.id} completed`
    );
});

worker.on("failed", (job, error) => {
    console.error(
        `[${workerId}] Job ${job?.id} failed: ${error.message}`
    );
});

worker.on("stalled", (jobId) => {
    console.warn(`Stalled job detected: ${jobId}`);
});

worker.on("error", (error) => {
    console.error("Worker error:", error.message);
});

let shuttingDown = false;

const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`Shutting down worker ${workerId}`);

    await worker.close();
    await connection.quit();

    process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
