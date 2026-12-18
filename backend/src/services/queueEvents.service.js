
import { QueueEvents } from "bullmq";
import "dotenv/config";

const initQueueEvents = async (io) => {

    const queueEvents = new QueueEvents(
        "taskforge-jobs",
        {
            connection: {
                host: process.env.REDIS_HOST || "127.0.0.1",

                port: Number(
                    process.env.REDIS_PORT || 6379
                ),

                maxRetriesPerRequest: null
            }
        }
    );

    const events = [
        "added",
        "waiting",
        "active",
        "progress",
        "completed",
        "failed",
        "delayed",
        "stalled"
    ];

    for (const event of events) {

        queueEvents.on(event, (payload, streamId) => {

            const update = {
                event,
                jobId: payload.jobId,

                progress: event === "progress"
                    ? payload.data
                    : undefined,

                failedReason: payload.failedReason,

                streamId,

                timestamp: new Date().toISOString()
            };

            console.log(
                `[Queue Event] Job ${update.jobId}: ${event}`
            );

            io.emit("job:updated", update);
        });
    }

    queueEvents.on("error", (error) => {
        console.error(
            "QueueEvents error:",
            error.message
        );
    });

    await queueEvents.waitUntilReady();

    console.log("Queue event monitoring started");

    return queueEvents;
};

export default initQueueEvents;
