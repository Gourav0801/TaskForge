
import jobQueue from "../queues/job.queue.js";
import Job from "../models/job.model.js";

let isSyncing = false;

const PAGE_SIZE = 100;

export const syncJobHistory = async () => {
    if (isSyncing) return;

    isSyncing = true;

    try {
        for (const status of ["completed", "failed"]) {

            let start = 0;

            while (true) {
                const jobs = await jobQueue.getJobs(
                    [status],
                    start,
                    start + PAGE_SIZE - 1,
                    false
                );

                const operations = [];

                for (const job of jobs) {
                    if (!job) continue;

                    const currentState = await job.getState();

                    if (currentState !== status) continue;

                    const archiveKey =
                        `${jobQueue.name}-${job.id}-${job.timestamp}`;

                    operations.push({
                        updateOne: {
                            filter: { archiveKey },

                            update: {
                                $setOnInsert: {
                                    archiveKey,
                                    jobId: job.id,
                                    name: job.name,
                                    status,

                                    priority: job.opts.priority ?? 0,

                                    progress: Number(job.progress) || 0,

                                    attemptsMade: job.attemptsMade,

                                    maxAttempts: job.opts.attempts ?? 1,

                                    retryOf: job.data?.retryOf ?? null,

                                    result: status === "completed"
                                        ? job.returnvalue
                                        : null,

                                    failedReason: status === "failed"
                                        ? job.failedReason
                                        : null,

                                    processedBy:
                                        job.returnvalue?.processedBy ?? null,

                                    createdAt: new Date(job.timestamp),

                                    processedAt: job.processedOn
                                        ? new Date(job.processedOn)
                                        : null,

                                    finishedAt: job.finishedOn
                                        ? new Date(job.finishedOn)
                                        : null,

                                    executionTime:
                                        job.finishedOn && job.processedOn
                                            ? job.finishedOn - job.processedOn
                                            : null,

                                    archivedAt: new Date()
                                }
                            },

                            upsert: true
                        }
                    });
                }

                if (operations.length > 0) {
                    await Job.bulkWrite(operations, {
                        ordered: false
                    });
                }

                if (jobs.length < PAGE_SIZE) break;

                start += PAGE_SIZE;
            }
        }

    } catch (error) {
        console.error("History sync failed:", error.message);

    } finally {
        isSyncing = false;
    }
};

export const startHistorySync = () => {
    console.log("Job history synchronization started");

    void syncJobHistory();

    return setInterval(() => {
        void syncJobHistory();
    }, 10000);
};
