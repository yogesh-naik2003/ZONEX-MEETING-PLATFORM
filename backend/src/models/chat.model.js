import mongoose, { Schema } from "mongoose";

const chatSchema = new Schema(
    {
        meetingCode: { type: String, required: true, index: true },
        sender: { type: String, required: true },
        data: { type: String, required: true },
        socketIdSender: { type: String, required: true },
        createdAt: { type: Date, default: Date.now, index: true }
    },
    {
        versionKey: false
    }
);

const ChatMessage = mongoose.model("ChatMessage", chatSchema);

export { ChatMessage };
