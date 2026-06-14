import httpStatus from "http-status";
import { User } from "../models/user.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Meeting } from "../models/meeting.model.js";
import { ChatMessage } from "../models/chat.model.js";
import { ScheduledMeeting } from "../models/scheduledMeeting.model.js";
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
            let token = jwt.sign({ id: user._id }, process.env.JWT_SECRET || "fallbacksecret", { expiresIn: "1d" });
            
            return res.cookie("token", token, {
                httpOnly: true, // Prevents JavaScript from reading the cookie
                secure: process.env.NODE_ENV === "production", // Only send over HTTPS in production
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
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
        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
        });
        res.status(httpStatus.OK).json({ message: "Logged out" });
    } catch (e) {
        res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const getMeetingChat = async (req, res) => {
    const { meetingCode } = req.params;
    try {
        const messages = await ChatMessage.find({ meetingCode })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();
        
        return res.status(httpStatus.OK).json(messages.reverse());
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const deleteFromHistory = async (req, res) => {
    const { id } = req.params;

    try {
        const deletedMeeting = await Meeting.findOneAndDelete({ _id: id, user_id: req.user.username });
        
        if (!deletedMeeting) {
            return res.status(httpStatus.NOT_FOUND).json({ message: "Meeting history not found" });
        }

        return res.status(httpStatus.OK).json({ message: "Meeting history deleted successfully" });
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const uploadFile = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "No file uploaded." });
        }

        const protocol = req.protocol;
        const host = req.get("host");
        const fileUrl = `${protocol}://${host}/uploads/${req.file.filename}`;

        return res.status(httpStatus.OK).json({
            message: "File uploaded successfully.",
            url: fileUrl,
            filename: req.file.originalname,
            mimetype: req.file.mimetype,
            size: req.file.size
        });
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const scheduleMeeting = async (req, res) => {
    const { title, description, date, meetingCode } = req.body;
    if (!title || !date || !meetingCode) {
        return res.status(httpStatus.BAD_REQUEST).json({ message: "Title, date, and meetingCode are required" });
    }
    try {
        const newMeeting = new ScheduledMeeting({
            user_id: req.user.username,
            title,
            description,
            date,
            meetingCode
        });
        await newMeeting.save();
        return res.status(httpStatus.CREATED).json({ message: "Meeting scheduled successfully", meeting: newMeeting });
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

const getScheduledMeetings = async (req, res) => {
    try {
        const meetings = await ScheduledMeeting.find({ user_id: req.user.username }).sort({ date: 1 });
        return res.status(httpStatus.OK).json(meetings);
    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
}

export { login, register, getUserHistory, addToHistory, getProfile, changePassword, changeUsername, logout, getMeetingChat, deleteFromHistory, uploadFile, scheduleMeeting, getScheduledMeetings }

