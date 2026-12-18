
import mongoose from "mongoose";
import "dotenv/config";

import connectDB from "../src/config/db.js";
import User from "../src/models/user.model.js";

import {
    hashPassword
} from "../src/utils/password.js";

const createAdmin = async () => {

    try {
        const email =
            process.env.TASKFORGE_ADMIN_EMAIL
                ?.trim()
                .toLowerCase();

        const password =
            process.env.TASKFORGE_ADMIN_PASSWORD;

        if (
            !email ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !password ||
            password.length < 15 ||
            password.length > 128
        ) {
            throw new Error(
                "Provide a valid email and a password of 15–128 characters"
            );
        }

        await connectDB();
        await User.init();

        const existingUser = await User.findOne({
            email
        });

        if (existingUser) {
            throw new Error("Account already exists");
        }

        await User.create({

            name: "TaskForge Admin",

            email,

            passwordHash:
                await hashPassword(password),

            role: "admin"
        });

        console.log(
            "Administrator account created successfully"
        );

    } catch (error) {

        console.error(error.message);

        process.exitCode = 1;

    } finally {

        await mongoose.disconnect();
    }
};

await createAdmin();
