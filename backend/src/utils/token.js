
import jwt from "jsonwebtoken";
import "dotenv/config";

const TOKEN_LIFETIME_SECONDS = 1800;

const getSecret = () => {

    const secret = process.env.JWT_SECRET;

    if (!secret || !/^[a-f0-9]{96}$/i.test(secret)) {
        throw new Error(
            "Configure a valid JWT_SECRET"
        );
    }

    return Buffer.from(secret, "hex");
};

export const validateJwtSecret = () => {
    getSecret();
};

export const generateToken = user => {

    return jwt.sign(

        {
            role: user.role
        },

        getSecret(),

        {
            algorithm: "HS256",
            subject: user._id.toString(),
            issuer: "taskforge",
            audience: "taskforge-dashboard",
            expiresIn: TOKEN_LIFETIME_SECONDS
        }
    );
};

export const verifyToken = token => {

    const payload = jwt.verify(
        token,
        getSecret(),
        {
            algorithms: ["HS256"],
            issuer: "taskforge",
            audience: "taskforge-dashboard"
        }
    );

    if (
        typeof payload !== "object" ||
        typeof payload.sub !== "string" ||
        payload.role !== "admin" ||
        typeof payload.exp !== "number"
    ) {
        throw new Error("Invalid token");
    }

    return payload;
};

export { TOKEN_LIFETIME_SECONDS };
