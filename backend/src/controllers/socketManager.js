import { Server } from "socket.io"
import { ChatMessage } from "../models/chat.model.js";


let connections = {}
let messages = {}
let timeOnline = {}
let roomState = {}
let pendingGuests = {}

const emitRoomUsers = (io, path) => {
    if (!connections[path]) return;

    const clientsData = connections[path].map(id => {
        const socketInstance = io.sockets.sockets.get(id);
        return {
            socketId: id,
            name: socketInstance ? socketInstance.data.displayName : "Guest",
            role: socketInstance ? socketInstance.data.role : "guest"
        };
    });

    for (let a = 0; a < connections[path].length; a++) {
        io.to(connections[path][a]).emit("user-joined", connections[path][a], connections[path], clientsData);
    }
}

const promoteHost = (io, path) => {
    if (!connections[path] || connections[path].length === 0) {
        delete roomState[path];
        delete pendingGuests[path];
        return;
    }

    roomState[path].hostId = connections[path][0];
    connections[path].forEach((participantId) => {
        const nextRole = participantId === roomState[path].hostId ? "host" : "guest";
        io.to(participantId).emit("room-role", nextRole, roomState[path].hostId);
    });
};

export const connectToSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: "*",
            methods: ["GET", "POST"],
            allowedHeaders: ["*"],
            credentials: true
        }
    });


    io.on("connection", (socket) => {

        console.log("SOMETHING CONNECTED")

        socket.on("join-call", async (path, displayName) => {

            if (connections[path] === undefined) {
                connections[path] = []
            }
            if (pendingGuests[path] === undefined) {
                pendingGuests[path] = []
            }

            if (roomState[path] === undefined) {
                roomState[path] = {
                    hostId: socket.id,
                    waitingRoomEnabled: true,
                    whiteboardHistory: { 1: [], 2: [], 3: [], 4: [], 5: [] },
                    whiteboardPage: 1,
                    whiteboardShared: false,
                    isLocked: false,
                    raisedHands: {},
                    breakoutRooms: {},
                    breakoutActive: false,
                    polls: {}
                }
            }

            // Meeting Lock Guard
            const isHost = roomState[path].hostId === socket.id;
            if (roomState[path].isLocked && !isHost) {
                io.to(socket.id).emit("join-error-locked");
                return;
            }

            timeOnline[socket.id] = new Date();

            const guestRecord = { socketId: socket.id, name: displayName || "Guest", path };

            socket.data.roomPath = path;
            socket.data.displayName = displayName || "Guest";
            socket.data.role = isHost ? "host" : "guest";
            socket.join(path);

            if (isHost) {
                connections[path].push(socket.id);
                io.to(socket.id).emit("room-role", "host", roomState[path].hostId);
                emitRoomUsers(io, path);
                
                // Sync settings to the host
                io.to(socket.id).emit("room-settings-sync", {
                    isLocked: roomState[path].isLocked || false,
                    whiteboardLocked: roomState[path].whiteboardLocked || false,
                    chatAnnouncementsOnly: roomState[path].chatAnnouncementsOnly || false,
                    waitingRoomEnabled: roomState[path].waitingRoomEnabled || false
                });
            } else if (roomState[path].waitingRoomEnabled) {
                pendingGuests[path].push(guestRecord);
                io.to(socket.id).emit("waiting-room", path);
                io.to(roomState[path].hostId).emit("pending-guest", guestRecord);
                return;
            } else {
                connections[path].push(socket.id);
                io.to(socket.id).emit("room-role", "guest", roomState[path].hostId);
                emitRoomUsers(io, path);
                
                // Sync settings to guest
                io.to(socket.id).emit("room-settings-sync", {
                    isLocked: roomState[path].isLocked || false,
                    whiteboardLocked: roomState[path].whiteboardLocked || false,
                    chatAnnouncementsOnly: roomState[path].chatAnnouncementsOnly || false,
                    waitingRoomEnabled: roomState[path].waitingRoomEnabled || false
                });

                if (roomState[path].whiteboardHistory) {
                    io.to(socket.id).emit("whiteboard-history", {
                        history: roomState[path].whiteboardHistory,
                        page: roomState[path].whiteboardPage,
                        shared: roomState[path].whiteboardShared || false
                    });
                }

                // Sync current raised hands to new joiner
                if (roomState[path].raisedHands && Object.keys(roomState[path].raisedHands).length > 0) {
                    io.to(socket.id).emit("raised-hands-sync", roomState[path].raisedHands);
                }

                // Sync polls
                if (roomState[path].polls && Object.keys(roomState[path].polls).length > 0) {
                    io.to(socket.id).emit("polls-sync", roomState[path].polls);
                }
            }

            socket.join(path);

        })

        socket.on("approve-guest", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            const queue = pendingGuests[roomPath] || [];
            const index = queue.findIndex((guest) => guest.socketId === socketId);
            if (index === -1) return;

            const [guest] = queue.splice(index, 1);
            pendingGuests[roomPath] = queue;
            io.sockets.sockets.get(guest.socketId)?.join(roomPath);
            connections[roomPath].push(guest.socketId);
            io.to(guest.socketId).emit("room-role", "guest", roomState[roomPath].hostId);
            io.to(guest.socketId).emit("waiting-approved", roomPath);
            
            // Sync settings to newly approved guest
            io.to(guest.socketId).emit("room-settings-sync", {
                isLocked: roomState[roomPath].isLocked || false,
                whiteboardLocked: roomState[roomPath].whiteboardLocked || false,
                chatAnnouncementsOnly: roomState[roomPath].chatAnnouncementsOnly || false,
                waitingRoomEnabled: roomState[roomPath].waitingRoomEnabled || false
            });

            if (roomState[roomPath].whiteboardHistory) {
                io.to(guest.socketId).emit("whiteboard-history", {
                    history: roomState[roomPath].whiteboardHistory,
                    page: roomState[roomPath].whiteboardPage,
                    shared: roomState[roomPath].whiteboardShared || false
                });
            }

            // Sync raised hands
            if (roomState[roomPath].raisedHands && Object.keys(roomState[roomPath].raisedHands).length > 0) {
                io.to(guest.socketId).emit("raised-hands-sync", roomState[roomPath].raisedHands);
            }

            // Sync polls
            if (roomState[roomPath].polls && Object.keys(roomState[roomPath].polls).length > 0) {
                io.to(guest.socketId).emit("polls-sync", roomState[roomPath].polls);
            }

            emitRoomUsers(io, roomPath);
        });

        socket.on("reject-guest", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            const queue = pendingGuests[roomPath] || [];
            pendingGuests[roomPath] = queue.filter((guest) => guest.socketId !== socketId);
            io.to(socketId).emit("waiting-rejected", roomPath);
        });

        socket.on("mute-all", (roomPath) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            (connections[roomPath] || []).forEach((participantId) => {
                io.to(participantId).emit("force-mute");
            });
        });

        socket.on("toggle-waiting-room", ({ roomPath, enabled }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;

            roomState[roomPath].waitingRoomEnabled = Boolean(enabled);
            io.to(roomPath).emit("waiting-room-state", roomState[roomPath].waitingRoomEnabled);

            if (roomState[roomPath].waitingRoomEnabled === false) {
                const queue = pendingGuests[roomPath] || [];
                pendingGuests[roomPath] = [];

                queue.forEach((guest) => {
                    io.sockets.sockets.get(guest.socketId)?.join(roomPath);
                    if (!connections[roomPath].includes(guest.socketId)) {
                        connections[roomPath].push(guest.socketId);
                    }
                    io.to(guest.socketId).emit("room-role", "guest", roomState[roomPath].hostId);
                    io.to(guest.socketId).emit("waiting-approved", roomPath);
                    if (roomState[roomPath].whiteboardHistory) {
                        io.to(guest.socketId).emit("whiteboard-history", {
                            history: roomState[roomPath].whiteboardHistory,
                            page: roomState[roomPath].whiteboardPage,
                            shared: roomState[roomPath].whiteboardShared || false
                        });
                    }
                    if (roomState[roomPath].polls && Object.keys(roomState[roomPath].polls).length > 0) {
                        io.to(guest.socketId).emit("polls-sync", roomState[roomPath].polls);
                    }
                });

                emitRoomUsers(io, roomPath);
            }
        });

        // ===== RAISE HAND EVENTS =====
        socket.on("raise-hand", () => {
            const path = socket.data.roomPath;
            if (!path || !roomState[path]) return;
            if (!roomState[path].raisedHands) roomState[path].raisedHands = {};
            roomState[path].raisedHands[socket.id] = socket.data.displayName;
            io.to(path).emit("hand-raised", { socketId: socket.id, name: socket.data.displayName });
        });

        socket.on("lower-hand", () => {
            const path = socket.data.roomPath;
            if (!path || !roomState[path]) return;
            if (roomState[path].raisedHands) {
                delete roomState[path].raisedHands[socket.id];
            }
            io.to(path).emit("hand-lowered", { socketId: socket.id });
        });

        socket.on("lower-hand-for", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            if (roomState[roomPath].raisedHands) {
                delete roomState[roomPath].raisedHands[socketId];
            }
            io.to(roomPath).emit("hand-lowered", { socketId });
        });

        // ===== BREAKOUT ROOMS EVENTS =====
        socket.on("create-breakout-rooms", ({ roomPath, rooms }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;

            roomState[roomPath].breakoutRooms = {};
            roomState[roomPath].breakoutActive = true;

            rooms.forEach((room) => {
                roomState[roomPath].breakoutRooms[room.id] = {
                    name: room.name,
                    members: room.members
                };
                room.members.forEach((memberId) => {
                    io.to(memberId).emit("breakout-assigned", {
                        roomId: room.id,
                        roomName: room.name,
                        members: room.members
                    });
                });
            });

            io.to(roomPath).emit("breakout-rooms-started", { rooms: roomState[roomPath].breakoutRooms });
        });

        socket.on("end-breakout-rooms", ({ roomPath }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            roomState[roomPath].breakoutActive = false;
            roomState[roomPath].breakoutRooms = {};
            io.to(roomPath).emit("breakout-rooms-ended");
        });

        socket.on("breakout-message", ({ roomId, data, sender }) => {
            const path = socket.data.roomPath;
            if (!path || !roomState[path]) return;
            const room = roomState[path]?.breakoutRooms?.[roomId];
            if (!room) return;
            room.members.forEach((memberId) => {
                io.to(memberId).emit("breakout-message", { roomId, data, sender, socketId: socket.id });
            });
        });

        // ===== EXISTING EVENTS =====

        socket.on("mute-participant", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            io.to(socketId).emit("mute-yourself");
        });

        socket.on("kick-participant", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            
            const queue = connections[roomPath] || [];
            const index = queue.indexOf(socketId);
            if (index !== -1) {
                queue.splice(index, 1);
            }

            if (pendingGuests[roomPath]) {
                pendingGuests[roomPath] = pendingGuests[roomPath].filter(g => g.socketId !== socketId);
            }

            io.to(socketId).emit("participant-kicked", socketId);

            queue.forEach((id) => {
                io.to(id).emit("user-left", socketId);
            });

            const kickedSocket = io.sockets.sockets.get(socketId);
            if (kickedSocket) {
                kickedSocket.leave(roomPath);
            }
        });

        socket.on("signal", (toId, message) => {
            io.to(toId).emit("signal", socket.id, message);
        })

        socket.on("chat-message", (data, sender) => {

            const [matchingRoom, found] = Object.entries(connections)
                .reduce(([room, isFound], [roomKey, roomValue]) => {


                    if (!isFound && roomValue.includes(socket.id)) {
                        return [roomKey, true];
                    }

                    return [room, isFound];

                }, ['', false]);

            if (found === true) {
                if (messages[matchingRoom] === undefined) {
                    messages[matchingRoom] = []
                }

                const chatRecord = { 'sender': sender, "data": data, "socket-id-sender": socket.id }
                messages[matchingRoom].push(chatRecord)
                ChatMessage.create({
                    meetingCode: matchingRoom,
                    sender,
                    data,
                    socketIdSender: socket.id
                }).catch((error) => console.log(error));
                connections[matchingRoom].forEach((elem) => {
                    io.to(elem).emit("chat-message", data, sender, socket.id)
                })
            }

        })

        socket.on("send-emoji", ({ emoji }) => {
            const path = socket.data.roomPath;
            if (!path || !connections[path]) return;
            connections[path].forEach((participantId) => {
                io.to(participantId).emit("receive-emoji", { emoji, socketId: socket.id });
            });
        });

        socket.on("whiteboard-draw", ({ page, drawData }) => {
            const path = socket.data.roomPath;
            if (!path || !roomState[path]) return;
            if (!roomState[path].whiteboardHistory) {
                roomState[path].whiteboardHistory = { 1: [], 2: [], 3: [], 4: [], 5: [] };
            }
            if (!roomState[path].whiteboardHistory[page]) {
                roomState[path].whiteboardHistory[page] = [];
            }
            roomState[path].whiteboardHistory[page].push(drawData);
            socket.to(path).emit("whiteboard-draw", { page, drawData });
        });

        socket.on("whiteboard-clear", ({ page }) => {
            const path = socket.data.roomPath;
            if (!path || !roomState[path]) return;
            if (roomState[path].whiteboardHistory && roomState[path].whiteboardHistory[page]) {
                roomState[path].whiteboardHistory[page] = [];
            }
            socket.to(path).emit("whiteboard-clear", { page });
        });

        socket.on("whiteboard-change-page", (page) => {
            const path = socket.data.roomPath;
            if (!path || !roomState[path]) return;
            roomState[path].whiteboardPage = page;
            socket.to(path).emit("whiteboard-change-page", page);
        });

        socket.on("whiteboard-toggle-share", ({ shared }) => {
            const path = socket.data.roomPath;
            if (!path || !roomState[path]) return;
            roomState[path].whiteboardShared = shared;
            socket.to(path).emit("whiteboard-toggle-share", { shared, presenterName: socket.data.displayName });
        });

        socket.on("toggle-lock-room", ({ roomPath, enabled }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            roomState[roomPath].isLocked = Boolean(enabled);
            io.to(roomPath).emit("lock-state-changed", roomState[roomPath].isLocked);
        });

        socket.on("toggle-whiteboard-lock", ({ roomPath, enabled }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            roomState[roomPath].whiteboardLocked = Boolean(enabled);
            io.to(roomPath).emit("whiteboard-lock-state", roomState[roomPath].whiteboardLocked);
        });

        socket.on("toggle-chat-announcements", ({ roomPath, enabled }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            roomState[roomPath].chatAnnouncementsOnly = Boolean(enabled);
            io.to(roomPath).emit("chat-announcements-state", roomState[roomPath].chatAnnouncementsOnly);
        });

        // ===== POLLS EVENTS =====
        socket.on("create-poll", ({ roomPath, poll }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            const pollId = Date.now().toString();
            const newPoll = { id: pollId, question: poll.question, options: poll.options, votes: {}, active: true };
            if (!roomState[roomPath].polls) roomState[roomPath].polls = {};
            roomState[roomPath].polls[pollId] = newPoll;
            io.to(roomPath).emit("new-poll", newPoll);
        });

        socket.on("vote-poll", ({ roomPath, pollId, optionIndex }) => {
            if (!roomState[roomPath] || !roomState[roomPath].polls || !roomState[roomPath].polls[pollId]) return;
            if (!roomState[roomPath].polls[pollId].active) return;
            
            roomState[roomPath].polls[pollId].votes[socket.id] = optionIndex;
            
            const votes = roomState[roomPath].polls[pollId].votes;
            const voteCounts = {};
            roomState[roomPath].polls[pollId].options.forEach((_, idx) => voteCounts[idx] = 0);
            Object.values(votes).forEach(optIdx => {
                if (voteCounts[optIdx] !== undefined) voteCounts[optIdx]++;
            });
            
            io.to(roomPath).emit("poll-results", { pollId, voteCounts, totalVotes: Object.keys(votes).length });
        });

        socket.on("end-poll", ({ roomPath, pollId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            if (roomState[roomPath].polls && roomState[roomPath].polls[pollId]) {
                roomState[roomPath].polls[pollId].active = false;
            }
            io.to(roomPath).emit("poll-ended", { pollId });
        });

        socket.on("disable-video-participant", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            io.to(socketId).emit("disable-video-yourself");
        });

        socket.on("disconnect", () => {
            const path = socket.data.roomPath;

            // Auto-lower hand on disconnect
            if (path && roomState[path]?.raisedHands) {
                if (roomState[path].raisedHands[socket.id]) {
                    delete roomState[path].raisedHands[socket.id];
                    if (connections[path]) {
                        connections[path].forEach((participantId) => {
                            io.to(participantId).emit("hand-lowered", { socketId: socket.id });
                        });
                    }
                }
            }

            // Clean up active connections
            for (const [k, v] of Object.entries(connections)) {
                const index = v.indexOf(socket.id);
                if (index !== -1) {
                    v.splice(index, 1);

                    // Notify remaining participants
                    v.forEach((participantId) => {
                        io.to(participantId).emit('user-left', socket.id);
                    });

                    if (v.length === 0) {
                        delete connections[k];
                        delete roomState[k];
                        delete pendingGuests[k];
                    } else if (roomState[k]?.hostId === socket.id) {
                        promoteHost(io, k);
                    }
                }
            }

            // Clean up pending waiting room guests
            for (const [roomPath, queue] of Object.entries(pendingGuests)) {
                const index = queue.findIndex((guest) => guest.socketId === socket.id);
                if (index !== -1) {
                    queue.splice(index, 1);
                    const hostId = roomState[roomPath]?.hostId;
                    if (hostId) {
                        io.to(hostId).emit('user-left', socket.id);
                    }
                }
            }
        });


    })


    return io;
}
