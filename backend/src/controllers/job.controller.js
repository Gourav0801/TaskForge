
import jobQueue from "../queues/job.queue.js";

const jobStates = [
    "waiting",
    "active",
    "completed",
    "failed",
    "delayed",
    "prioritized",
    "paused"
];

const formatJob = async (job) => {
    const status = await job.getState();

    return {
        jobId: job.id,
        name: job.name,
        data: job.data,
        status,
        priority: job.opts.priority ?? 0,
        progress: job.progress,
        attemptsMade: job.attemptsMade,
        maxAttempts: job.opts.attempts ?? 1,
        createdAt: new Date(job.timestamp).toISOString(),

        processedAt: job.processedOn
            ? new Date(job.processedOn).toISOString()
            : null,

        finishedAt: job.finishedOn
            ? new Date(job.finishedOn).toISOString()
            : null,

        result: status === "completed"
            ? job.returnvalue
            : null,

        failedReason: status === "failed"
            ? job.failedReason
            : null
    };
};

// Create or schedule a job
export const createJob = async (req, res) => {
    try {
        const {
            name,
            data = {},
            priority = 5,
            delay = 0
        } = req.body ?? {};

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.length > 100
        ) {
            return res.status(400).json({
                message: "A valid job name is required"
            });
        }

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data)
        ) {
            return res.status(400).json({
                message: "Data must be an object"
            });
        }

        if (![1, 5, 10].includes(priority)) {
            return res.status(400).json({
                message: "Priority must be 1, 5 or 10"
            });
        }

        if (
            !Number.isInteger(delay) ||
            delay < 0 ||
            delay > 604800000
        ) {
            return res.status(400).json({
                message: "Delay must be between 0 and 7 days in milliseconds"
            });
        }

        const job = await jobQueue.add(
            name.trim(),
            data,
            { priority, delay }
        );

        return res.status(202).json({
            success: true,
            message: "Job submitted successfully",
            jobId: job.id,
            name: job.name,
            priority,
            scheduledFor: new Date(
                job.timestamp + delay
            ).toISOString()
        });

    } catch (error) {
        console.error(error.message);

        return res.status(503).json({
            success: false,
            message: "Unable to create job"
        });
    }
};

// Get an individual job
export const getJobStatus = async (req, res) => {
    try {
        const job = await jobQueue.getJob(req.params.id);

        if (!job) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        return res.status(200).json({
            success: true,
            ...await formatJob(job)
        });

    } catch (error) {
        console.error(error.message);

        return res.status(503).json({
            message: "Unable to fetch job status"
        });
    }
};

// Get recent jobs
export const getAllJobs = async (req, res) => {
    try {
        const status = req.query.status || "all";

        if (
            status !== "all" &&
            !jobStates.includes(status)
        ) {
            return res.status(400).json({
                message: "Invalid job status"
            });
        }

        const states = status === "all"
            ? jobStates
            : [status];

        const jobs = await jobQueue.getJobs(
            states,
            0,
            99,
            false
        );

        const formattedJobs = await Promise.all(
            jobs.filter(Boolean).map(formatJob)
        );

        formattedJobs.sort(
            (a, b) =>
                new Date(b.createdAt) -
                new Date(a.createdAt)
        );

        return res.status(200).json({
            success: true,
            count: formattedJobs.length,
            jobs: formattedJobs
        });

    } catch (error) {
        console.error(error.message);

        return res.status(503).json({
            message: "Unable to fetch jobs"
        });
    }
};

// Get queue statistics
export const getJobStats = async (req, res) => {
    try {
        const counts = await jobQueue.getJobCounts(
            ...jobStates
        );

        const total = jobStates.reduce(
            (sum, state) => sum + (counts[state] || 0),
            0
        );

        return res.status(200).json({
            success: true,
            total,
            ...counts
        });

    } catch (error) {
        console.error(error.message);

        return res.status(503).json({
            message: "Unable to fetch statistics"
        });
    }
};

// Manually resubmit a failed job
export const retryJob = async (req, res) => {
    try {
        const job = await jobQueue.getJob(req.params.id);

        if (!job) {
            return res.status(404).json({
                message: "Job not found"
            });
        }

        const status = await job.getState();

        if (status !== "failed") {
            return res.status(409).json({
                message: "Only failed jobs can be retried"
            });
        }

        const newJob = await jobQueue.add(
            job.name,
            {
                ...job.data,
                retryOf: job.id
            },
            {
                priority: job.opts.priority || 5,
                delay: 0
            }
        );

        return res.status(202).json({
            success: true,
            message: "Failed job resubmitted",
            originalJobId: job.id,
            jobId: newJob.id
        });

    } catch (error) {
        console.error(error.message);

        return res.status(503).json({
            message: "Unable to retry job"
        });
    }
};
