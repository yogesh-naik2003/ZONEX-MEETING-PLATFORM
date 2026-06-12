import httpStatus from "http-status";
import { User } from "../models/user.model.js";
import bcrypt, { hash } from "bcrypt"

import crypto from "crypto"
import { Meeting } from "../models/meeting.model.js";
const login = async (req, res) => {

    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: "Please Provide" })
    }

    try {
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "User Not Found" })
        }


        let isPasswordCorrect = await bcrypt.compare(password, user.password)

        if (isPasswordCorrect) {
            let token = crypto.randomBytes(20).toString("hex");

            user.token = token;
            await user.save();
            
            return res.cookie("token", token, {
                httpOnly: true, // Prevents JavaScript from reading the cookie
                secure: process.env.NODE_ENV === "production", // Only send over HTTPS in production
                maxAge: 24 * 60 * 60 * 1000
            }).status(httpStatus.OK).json({ message: "Logged in successfully", token: token });
        } else {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid Username or password" })
        }

    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` })
    }
}


const register = async (req, res) => {
    const { name, username, password } = req.body;


    try {
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(httpStatus.FOUND).json({ message: "User already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = new User({
            name: name,
            username: username,
            password: hashedPassword
        });

        await newUser.save();

        res.status(httpStatus.CREATED).json({ message: "User Registered" })

    } catch (e) {
        res.json({ message: `Something went wrong ${e}` })
    }

}


const getUserHistory = async (req, res) => {
    try {
        const meetings = await Meeting.find({ user_id: req.user.username })
        res.json(meetings)
    } catch (e) {
        res.json({ message: `Something went wrong ${e}` })
    }
}

const addToHistory = async (req, res) => {
    const { meeting_code } = req.body;

    try {
        const newMeeting = new Meeting({
            user_id: req.user.username,
            meetingCode: meeting_code
        })

        await newMeeting.save();

        res.status(httpStatus.CREATED).json({ message: "Added code to history" })
    } catch (e) {
        res.json({ message: `Something went wrong ${e}` })
    }
}

const getProfile = async (req, res) => {
    try {
        return res.status(httpStatus.OK).json({
            name: req.user.name,
            username: req.user.username
        });
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Current password and new password are required" });
    }

    if (newPassword.length < 6) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "New password must be at least 6 characters" });
    }

    try {
        const isPasswordCorrect = await bcrypt.compare(currentPassword, req.user.password);

        if (!isPasswordCorrect) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Current password is incorrect" });
        }

        req.user.password = await bcrypt.hash(newPassword, 10);
        await req.user.save();

        return res.status(httpStatus.OK).json({ message: "Password changed successfully" });
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const changeUsername = async (req, res) => {
    const { currentPassword, newUsername } = req.body;

    if (!currentPassword || !newUsername) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Current password and new username are required" });
    }

    const cleanedUsername = newUsername.trim();

    if (cleanedUsername.length < 3) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Username must be at least 3 characters" });
    }

    try {
        const isPasswordCorrect = await bcrypt.compare(currentPassword, req.user.password);
        if (!isPasswordCorrect) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Current password is incorrect" });
        }

        const existingUser = await User.findOne({ username: cleanedUsername });
        if (existingUser && existingUser._id.toString() !== req.user._id.toString()) {
            return res.status(httpStatus.CONFLICT).json({ message: "Username already exists" });
        }

        const previousUsername = req.user.username;
        req.user.username = cleanedUsername;
        await req.user.save();

        await Meeting.updateMany(
            { user_id: previousUsername },
            { $set: { user_id: cleanedUsername } }
        );

        return res.status(httpStatus.OK).json({
            message: "Username changed successfully",
            username: cleanedUsername
        });
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const logout = async (req, res) => {
    try {
        res.clearCookie("token");
        res.status(httpStatus.OK).json({ message: "Logged out" });
    } catch (e) {
        res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

export { login, register, getUserHistory, addToHistory, getProfile, changePassword, changeUsername, logout }
