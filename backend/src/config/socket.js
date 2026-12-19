
import { Server } from "socket.io";
import { verifyToken } from "../utils/token.js";

const initSocket = httpServer => {

    const allowedOrigins = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        process.env.APP_ORIGIN
    ].filter(Boolean);

    const io = new Server(httpServer, {

        cors: {
            origin: allowedOrigins,
            methods: ["GET", "POST"]
        },

        allowRequest: (req, callback) => {

            const origin = req.headers.origin;

            callback(
                null,
                !origin || allowedOrigins.includes(origin)
            );
        }
    });

    io.use((socket, next) => {

        try {

            const token = socket.handshake.auth.token;

            socket.data.user = verifyToken(token);

            next();

        } catch (error) {

            next(new Error("Unauthorized"));
        }
    });

    io.on("connection", socket => {

        console.log(
            `Authenticated socket: ${socket.id}`
        );

        const remainingTime = Math.max(
            0,
            socket.data.user.exp * 1000 - Date.now()
        );

        const expirationTimer = setTimeout(() => {
            socket.disconnect(true);
        }, remainingTime);

        socket.emit("connection:success", {
            message: "Connected to TaskForge",
            socketId: socket.id,
            timestamp: new Date().toISOString()
        });

        socket.on("disconnect", () => {

            clearTimeout(expirationTimer);

            console.log(
                `Client disconnected: ${socket.id}`
            );
        });
    });

    return io;
};

export default initSocket;
