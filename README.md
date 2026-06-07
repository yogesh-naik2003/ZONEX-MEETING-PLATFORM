# ZONEX-MEETING-PLATFORM

## Overview

ZONEX-MEETING-PLATFORM is a robust backend solution for a real-time video streaming and meeting application. It provides user authentication, manages meeting history, and facilitates real-time communication through WebSockets (Socket.IO) for features like joining calls, signaling, and chat.

## Features

-   **User Authentication:** Secure user registration and login using `bcrypt` for password hashing and `crypto` for session token generation.
-   **Meeting History:** Users can add meeting codes to their history and retrieve a list of all meetings they've participated in.
-   **Real-time Communication:** Powered by Socket.IO, enabling:
    -   Joining and leaving video calls.
    -   WebRTC signaling for peer-to-peer connections.
    -   Real-time chat messaging within meeting rooms.
    -   User join/leave notifications.
-   **RESTful API:** Express.js based API for user management and meeting history.
-   **Database Integration:** Uses MongoDB (via Mongoose) for persistent storage of user data and meeting records.
-   **CORS Enabled:** Configured to allow cross-origin requests, making it easy to integrate with a separate frontend application.

## Technologies Used

-   **Backend:** Node.js, Express.js
-   **Database:** MongoDB (Mongoose ODM)
-   **Real-time Communication:** Socket.IO
-   **Security:** `bcrypt` (password hashing), `crypto` (token generation)
-   **Other:** `cors`, `http-status`

## Getting Started

Follow these instructions to set up and run the project locally.

### Prerequisites

-   Node.js (v14 or higher recommended)
-   npm or yarn
-   A MongoDB Atlas account or a local MongoDB instance.

### Installation

1.  **Clone the repository:**

    ```bash
    git clone https://github.com/yogesh-naik2003/ZONEX-MEETING-PLATFORM.git
    cd ZONEX-MEETING-PLATFORM/backend
    ```

2.  **Install dependencies:**

    ```bash
    npm install
    # or
    yarn install
    ```

### Configuration

1.  **Environment Variables:**
    While some configurations are currently hardcoded, it's highly recommended to use environment variables for sensitive information like the MongoDB connection string and the application port.

    Create a `.env` file in the `backend` directory:

    ```
    PORT=8000
    MONGODB_URI="mongodb+srv://yogeshbgscet_db_user:tRDgktiqZtIELCEI@clusterzonex.pbwtm21.mongodb.net/?appName=ClusterZONEX"
    # You might also want a JWT_SECRET if you implement JWTs instead of crypto.randomBytes for tokens
    ```

    *Note: The current `app.js` directly uses the hardcoded MongoDB URI. You would need to modify `app.js` to read from `process.env.MONGODB_URI` for this to take effect.*

### Running the Application

1.  **Start the server:**

    ```bash
    npm start
    # or
    node app.js
    ```

    The server will start on the port specified (defaulting to 8000). You should see console output indicating the MongoDB connection and server listening.

    ```
    MONGO Connected DB HOst: <your-mongo-host>
    LISTENIN ON PORT 8000
    ```

## API Endpoints

All API endpoints are prefixed with `/api/v1/users`.

| Method | Endpoint                 | Description                                    | Request Body                                       | Response                                    |
| :----- | :----------------------- | :--------------------------------------------- | :------------------------------------------------- | :------------------------------------------ |
| `POST` | `/api/v1/users/register` | Register a new user.                           | `{ "name": "...", "username": "...", "password": "..." }` | `{ "message": "User Registered" }`          |
| `POST` | `/api/v1/users/login`    | Log in a user and get an authentication token. | `{ "username": "...", "password": "..." }`         | `{ "token": "..." }`                        |
| `POST` | `/api/v1/users/add_to_activity` | Add a meeting code to the user's history.      | `{ "token": "...", "meeting_code": "..." }`        | `{ "message": "Added code to history" }`    |
| `GET`  | `/api/v1/users/get_all_activity` | Get all meeting history for a user.            | Query Param: `?token=...`                          | `[ { "user_id": "...", "meetingCode": "..." } ]` |

## Socket.IO Events

The Socket.IO server handles real-time communication with the following events:

-   **`connection`**: Fired when a new client connects to the Socket.IO server.
-   **`join-call`**: A client emits this event to join a specific meeting room (`path`). The server then notifies other users in that room.
-   **`signal`**: Used for WebRTC signaling. A client sends a signal to a specific `toId` (another client's socket ID) with a `message` (WebRTC offer, answer, or ICE candidate).
-   **`chat-message`**: A client emits this event to send a chat message (`data`) with their `sender` name to all participants in their current meeting room.
-   **`disconnect`**: Fired when a client disconnects from the Socket.IO server. The server notifies other users in the room that a user has left.

## Project Structure

```
backend/
├── app.js                      # Main application entry point
├── package.json                # Project dependencies and scripts
├── src/
│   ├── controllers/
│   │   ├── socketManager.js    # Socket.IO event handling logic
│   │   └── user.controller.js  # User authentication and history logic
│   ├── models/
│   │   ├── meeting.model.js    # Mongoose model for Meeting
│   │   └── user.model.js       # Mongoose model for User
│   └── routes/
│       └── users.routes.js     # API routes for user-related operations
└── README.md                   # This file
```

## Contributing

Contributions are welcome! Please feel free to open issues or submit pull requests.

## License

This project is licensed under the MIT License.