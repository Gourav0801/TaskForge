
import express from "express";
import { rateLimit } from "express-rate-limit";

import User from "../models/user.model.js";

import {
    verifyPassword
} from "../utils/password.js";

import {
    generateToken,
    TOKEN_LIFETIME_SECONDS
} from "../utils/token.js";

const router = express.Router();

const loginLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 10,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many login attempts. Try again later."
    }
});

const dummyHash =
    `${"0".repeat(32)}:${"0".repeat(128)}`;

router.post("/login", loginLimiter, async (req, res) => {

    try {

        const { email, password } = req.body ?? {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            email.length > 254 ||
            password.length > 128 ||
            !email.trim() ||
            !password
        ) {

            return res.status(400).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        }).select("+passwordHash");

        const validPassword = await verifyPassword(
            password,
            user?.passwordHash || dummyHash
        );

        if (!user || !validPassword) {

            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = generateToken(user);

        res.set("Cache-Control", "no-store");

        return res.json({

            success: true,
            message: "Login successful",

            token,

            expiresIn: TOKEN_LIFETIME_SECONDS,

            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {

        console.error("Login failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to log in"
        });
    }
});

export default router;
