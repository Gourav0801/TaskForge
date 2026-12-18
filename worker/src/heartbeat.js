
const HEARTBEAT_INTERVAL = 5000;
const RETENTION_SECONDS = 86400;

export const startHeartbeat = ({
    connection,
    workerId,
    hostname,
    concurrency,
    activeJobs
}) => {

    const workerKey = `taskforge:worker:${workerId}`;
    const registryKey = "taskforge:workers";

    const startedAt = Date.now();

    let sending = false;

    const sendHeartbeat = async () => {

        if (
            sending ||
            connection.status !== "ready"
        ) {
            return;
        }

        sending = true;

        try {
            const now = Date.now();

            const result = await connection
                .multi()

                .hset(workerKey, {
                    workerId,
                    hostname,
                    pid: process.pid,
                    concurrency,
                    activeJobs: activeJobs.size,
                    startedAt,
                    lastSeen: now
                })

                .expire(workerKey, RETENTION_SECONDS)

                .zadd(registryKey, now, workerId)

                .zremrangebyscore(
                    registryKey,
                    "-inf",
                    now - RETENTION_SECONDS * 1000
                )

                .exec();

            for (const [error] of result || []) {
                if (error) throw error;
            }

        } catch (error) {

            console.error(
                "Heartbeat failed:",
                error.message
            );

        } finally {
            sending = false;
        }
    };

    void sendHeartbeat();

    const timer = setInterval(
        sendHeartbeat,
        HEARTBEAT_INTERVAL
    );

    return () => clearInterval(timer);
};
