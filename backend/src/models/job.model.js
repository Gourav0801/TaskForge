
import mongoose from "mongoose";

const jobSchema = new mongoose.Schema({

    archiveKey: {
        type: String,
        required: true,
        unique: true
    },

    jobId: {
        type: String,
        required: true,
        index: true
    },

    name: {
        type: String,
        required: true
    },

    status: {
        type: String,
        enum: ["completed", "failed"],
        required: true,
        index: true
    },

    priority: {
        type: Number,
        default: 5
    },

    progress: {
        type: Number,
        default: 0
    },

    attemptsMade: {
        type: Number,
        default: 0
    },

    maxAttempts: {
        type: Number,
        default: 3
    },

    retryOf: {
        type: String,
        default: null
    },

    result: {
        type: mongoose.Schema.Types.Mixed,
        default: null
    },

    failedReason: {
        type: String,
        default: null
    },

    processedBy: {
        type: String,
        default: null
    },

    createdAt: {
        type: Date,
        required: true
    },

    processedAt: Date,

    finishedAt: Date,

    executionTime: Number,

    archivedAt: {
        type: Date,
        default: Date.now
    }

}, {
    versionKey: false
});

jobSchema.index({ finishedAt: -1 });

const Job = mongoose.model("Job", jobSchema);

export default Job;
