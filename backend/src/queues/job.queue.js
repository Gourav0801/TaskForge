
import { Queue } from "bullmq";
import redis from "../config/redis.js";

const jobQueue = new Queue("taskforge-jobs", {
    connection: redis,

    defaultJobOptions: {
        priority: 5,
        attempts: 3,

        backoff: {
            type: "exponential",
            delay: 2000
        },

        removeOnComplete: {
            count: 1000
        },

        removeOnFail: {
            count: 1000
        }
    }
});

jobQueue.on("error", (error) => {
    console.error("Queue error:", error.message);
});

export default jobQueue;
