import mongoose, { Schema } from "mongoose";

const scheduledMeetingSchema = new Schema(
    {
        user_id: { type: String, required: true },
        title: { type: String, required: true },
        description: { type: String, default: "" },
        date: { type: Date, required: true },
        meetingCode: { type: String, required: true }
    },
    { timestamps: true }
);

const ScheduledMeeting = mongoose.model("ScheduledMeeting", scheduledMeetingSchema);

export { ScheduledMeeting };
