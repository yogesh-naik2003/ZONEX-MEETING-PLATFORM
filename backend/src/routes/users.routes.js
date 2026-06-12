import { Router } from "express";
import { addToHistory, changePassword, changeUsername, getProfile, getUserHistory, login, logout, register } from "../controllers/user.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";



const router = Router();

router.route("/login").post(login)
router.route("/register").post(register)
router.route("/profile").get(requireAuth, getProfile)
router.route("/change_password").post(requireAuth, changePassword)
router.route("/change_username").post(requireAuth, changeUsername)
router.route("/add_to_activity").post(requireAuth, addToHistory)
router.route("/get_all_activity").get(requireAuth, getUserHistory)
router.route("/logout").post(logout)

export default router;
