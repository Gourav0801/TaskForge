
import mongoose from "mongoose";
import "dotenv/config";

const connectDB = async () => {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is not configured");
    }

    await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 5000
    });

    console.log("MongoDB connected successfully");
};

export default connectDB;
