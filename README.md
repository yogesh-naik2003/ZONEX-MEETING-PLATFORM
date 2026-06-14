# ZONEX Meeting Platform

ZONEX is a full-stack real-time meeting platform with video/audio calling, chat, screen sharing, whiteboard collaboration, breakout rooms, polls, waiting room approval, recording, meeting history, and scheduled meetings.

## Overview

- Frontend: React app in `frontend/my-app`
- Backend: Node.js + Express API in `backend`
- Realtime: Socket.IO and WebRTC
- Database: MongoDB with Mongoose

## Features

### Meeting experience

- Join meetings through a short meeting code or direct meeting URL
- Real-time audio and video conferencing
- Screen sharing
- Active speaker detection
- Meeting recording to local WebM download
- Host controls for muting, kicking, and disabling participant video
- Waiting room approval flow
- Locked room support

### Collaboration tools

- Real-time chat
- Emoji reactions
- Raise hand
- Shared whiteboard with multiple pages
- Breakout rooms
- Poll creation, voting, and ending for hosts

### User and account features

- Register and log in with JWT authentication
- Protected routes for meeting history and meeting room access
- View meeting history
- Change password
- Change username
- Logout

### Meeting management

- Generate and share meeting links
- Save meeting activity
- Fetch meeting chat history
- Schedule meetings
- View scheduled meetings
- Upload meeting files

## Tech Stack

### Backend

- Node.js
- Express 5
- MongoDB
- Mongoose
- Socket.IO
- JWT
- bcrypt
- multer
- helmet
- cors
- express-rate-limit
- cookie-parser
- zod

### Frontend

- React 19
- React Router
- Axios
- Socket.IO client
- MUI
- React Hook Form

## Project Structure

```text
backend/
  app.js
  .env.example
  package.json
  src/
    controllers/
    middlewares/
    models/
    routes/
    validators/

frontend/
  package.json
  my-app/
    public/
    src/
      App.js
      contexts/
      pages/
      styles/
      utils/
```

## Getting Started

### Prerequisites

- Node.js
- npm
- MongoDB Atlas or a local MongoDB instance
- A browser with WebRTC support

### Backend setup

```bash
cd backend
npm install
```

Create `backend/.env` from `backend/.env.example` and set:

```env
PORT=8000
NODE_ENV=development
MONGO_URL=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Run the backend:

```bash
npm run dev
```

### Frontend setup

```bash
cd frontend/my-app
npm install
npm start
```

## Available Scripts

### Backend

- `npm run dev` - start the API with nodemon
- `npm start` - start the API with node
- `npm run prod` - start the API with pm2

### Frontend

- `npm start` - run the React development server
- `npm run build` - create a production build
- `npm test` - run the test suite

## API Routes

Base path: `/api/v1/users`

### Authentication and profile

- `POST /register`
- `POST /login`
- `POST /logout`
- `GET /profile`
- `POST /change_password`
- `POST /change_username`

### Meeting history

- `POST /add_to_activity`
- `GET /get_all_activity`
- `DELETE /delete_from_activity/:id`

### Chat and files

- `GET /meeting_chat/:meetingCode`
- `POST /upload_file`

### Scheduling

- `POST /schedule_meeting`
- `GET /scheduled_meetings`

## Socket.IO Features

- WebRTC signaling
- Participant join and leave events
- Chat messages
- Emoji reactions
- Waiting room approval
- Room lock state
- Whiteboard sync
- Breakout room sync
- Raise hand events
- Poll events
- Host moderation events

## Notes

- The backend serves uploaded files from `/uploads`.
- CORS is configured for local development with `http://localhost:3000`.
- The current codebase already includes polls, recording, scheduling, and breakout room support.

## Author

- Yogesh Naik
- GitHub: [@yogesh-naik2003](https://github.com/yogesh-naik2003)

## License

ISC
