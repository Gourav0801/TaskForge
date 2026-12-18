
import { verifyToken } from "../utils/token.js";

export const requireAuth = (req, res, next) => {

    const authorization = req.headers.authorization;

    const [scheme, token] =
        authorization?.split(" ") || [];

    if (scheme !== "Bearer" || !token) {

        return res.status(401).json({
            success: false,
            message: "Authentication required"
        });
    }

    try {

        req.user = verifyToken(token);

        next();

    } catch (error) {

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};
