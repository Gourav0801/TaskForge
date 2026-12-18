
import { io } from "socket.io-client";

const socket = io("http://127.0.0.1:5000");

socket.on("connect", () => {
    console.log("Socket connected:", socket.id);
});

socket.on("connection:success", (data) => {
    console.log("Server message:", data.message);
});

socket.on("job:updated", (data) => {

    console.log(
        `Job ${data.jobId} | Event: ${data.event}`
    );

    if (data.progress !== undefined) {
        console.log(`Progress: ${data.progress}%`);
    }

    if (data.failedReason) {
        console.log(`Reason: ${data.failedReason}`);
    }
});

socket.on("disconnect", (reason) => {
    console.log("Disconnected:", reason);
});

socket.on("connect_error", (error) => {
    console.error("Message:", error.message);
    console.error("Description:", error.description);
    console.error("Context:", error.context);
});

process.on("SIGINT", () => {
    socket.disconnect();
    process.exit(0);
});
