import { z } from "zod";

const registerSchema = z.object({
    name: z.string().trim().min(1, "Name is required"),
    username: z.string().trim().min(3, "Username must be at least 3 characters").regex(/^[A-Za-z0-9_-]+$/, "Username can only contain letters, numbers, hyphens, and underscores"),
    password: z.string().min(6, "Password must be at least 6 characters")
});

const loginSchema = z.object({
    username: z.string().trim().min(1, "Username is required"),
    password: z.string().min(1, "Password is required")
});

const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(6, "New password must be at least 6 characters")
});

const changeUsernameSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newUsername: z.string().trim().min(3, "Username must be at least 3 characters").regex(/^[A-Za-z0-9_-]+$/, "Username can only contain letters, numbers, hyphens, and underscores")
});

export { registerSchema, loginSchema, changePasswordSchema, changeUsernameSchema };
