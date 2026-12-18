
import express from "express";
import Job from "../models/job.model.js";

const router = express.Router();

// Historical dashboard statistics
router.get("/stats", async (req, res) => {
    try {
        const [completed, failed] = await Promise.all([
            Job.countDocuments({ status: "completed" }),
            Job.countDocuments({ status: "failed" })
        ]);

        const total = completed + failed;

        const successRate = total > 0
            ? Number(
                ((completed / total) * 100).toFixed(2)
            )
            : 0;

        const result = await Job.aggregate([
            {
                $match: {
                    status: "completed",
                    executionTime: { $type: "number" }
                }
            },
            {
                $group: {
                    _id: null,
                    avgExecutionTime: {
                        $avg: "$executionTime"
                    }
                }
            }
        ]);

        return res.json({
            success: true,
            total,
            completed,
            failed,
            successRate,
            avgExecutionTime:
                Math.round(result[0]?.avgExecutionTime ?? 0)
        });

    } catch (error) {
        console.error(error.message);

        return res.status(503).json({
            success: false,
            message: "Unable to fetch history statistics"
        });
    }
});

// Paginated job history
router.get("/", async (req, res) => {
    try {
        const page = Number(req.query.page ?? 1);
        const limit = Number(req.query.limit ?? 20);
        const status = req.query.status || "all";

        if (
            !Number.isInteger(page) ||
            page < 1 ||
            page > 10000 ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100 ||
            !["all", "completed", "failed"].includes(status)
        ) {
            return res.status(400).json({
                message: "Invalid query parameters"
            });
        }

        const filter = status === "all"
            ? {}
            : { status };

        const [jobs, total] = await Promise.all([
            Job.find(filter)
                .sort({ finishedAt: -1, _id: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            Job.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            total,
            page,
            totalPages: Math.ceil(total / limit),
            jobs
        });

    } catch (error) {
        console.error(error.message);

        return res.status(503).json({
            success: false,
            message: "Unable to fetch job history"
        });
    }
});

export default router;
