import express from "express";
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";

import mongoose from "mongoose";
import { connectToSocket } from "./src/controllers/socketManager.js";
import { existsSync } from "node:fs";

import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import userRoutes from "./src/routes/users.routes.js";

if (existsSync(".env") && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(".env");
}

// Ensure uploads directory exists
try { mkdirSync("uploads", { recursive: true }); } catch {}

const app = express();
const server = createServer(app);
connectToSocket(server);


app.set("port", (process.env.PORT || 8000))

app.use(helmet());
app.use(cors({ 
    origin: process.env.NODE_ENV === "production" ? (process.env.FRONTEND_URL || "https://zonex-meeting-platform-1.onrender.com") : "http://localhost:3000", 
    credentials: true 
}));
app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({ limit: "40kb", extended: true }));
app.use(cookieParser());

// Serve uploaded files as static assets
app.use("/uploads", helmet.crossOriginResourcePolicy({ policy: "cross-origin" }), express.static("uploads"));

app.use("/api/v1/users", userRoutes);

const start = async () => {
    const mongoUrl = process.env.MONGO_URL || process.env.MONGO_URI;

    if (!mongoUrl) {
        throw new Error("Missing MONGO_URL. Add it to backend/.env or set it in your shell before starting the backend.");
    }

    const connectionDb = await mongoose.connect(mongoUrl);

    console.log(`MONGO Connected DB HOst: ${connectionDb.connection.host}`)
    server.listen(app.get("port"), () => {
        console.log("LISTENIN ON PORT 8000")
    });



}



start().catch((error) => {
    console.error("Backend failed to start.");
    console.error(error.message);

    if (error.name === "MongooseServerSelectionError") {
        console.error("MongoDB Atlas rejected or could not reach the connection. Check that your current public IP is allowed in Atlas Network Access and that the MONGO_URL credentials are correct.");
    }

    process.exit(1);
});

