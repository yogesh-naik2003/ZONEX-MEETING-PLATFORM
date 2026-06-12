import { Server } from "socket.io"
import { ChatMessage } from "../models/chat.model.js";


let connections = {}
let messages = {}
let timeOnline = {}
let roomState = {}
let pendingGuests = {}

const emitRoomUsers = (io, path) => {
    if (!connections[path]) return;

    for (let a = 0; a < connections[path].length; a++) {
        io.to(connections[path][a]).emit("user-joined", connections[path][a], connections[path])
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
                    waitingRoomEnabled: true
                }
            }

            timeOnline[socket.id] = new Date();

            const isHost = roomState[path].hostId === socket.id;
            const guestRecord = { socketId: socket.id, name: displayName || "Guest", path };

            socket.data.roomPath = path;
            socket.data.displayName = displayName || "Guest";
            socket.data.role = isHost ? "host" : "guest";
            socket.join(path);

            if (isHost) {
                connections[path].push(socket.id);
                io.to(socket.id).emit("room-role", "host", roomState[path].hostId);
                emitRoomUsers(io, path);
            } else if (roomState[path].waitingRoomEnabled) {
                pendingGuests[path].push(guestRecord);
                io.to(socket.id).emit("waiting-room", path);
                io.to(roomState[path].hostId).emit("pending-guest", guestRecord);
                return;
            } else {
                connections[path].push(socket.id);
                io.to(socket.id).emit("room-role", "guest", roomState[path].hostId);
                emitRoomUsers(io, path);
            }

            socket.join(path);

            const recentMessages = await ChatMessage.find({ meetingCode: path })
                .sort({ createdAt: -1 })
                .limit(50)
                .lean();

            recentMessages.reverse().forEach((chat) => {
                io.to(socket.id).emit("chat-message", chat.data, chat.sender, chat.socketIdSender);
            });

            if (messages[path] !== undefined) {
                for (let a = 0; a < messages[path].length; ++a) {
                    io.to(socket.id).emit("chat-message", messages[path][a]['data'],
                        messages[path][a]['sender'], messages[path][a]['socket-id-sender'])
                }
            }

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
                });

                emitRoomUsers(io, roomPath);
            }
        });

        socket.on("mute-participant", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;
            io.to(socketId).emit("mute-yourself");
        });

        socket.on("kick-participant", ({ roomPath, socketId }) => {
            if (!roomState[roomPath] || roomState[roomPath].hostId !== socket.id) return;

            (connections[roomPath] || []).forEach((participantId) => {
                io.to(participantId).emit("participant-kicked", socketId);
            });

            io.to(socketId).emit("participant-kicked", socketId);

            const index = (connections[roomPath] || []).indexOf(socketId);
            if (index !== -1) {
                connections[roomPath].splice(index, 1);
            }

            if (connections[roomPath] && connections[roomPath].length === 0) {
                delete connections[roomPath];
                delete roomState[roomPath];
                delete pendingGuests[roomPath];
            } else {
                promoteHost(io, roomPath);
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

        socket.on("disconnect", () => {
            var key

            for (const [k, v] of JSON.parse(JSON.stringify(Object.entries(connections)))) {

                for (let a = 0; a < v.length; ++a) {
                    if (v[a] === socket.id) {
                        key = k

                        for (let a = 0; a < connections[key].length; ++a) {
                            io.to(connections[key][a]).emit('user-left', socket.id)
                        }

                        var index = connections[key].indexOf(socket.id)

                        connections[key].splice(index, 1)


                        if (connections[key].length === 0) {
                            delete connections[key]
                            delete roomState[key]
                            delete pendingGuests[key]
                        } else if (roomState[key]?.hostId === socket.id) {
                            promoteHost(io, key);
                        }
                    }
                }

            }


        })


    })


    return io;
}
