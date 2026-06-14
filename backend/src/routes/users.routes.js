import { Router } from "express";
import multer from "multer";
import path from "path";
import { addToHistory, changePassword, changeUsername, getProfile, getUserHistory, login, logout, register, getMeetingChat, deleteFromHistory, uploadFile, scheduleMeeting, getScheduledMeetings } from "../controllers/user.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/zod.middleware.js";
import { registerSchema, loginSchema, changePasswordSchema, changeUsernameSchema } from "../validators/user.validation.js";

const router = Router();

// Multer config: store files on disk with timestamped unique names
const storage = multer.diskStorage({
    destination: "uploads/",
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        const base = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9]/g, "_").slice(0, 40);
        cb(null, `${Date.now()}_${base}${ext}`);
    }
});
const upload = multer({
    storage,
    limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max
});

router.route("/login").post(validate(loginSchema), login);
router.route("/register").post(validate(registerSchema), register);
router.route("/profile").get(requireAuth, getProfile);
router.route("/change_password").post(requireAuth, validate(changePasswordSchema), changePassword);
router.route("/change_username").post(requireAuth, validate(changeUsernameSchema), changeUsername);
router.route("/add_to_activity").post(requireAuth, addToHistory);
router.route("/get_all_activity").get(requireAuth, getUserHistory);
router.route("/delete_from_activity/:id").delete(requireAuth, deleteFromHistory);
router.route("/meeting_chat/:meetingCode").get(getMeetingChat);
router.route("/upload_file").post(upload.single("file"), uploadFile);
router.route("/schedule_meeting").post(requireAuth, scheduleMeeting);
router.route("/scheduled_meetings").get(requireAuth, getScheduledMeetings);
router.route("/logout").post(logout);

export default router;

