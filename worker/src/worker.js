import { Worker, UnrecoverableError } from "bullmq";
import Redis from "ioredis";
import os from "node:os";
import { randomUUID } from "node:crypto";
import "dotenv/config";

import { startHeartbeat } from "./heartbeat.js";
import { executeHandler } from "./job.handlers.js";

import {
  connectResults,
  findResult,
  saveResult,
  closeResults,
} from "./result.store.js";

const hostname = os.hostname();

const workerId =
  `${hostname}-${process.pid}-${randomUUID().slice(0, 8)}`;

const concurrency = 2;
const activeJobs = new Set();

await connectResults();

const connection = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT || 6379),
  maxRetriesPerRequest: null,
});

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Existing simulation mode

const processSimulation = async (job) => {
  const attempt = job.attemptsMade + 1;
  const durationMs = job.data.durationMs ?? 5000;
  const failUntil = job.data.failUntil ?? 0;

  if (
    !Number.isInteger(durationMs) ||
    durationMs < 1000 ||
    durationMs > 60000
  ) {
    throw new UnrecoverableError(
      "Invalid job duration"
    );
  }

  if (
    !Number.isInteger(failUntil) ||
    failUntil < 0 ||
    failUntil > 3
  ) {
    throw new UnrecoverableError(
      "Invalid failUntil value"
    );
  }

  await job.updateProgress(0);

  if (job.attemptsMade < failUntil) {
    await sleep(1000);

    throw new Error(
      `Simulated failure on attempt ${attempt}`
    );
  }

  for (
    let progress = 20;
    progress <= 100;
    progress += 20
  ) {
    await sleep(durationMs / 5);

    await job.updateProgress(progress);

    console.log(
      `Job ${job.id}: ${progress}% completed`
    );
  }

  return {
    message: "Job executed successfully",
    processedBy: workerId,
    attempt,
    completedAt: new Date().toISOString(),
  };
};

// Real job execution

const processRealJob = async (job, taskType) => {
  const payload = job.data.payload ?? {};

  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    throw new UnrecoverableError(
      "Payload must be an object"
    );
  }

  const key =
    `taskforge-jobs-${job.id}-${job.timestamp}`;

  // Check whether this job was already executed

  const existing = await findResult(key);

  if (existing) {
    console.log(
      `Job ${job.id}: Reusing saved result`
    );

    await job.updateProgress(100);

    return {
      ...existing.result,
      reusedResult: true,
      replayedBy: workerId,
    };
  }

  await job.updateProgress(0);

  const output = executeHandler(taskType, payload);

  await job.updateProgress(50);

  const result = {
    jobId: String(job.id),
    taskType,
    output,
    processedBy: workerId,
    attempt: job.attemptsMade + 1,
    completedAt: new Date().toISOString(),
  };

  const saved = await saveResult(key, result);

  // Simulate failure after MongoDB saves the result

  if (
    payload.failAfterCommit === true &&
    job.attemptsMade === 0 &&
    !saved.reusedResult
  ) {
    throw new Error(
      "Simulated failure after saving result"
    );
  }

  await job.updateProgress(100);

  return {
    ...saved.result,
    reusedResult: saved.reusedResult,
  };
};

// Main job processor

const processJob = async (job) => {
  const taskType =
    job.data.taskType ?? "simulation";

  console.log(
    `Processing job ${job.id}: ${taskType}`
  );

  if (taskType === "simulation") {
    return processSimulation(job);
  }

  return processRealJob(job, taskType);
};

const worker = new Worker(
  "taskforge-jobs",

  async (job) => {
    activeJobs.add(job.id);

    try {
      return await processJob(job);
    } finally {
      activeJobs.delete(job.id);
    }
  },

  {
    connection,
    concurrency,
    lockDuration: 30000,
    stalledInterval: 15000,
    maxStalledCount: 1,
  }
);

// Worker heartbeat

let stopHeartbeat = () => {};
let heartbeatStarted = false;

worker.on("ready", () => {
  console.log(`Worker ${workerId} is ready`);
  console.log(`Process ID: ${process.pid}`);

  if (!heartbeatStarted) {
    heartbeatStarted = true;

    stopHeartbeat = startHeartbeat({
      connection,
      workerId,
      hostname,
      concurrency,
      activeJobs,
    });

    console.log("Worker heartbeat started");
  }
});

// Worker events

worker.on("completed", (job) => {
  console.log(`Job ${job.id} completed`);
});

worker.on("failed", (job, error) => {
  console.error(
    `Job ${job?.id} failed: ${error.message}`
  );
});

worker.on("stalled", (jobId) => {
  console.log(`Job ${jobId} stalled`);
});

worker.on("error", (error) => {
  console.error("Worker error:", error);
});

// Graceful shutdown

let shuttingDown = false;

const shutdown = async () => {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log("Shutting down worker...");

  await worker.close();

  stopHeartbeat();

  await connection.quit();
  await closeResults();

  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);