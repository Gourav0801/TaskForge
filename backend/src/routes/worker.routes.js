
import express from "express";
import redis from "../config/redis.js";

const router = express.Router();

const OFFLINE_THRESHOLD = 20000;
const RETENTION_MS = 86400000;

router.get("/", async (req, res) => {

    try {

        const now = Date.now();

        const workerIds = await redis.zrange(
            "taskforge:workers",
            "+inf",
            now - RETENTION_MS,
            "BYSCORE",
            "REV",
            "LIMIT",
            0,
            200
        );

        const records = await Promise.all(
            workerIds.map(workerId =>
                redis.hgetall(
                    `taskforge:worker:${workerId}`
                )
            )
        );

        const workers = records

            .filter(record => record.workerId)

            .map(record => {

                const lastSeen = Number(record.lastSeen);

                const online =
                    now - lastSeen <= OFFLINE_THRESHOLD;

                const concurrency =
                    Number(record.concurrency);

                const activeJobs =
                    Number(record.activeJobs);

                return {
                    workerId: record.workerId,
                    hostname: record.hostname,
                    pid: Number(record.pid),

                    status: online
                        ? "online"
                        : "offline",

                    concurrency,

                    activeJobs: online
                        ? activeJobs
                        : null,

                    availableSlots: online
                        ? Math.max(
                            0,
                            concurrency - activeJobs
                        )
                        : 0,

                    startedAt: new Date(
                        Number(record.startedAt)
                    ).toISOString(),

                    lastSeen: new Date(
                        lastSeen
                    ).toISOString()
                };
            });

        const onlineWorkers = workers.filter(
            worker => worker.status === "online"
        );

        return res.json({

            success: true,

            totalWorkers: workers.length,

            onlineWorkers: onlineWorkers.length,

            offlineWorkers:
                workers.length - onlineWorkers.length,

            availableSlots: onlineWorkers.reduce(
                (sum, worker) =>
                    sum + worker.availableSlots,
                0
            ),

            workers
        });

    } catch (error) {

        console.error(
            "Worker monitoring failed:",
            error.message
        );

        return res.status(503).json({
            success: false,
            message: "Unable to fetch worker information"
        });
    }
});

export default router;
