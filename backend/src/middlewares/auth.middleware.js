import httpStatus from "http-status";
import { User } from "../models/user.model.js";
import jwt from "jsonwebtoken";

const requireAuth = async (req, res, next) => {
    const token = req.cookies?.token;

    if (!token) {
        return res.status(httpStatus.UNAUTHORIZED).json({ message: "Unauthorized" });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallbacksecret");
        const user = await User.findById(decoded.id);

        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Unauthorized" });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(httpStatus.UNAUTHORIZED).json({ message: "Unauthorized / Session Expired" });
    }
};

export { requireAuth };
