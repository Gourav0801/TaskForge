
import express from "express";

import {
    createJob,
    getJobStatus,
    getAllJobs,
    getJobStats,
    retryJob
} from "../controllers/job.controller.js";

const router = express.Router();

router.post("/", createJob);

router.get("/", getAllJobs);

router.get("/stats", getJobStats);

router.get("/:id", getJobStatus);

router.post("/:id/retry", retryJob);

export default router;
