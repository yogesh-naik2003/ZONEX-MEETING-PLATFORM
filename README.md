# ZONEX-MEETING-PLATFORM

A comprehensive real-time video conferencing and collaboration platform built with modern web technologies. ZONEX enables seamless online meetings with advanced features like screen sharing, whiteboarding, breakout rooms, and file sharing.

## 🌟 Features

### Core Features
- **Real-time Video & Audio:** WebRTC-powered peer-to-peer video streaming with high-quality audio
- **User Authentication:** Secure registration and login with JWT tokens and bcrypt password hashing
- **Meeting Management:** Join meetings via unique room codes, save meeting history, and manage meeting records
- **Real-time Chat:** Instant messaging within meeting rooms with chat history persistence
- **File Upload & Sharing:** Upload and share files during meetings with secure URL generation

### Advanced Collaboration Features
- **Whiteboard:** Multi-page whiteboard (5 pages) with draw synchronization across all participants
- **Breakout Rooms:** Host can create and manage multiple breakout rooms for group discussions
- **Raise Hand:** Participants can raise hands to get the host's attention in organized meetings
- **Screen Sharing:** Share screens and whiteboard state with real-time synchronization
- **Meeting Controls:**
  - Lock/unlock meeting rooms
  - Lock/unlock whiteboard editing
  - Mute all participants
  - Restrict chat to host announcements only
  - Waiting room for guest approval before entry
  - Participant management (mute, kick, disable video)

### User Account Features
- **Profile Management:** View and manage user profile information
- **Change Password:** Update account password with current password verification
- **Change Username:** Modify username with duplicate checking
- **Meeting History:** View all participated meetings
- **User Logout:** Secure session termination

## 🛠️ Technologies Used

### Backend Stack
- **Runtime:** Node.js with ES modules
- **Framework:** Express.js (v5.2.1)
- **Database:** MongoDB with Mongoose ODM (v9.6.3)
- **Real-time Communication:** Socket.IO (v4.8.3)
- **Authentication:** 
  - JWT (JSON Web Tokens) for session management
  - bcrypt for password hashing
- **Security:** 
  - Helmet for HTTP headers security
  - CORS for cross-origin requests
  - Rate limiting with express-rate-limit
- **File Upload:** Multer (v2.1.1) for file handling
- **Validation:** Zod for schema validation
- **Utilities:**
  - cookie-parser for cookie handling
  - http-status for HTTP status codes

### Socket.IO Events
Real-time communication between clients and server using the following events:

**Connection Management:**
- `connection` - Client connects to Socket.IO server
- `disconnect` - Client disconnects, triggers cleanup and host promotion if needed

**Video Call Management:**
- `join-call` - User joins a meeting room with display name
- `signal` - WebRTC signaling (offers, answers, ICE candidates)
- `user-joined` - Notifies others when a user joins
- `user-left` - Notifies others when a user leaves

**Chat & Messaging:**
- `chat-message` - Send and receive text messages in meetings
- `send-emoji` - Share emoji reactions
- `receive-emoji` - Receive emoji reactions from others

**Host Controls:**
- `mute-all` - Host command to mute all participants
- `mute-participant` - Mute specific participant
- `kick-participant` - Remove participant from meeting
- `disable-video-participant` - Force disable video for a participant
- `force-mute` - Force mute received by participant
- `participant-kicked` - Notification of being kicked

**Waiting Room:**
- `toggle-waiting-room` - Enable/disable waiting room
- `pending-guest` - Notify host of waiting guest
- `approve-guest` - Host approves guest entry
- `reject-guest` - Host rejects guest entry
- `waiting-room` - Guest enters waiting room
- `waiting-approved` - Guest approved to join
- `waiting-rejected` - Guest rejected entry

**Room Settings:**
- `toggle-lock-room` - Lock/unlock meeting room
- `lock-state-changed` - Room lock state notification
- `room-settings-sync` - Sync room settings to new joiners

**Raise Hand Feature:**
- `raise-hand` - User raises hand
- `lower-hand` - User lowers hand
- `lower-hand-for` - Host lowers specific user's hand
- `hand-raised` - Broadcast hand raise
- `hand-lowered` - Broadcast hand lower
- `raised-hands-sync` - Sync raised hands to new joiners

**Whiteboard:**
- `whiteboard-draw` - Send drawing data
- `whiteboard-clear` - Clear whiteboard page
- `whiteboard-change-page` - Switch whiteboard page
- `whiteboard-toggle-share` - Toggle whiteboard sharing
- `whiteboard-lock-state` - Lock/unlock whiteboard editing
- `whiteboard-history` - Sync whiteboard state to joiners

**Chat Restrictions:**
- `toggle-chat-announcements` - Restrict chat to announcements only
- `chat-announcements-state` - Broadcast chat restriction state

**Breakout Rooms:**
- `create-breakout-rooms` - Host creates breakout rooms
- `breakout-assigned` - Assign participant to breakout room
- `breakout-message` - Messages within breakout rooms
- `breakout-rooms-started` - Notify all of breakout room creation
- `end-breakout-rooms` - Host ends all breakout rooms
- `breakout-rooms-ended` - Notify all breakout rooms ended

**Room Role Management:**
- `room-role` - Assign host or guest role
- `join-error-locked` - Error when joining locked room

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher recommended)
- npm or yarn package manager
- MongoDB Atlas account or local MongoDB instance
- Modern web browser with WebRTC support

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yogesh-naik2003/ZONEX-MEETING-PLATFORM.git
   cd ZONEX-MEETING-PLATFORM
   ```

2. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

3. **Install dependencies:**
   ```bash
   npm install
   # or
   yarn install
   ```

### Configuration

1. **Create environment variables file:**
   Create a `.env` file in the `backend` directory with the following variables:

   ```env
   # Server Configuration
   PORT=8000
   NODE_ENV=development

   # Database
   MONGO_URL=mongodb+srv://username:password@cluster.mongodb.net/zonex?retryWrites=true&w=majority
   # OR
   MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/zonex?retryWrites=true&w=majority

   # Authentication
   JWT_SECRET=your-secret-key-for-jwt

   # CORS Configuration (for production)
   # Uncomment and update in app.js for production
   # FRONTEND_URL=https://yourfrontend.com
   ```

2. **Important Notes:**
   - Use `MONGO_URL` or `MONGO_URI` (either works, app checks both)
   - Set `JWT_SECRET` for production environments
   - For development, CORS is set to `http://localhost:3000`
   - For production, update CORS origin in `app.js` line 32

### Running the Application

1. **Development mode (with auto-reload):**
   ```bash
   npm run dev
   ```

2. **Production mode:**
   ```bash
   npm start
   ```

3. **Using PM2 for process management:**
   ```bash
   npm run prod
   ```

Expected console output on successful start:
```
MONGO Connected DB Host: cluster.mongodb.net
LISTENING ON PORT 8000
```

## 📡 API Endpoints

All API endpoints are prefixed with `/api/v1/users`.

### Authentication Endpoints

| Method | Endpoint | Description | Request Body | Response |
|--------|----------|-------------|--------------|----------|
| `POST` | `/register` | Register a new user | `{ "name": "John Doe", "username": "johndoe", "password": "password123" }` | `{ "message": "User Registered" }` |
| `POST` | `/login` | User login | `{ "username": "johndoe", "password": "password123" }` | `{ "message": "Logged in successfully", "token": "jwt_token" }` |
| `POST` | `/logout` | User logout | - | `{ "message": "Logged out" }` |

### User Profile Endpoints

| Method | Endpoint | Description | Request Body | Response | Auth Required |
|--------|----------|-------------|--------------|----------|---|
| `GET` | `/profile` | Get user profile | - | `{ "name": "...", "username": "..." }` | ✅ JWT |
| `POST` | `/change-password` | Change user password | `{ "currentPassword": "...", "newPassword": "..." }` | `{ "message": "Password changed successfully" }` | ✅ JWT |
| `POST` | `/change-username` | Change username | `{ "currentPassword": "...", "newUsername": "..." }` | `{ "message": "Username changed successfully", "username": "..." }` | ✅ JWT |

### Meeting History Endpoints

| Method | Endpoint | Description | Request Body | Response | Auth Required |
|--------|----------|-------------|--------------|----------|---|
| `POST` | `/add_to_activity` | Add meeting to history | `{ "meeting_code": "ROOM123" }` | `{ "message": "Added code to history" }` | ✅ JWT |
| `GET` | `/get_all_activity` | Get all meeting history | - | `[ { "user_id": "...", "meetingCode": "..." } ]` | ✅ JWT |
| `DELETE` | `/delete-from-history/:id` | Delete meeting from history | - | `{ "message": "Meeting history deleted successfully" }` | ✅ JWT |

### Chat Endpoints

| Method | Endpoint | Description | Response | Auth Required |
|--------|----------|-------------|----------|---|
| `GET` | `/meeting-chat/:meetingCode` | Get chat history for meeting | `[ { "sender": "...", "data": "...", "createdAt": "..." } ]` | ✅ JWT |

### File Upload Endpoints

| Method | Endpoint | Description | Request | Response | Auth Required |
|--------|----------|-------------|---------|----------|---|
| `POST` | `/upload` | Upload file during meeting | FormData with file | `{ "message": "File uploaded successfully.", "url": "...", "filename": "...", "mimetype": "...", "size": ... }` | ✅ JWT |

## 📁 Project Structure

```
backend/
├── app.js                          # Main application entry point
├── package.json                    # Dependencies and scripts
├── .env                           # Environment variables (not in repo)
├── uploads/                       # Directory for uploaded files
└── src/
    ├── controllers/
    │   ├── user.controller.js     # User authentication and profile management
    │   │   - login(), register()
    │   │   - getProfile(), changePassword(), changeUsername()
    │   │   - getUserHistory(), addToHistory(), deleteFromHistory()
    │   │   - getMeetingChat(), uploadFile()
    │   │
    │   └── socketManager.js       # Socket.IO event handling and room management
    │       - Real-time communication
    │       - Room state management
    │       - Whiteboard synchronization
    │       - Breakout room management
    │       - Participant management
    │
    ├── models/
    │   ├── user.model.js          # User schema and model
    │   ├── meeting.model.js       # Meeting history schema
    │   └── chat.model.js          # Chat message schema
    │
    ├── routes/
    │   └── users.routes.js        # User API routes with middleware
    │
    ├── middleware/
    │   └── auth.middleware.js     # JWT authentication middleware
    │
    └── utils/
        └── (utility functions if any)
```

## 🔒 Security Features

- **Password Security:** Bcrypt hashing with salt rounds for secure password storage
- **JWT Authentication:** Token-based authentication for API requests
- **CORS Protection:** Configured to allow only specific origins
- **Helmet Middleware:** Sets security HTTP headers
- **Cookie Security:** HttpOnly cookies to prevent XSS attacks
- **Rate Limiting:** Limits API requests to prevent abuse
- **Input Validation:** Zod schema validation for request bodies
- **File Upload Security:** Multer integration with file size limits (40kb)

## 📊 Database Schema

### User Model
```javascript
{
  name: String (required),
  username: String (required, unique),
  password: String (required, hashed with bcrypt)
}
```

### Meeting Model
```javascript
{
  user_id: String,
  meetingCode: String,
  createdAt: Date (auto)
}
```

### ChatMessage Model
```javascript
{
  meetingCode: String,
  sender: String,
  data: String,
  socketIdSender: String,
  createdAt: Date (auto)
}
```

## 🚦 Connection Flow

1. **User Registration/Login:**
   - User registers with name, username, password
   - Password hashed with bcrypt before storage
   - JWT token generated on successful login

2. **Joining a Meeting:**
   - User sends `join-call` event with room code and display name
   - Server checks if room exists, creates if needed
   - First user becomes host, subsequent users become guests
   - Waiting room applies if enabled

3. **Real-time Communication:**
   - WebRTC signaling via `signal` event for peer connections
   - Messages, emoji, whiteboard updates via Socket.IO
   - All state changes synchronized to participants

4. **User Disconnect:**
   - Server removes user from connections
   - If host disconnects, next user promoted to host
   - All participants notified of disconnection

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the ISC License - see the LICENSE file for details.

## 👨‍💻 Author

**Yogesh Naik**
- GitHub: [@yogesh-naik2003](https://github.com/yogesh-naik2003)

## 🆘 Support

For issues, questions, or feature requests, please open an issue on GitHub or contact the development team.

## 🗺️ Roadmap

- [ ] Screen sharing implementation
- [ ] Recording meetings
- [ ] Meeting scheduling and calendar integration
- [ ] Polls and surveys during meetings
- [ ] Language translation for real-time chat
- [ ] Mobile app support
- [ ] Meeting transcription with AI
- [ ] Enhanced analytics and reporting
