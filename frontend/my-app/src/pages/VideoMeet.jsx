import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import io from "socket.io-client";
import {
    Alert,
    Badge,
    Box,
    Button,
    IconButton,
    Snackbar,
    TextField,
    Typography
} from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import CallEndIcon from '@mui/icons-material/CallEnd';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare';
import ChatIcon from '@mui/icons-material/Chat';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ShuffleIcon from '@mui/icons-material/Shuffle';
import ShareIcon from '@mui/icons-material/Share';
import CloseIcon from '@mui/icons-material/Close';
import PeopleIcon from '@mui/icons-material/People';
import ShieldIcon from '@mui/icons-material/Shield';
import PersonOffIcon from '@mui/icons-material/PersonOff';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import server from '../environment';

const serverUrl = server;
const meetingCodeRegex = /^[A-Za-z0-9_-]{3,64}$/;

const peerConfigConnections = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" }
    ]
};

const getEmptyAudioTrack = () => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContextClass();
    const oscillator = ctx.createOscillator();
    const destination = oscillator.connect(ctx.createMediaStreamDestination());
    oscillator.start();
    ctx.resume();
    return Object.assign(destination.stream.getAudioTracks()[0], { enabled: false });
};

const getEmptyVideoTrack = ({ width = 640, height = 480 } = {}) => {
    const canvas = Object.assign(document.createElement("canvas"), { width, height });
    const context = canvas.getContext('2d');
    context.fillStyle = "#000";
    context.fillRect(0, 0, width, height);
    const stream = canvas.captureStream();
    return Object.assign(stream.getVideoTracks()[0], { enabled: false });
};

export default function VideoMeetComponent() {
    const navigate = useNavigate();
    const location = useLocation();
    const { url } = useParams();
    const prefillUsername = location.state?.prefillUsername || localStorage.getItem("username") || "";

    const socketRef = useRef(null);
    const socketIdRef = useRef(null);
    const localVideoRef = useRef(null);
    const connectionsRef = useRef({});
    const videoRef = useRef([]);
    const chatBottomRef = useRef(null);
    const localStreamRef = useRef(null);
    const cameraStreamRef = useRef(null);
    const screenStreamRef = useRef(null);
    const isCleaningUpRef = useRef(false);
    const showChatRef = useRef(false);
    const audioAnalyzersRef = useRef({});

    const [videoAvailable, setVideoAvailable] = useState(true);
    const [audioAvailable, setAudioAvailable] = useState(true);
    const [video, setVideo] = useState(true);
    const [audio, setAudio] = useState(true);
    const [screen, setScreen] = useState(false);
    const [screenAvailable, setScreenAvailable] = useState(false);
    const [showChat, setShowChat] = useState(false);
    const [messages, setMessages] = useState([]);
    const [message, setMessage] = useState("");
    const [newMessages, setNewMessages] = useState(0);
    const [askForUsername, setAskForUsername] = useState(true);
    const [username, setUsername] = useState(prefillUsername);
    const [meetingCode, setMeetingCode] = useState(url || "");
    const [meetingCodeInput, setMeetingCodeInput] = useState(url || "");
    const [videos, setVideos] = useState([]);
    const [activeSpeakerId, setActiveSpeakerId] = useState("local");
    const [roomRole, setRoomRole] = useState("guest");
    const [pendingGuests, setPendingGuests] = useState([]);
    const [waitingRoom, setWaitingRoom] = useState(false);
    const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(true);
    const [showParticipants, setShowParticipants] = useState(false);
    const [notice, setNotice] = useState({ open: false, severity: "info", message: "" });
    const [connectionStatus, setConnectionStatus] = useState("Lobby");

    const cleanMeetingCode = useCallback((value) => {
        if (!value) return "";

        try {
            const parsedUrl = new URL(value);
            return parsedUrl.pathname.split("/").filter(Boolean).pop() || "";
        } catch (error) {
            return value.trim().replace(/^\/+|\/+$/g, "");
        }
    }, []);

    const isMeetingCodeValid = useCallback((code) => meetingCodeRegex.test(code), []);

    const meetingCodeError = useMemo(() => {
        const cleanCode = cleanMeetingCode(meetingCodeInput);
        if (!meetingCodeInput || isMeetingCodeValid(cleanCode)) return "";
        return "Use 3-64 letters, numbers, hyphens, or underscores.";
    }, [cleanMeetingCode, isMeetingCodeValid, meetingCodeInput]);

    const isUsernameAsMeetingCode = useCallback((code) => {
        const cleanCode = cleanMeetingCode(code);
        return Boolean(cleanCode) && cleanCode === prefillUsername;
    }, [cleanMeetingCode, prefillUsername]);

    const getMeetingLink = useCallback((code = meetingCode) => {
        if (typeof window === "undefined") return code;
        return `${window.location.origin}/${code}`;
    }, [meetingCode]);

    const showNotice = useCallback((messageText, severity = "info") => {
        setNotice({ open: true, severity, message: messageText });
    }, []);

    const generateMeetingCode = () => Math.random().toString(36).substring(2, 8);

    const updateMeetingCode = useCallback((code) => {
        const cleanCode = cleanMeetingCode(code);
        if (!isMeetingCodeValid(cleanCode)) return false;

        setMeetingCode(cleanCode);
        setMeetingCodeInput(cleanCode);
        navigate(`/meet/${cleanCode}`, { replace: true });
        return true;
    }, [cleanMeetingCode, isMeetingCodeValid, navigate]);

    const setLocalVideoStream = useCallback((stream) => {
        if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
        }
    }, []);

    const stopStream = useCallback((stream) => {
        stream?.getTracks().forEach((track) => track.stop());
    }, []);

    const stopAudioAnalyzers = useCallback(() => {
        Object.values(audioAnalyzersRef.current).forEach((entry) => {
            entry?.source?.disconnect?.();
            entry?.analyser?.disconnect?.();
            if (entry?.rafId) {
                cancelAnimationFrame(entry.rafId);
            }
        });
        audioAnalyzersRef.current = {};
    }, []);

    const createAudioAnalyzer = useCallback((id, stream, onLevel) => {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass || !stream?.getAudioTracks()?.length) return;

        const audioContext = new AudioContextClass();
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const entry = { audioContext, analyser, source, rafId: null };

        const tick = () => {
            analyser.getByteFrequencyData(dataArray);
            const average = dataArray.reduce((sum, value) => sum + value, 0) / dataArray.length;
            onLevel(id, average);
            entry.rafId = requestAnimationFrame(tick);
        };

        audioAnalyzersRef.current[id] = entry;
        tick();
    }, []);

    const ensureFallbackTracks = useCallback((stream) => {
        const tracks = [];
        const videoTrack = stream?.getVideoTracks()[0] || getEmptyVideoTrack();
        const audioTrack = stream?.getAudioTracks()[0] || getEmptyAudioTrack();

        videoTrack.enabled = Boolean(videoTrack.enabled && video);
        audioTrack.enabled = Boolean(audioTrack.enabled && audio);
        tracks.push(videoTrack, audioTrack);

        return new MediaStream(tracks);
    }, [audio, video]);

    const replaceTrackForPeers = useCallback(async (kind, track) => {
        const replaceOperations = Object.values(connectionsRef.current).map(async (connection) => {
            const sender = connection.getSenders().find((item) => item.track?.kind === kind);

            if (sender) {
                await sender.replaceTrack(track);
            } else if (localStreamRef.current) {
                connection.addTrack(track, localStreamRef.current);
            }
        });

        await Promise.allSettled(replaceOperations);
    }, []);

    const createOffer = useCallback(async (socketId) => {
        const connection = connectionsRef.current[socketId];
        if (!connection || connection.signalingState === "closed") return;

        const offer = await connection.createOffer();
        await connection.setLocalDescription(offer);
        socketRef.current?.emit('signal', socketId, JSON.stringify({ sdp: connection.localDescription }));
    }, []);

    const addOrUpdateRemoteStream = useCallback((socketId, stream) => {
        setVideos((currentVideos) => {
            const existingVideo = currentVideos.find((item) => item.socketId === socketId);
            const participantName = `Guest ${socketId.slice(0, 4)}`;

            const updatedVideos = existingVideo
                ? currentVideos.map((item) => item.socketId === socketId ? { ...item, stream } : item)
                : [...currentVideos, { socketId, stream, participantName }];

            videoRef.current = updatedVideos;
            return updatedVideos;
        });

        createAudioAnalyzer(socketId, stream, (speakerId, level) => {
            if (level > 18) {
                setActiveSpeakerId(speakerId);
            }
        });
    }, []);

    const addLocalTracksToConnection = useCallback((connection) => {
        const stream = localStreamRef.current;
        if (!stream) return;

        stream.getTracks().forEach((track) => {
            const alreadyAdded = connection.getSenders().some((sender) => sender.track === track);
            if (!alreadyAdded) {
                connection.addTrack(track, stream);
            }
        });
    }, []);

    const createPeerConnection = useCallback((socketId) => {
        if (socketId === socketIdRef.current) return null;

        if (connectionsRef.current[socketId]) {
            return connectionsRef.current[socketId];
        }

        const connection = new RTCPeerConnection(peerConfigConnections);
        connectionsRef.current[socketId] = connection;

        connection.onicecandidate = (event) => {
            if (event.candidate) {
                socketRef.current?.emit('signal', socketId, JSON.stringify({ ice: event.candidate }));
            }
        };

        connection.ontrack = (event) => {
            const [remoteStream] = event.streams;
            if (remoteStream) {
                addOrUpdateRemoteStream(socketId, remoteStream);
            }
        };

        connection.onconnectionstatechange = () => {
            if (["failed", "disconnected", "closed"].includes(connection.connectionState)) {
                setVideos((currentVideos) => {
                    const updatedVideos = currentVideos.filter((item) => item.socketId !== socketId);
                    videoRef.current = updatedVideos;
                    return updatedVideos;
                });
            }
        };

        addLocalTracksToConnection(connection);
        return connection;
    }, [addLocalTracksToConnection, addOrUpdateRemoteStream]);

    const updateLocalStream = useCallback(async (stream, shouldRenegotiate = true) => {
        const normalizedStream = ensureFallbackTracks(stream);
        localStreamRef.current = normalizedStream;
        setLocalVideoStream(normalizedStream);
        createAudioAnalyzer("local", normalizedStream, (speakerId, level) => {
            if (level > 18) {
                setActiveSpeakerId(speakerId);
            }
        });

        const [videoTrack] = normalizedStream.getVideoTracks();
        const [audioTrack] = normalizedStream.getAudioTracks();

        if (videoTrack) {
            videoTrack.enabled = video;
            await replaceTrackForPeers("video", videoTrack);
        }

        if (audioTrack) {
            audioTrack.enabled = audio;
            await replaceTrackForPeers("audio", audioTrack);
        }

        if (shouldRenegotiate) {
            await Promise.allSettled(Object.keys(connectionsRef.current).map((socketId) => createOffer(socketId)));
        }
    }, [audio, createAudioAnalyzer, createOffer, ensureFallbackTracks, replaceTrackForPeers, setLocalVideoStream, video]);

    const requestCameraStream = useCallback(async () => {
        if (!navigator.mediaDevices?.getUserMedia) {
            setVideoAvailable(false);
            setAudioAvailable(false);
            showNotice("This browser does not support camera or microphone access.", "error");
            return ensureFallbackTracks(new MediaStream());
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            setVideoAvailable(stream.getVideoTracks().length > 0);
            setAudioAvailable(stream.getAudioTracks().length > 0);
            return stream;
        } catch (error) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                setVideoAvailable(true);
                setAudioAvailable(false);
                showNotice("Microphone access was denied. You can still join with camera only.", "warning");
                return stream;
            } catch (videoError) {
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
                    setVideoAvailable(false);
                    setAudioAvailable(true);
                    showNotice("Camera access was denied. You can still join with microphone only.", "warning");
                    return stream;
                } catch (audioError) {
                    setVideoAvailable(false);
                    setAudioAvailable(false);
                    showNotice("Camera and microphone access were denied. You can join without media.", "error");
                    return ensureFallbackTracks(new MediaStream());
                }
            }
        }
    }, [ensureFallbackTracks, showNotice]);

    const initializePreview = useCallback(async () => {
        isCleaningUpRef.current = false;
        setScreenAvailable(Boolean(navigator.mediaDevices?.getDisplayMedia));
        const stream = await requestCameraStream();
        cameraStreamRef.current = stream;
        await updateLocalStream(stream, false);
    }, [requestCameraStream, updateLocalStream]);

    const cleanupMeeting = useCallback(() => {
        isCleaningUpRef.current = true;
        stopAudioAnalyzers();

        Object.values(connectionsRef.current).forEach((connection) => {
            connection.getSenders().forEach((sender) => {
                try {
                    sender.track?.stop();
                } catch (error) {
                    console.log(error);
                }
            });
            connection.close();
        });

        connectionsRef.current = {};
        videoRef.current = [];
        setVideos([]);

        socketRef.current?.removeAllListeners();
        socketRef.current?.disconnect();
        socketRef.current = null;

        stopStream(screenStreamRef.current);
        stopStream(cameraStreamRef.current);
        stopStream(localStreamRef.current);
        screenStreamRef.current = null;
        cameraStreamRef.current = null;
        localStreamRef.current = null;
    }, [stopAudioAnalyzers, stopStream]);

    const handleSignal = useCallback(async (fromId, signalMessage) => {
        if (fromId === socketIdRef.current) return;

        const signal = JSON.parse(signalMessage);
        const connection = createPeerConnection(fromId);
        if (!connection) return;

        try {
            if (signal.sdp) {
                await connection.setRemoteDescription(new RTCSessionDescription(signal.sdp));

                if (signal.sdp.type === "offer") {
                    const answer = await connection.createAnswer();
                    await connection.setLocalDescription(answer);
                    socketRef.current?.emit('signal', fromId, JSON.stringify({ sdp: connection.localDescription }));
                }
            }

            if (signal.ice) {
                await connection.addIceCandidate(new RTCIceCandidate(signal.ice));
            }
        } catch (error) {
            console.log(error);
            showNotice("A participant connection failed. Ask them to rejoin if video does not appear.", "warning");
        }
    }, [createPeerConnection, showNotice]);

    const addMessage = useCallback((data, sender, socketIdSender) => {
        setMessages((prevMessages) => [
            ...prevMessages,
            { sender, data }
        ]);

        if (socketIdSender !== socketIdRef.current && !showChatRef.current) {
            setNewMessages((prevNewMessages) => prevNewMessages + 1);
        }
    }, []);

    const connectToSocketServer = useCallback((code) => {
        socketRef.current = io.connect(serverUrl, { secure: false });
        setConnectionStatus("Connecting");

        socketRef.current.on('signal', handleSignal);
        socketRef.current.on('chat-message', addMessage);
        socketRef.current.on('room-role', (role, hostId) => {
            setRoomRole(role);
        });
        socketRef.current.on('pending-guest', (guest) => {
            setPendingGuests((currentGuests) => [
                ...currentGuests.filter((item) => item.socketId !== guest.socketId),
                guest
            ]);
        });
        socketRef.current.on('waiting-room', () => {
            setWaitingRoom(true);
            setConnectionStatus("Waiting for host approval");
            showNotice("You are in the waiting room until the host approves you.", "info");
        });
        socketRef.current.on('waiting-room-state', (enabled) => {
            setWaitingRoomEnabled(Boolean(enabled));
        });
        socketRef.current.on('waiting-approved', () => {
            setWaitingRoom(false);
            setConnectionStatus("Connected");
            showNotice("You have been approved.", "success");
        });
        socketRef.current.on('waiting-rejected', () => {
            setWaitingRoom(false);
            showNotice("You were not approved for this meeting.", "warning");
            cleanupMeeting();
            navigate("/home");
        });
        socketRef.current.on('force-mute', () => {
            setAudio(false);
            localStreamRef.current?.getAudioTracks().forEach((track) => {
                track.enabled = false;
            });
            showNotice("Host muted everyone.", "info");
        });
        socketRef.current.on('mute-yourself', () => {
            setAudio(false);
            localStreamRef.current?.getAudioTracks().forEach((track) => {
                track.enabled = false;
            });
            showNotice("Host muted you.", "warning");
        });
        socketRef.current.on('participant-kicked', (socketId) => {
            if (socketId === socketIdRef.current) {
                showNotice("You were removed from the meeting.", "warning");
                cleanupMeeting();
                navigate("/home");
            } else {
                setVideos((currentVideos) => currentVideos.filter((item) => item.socketId !== socketId));
            }
        });

        socketRef.current.on('connect', () => {
            socketIdRef.current = socketRef.current.id;
            socketRef.current.emit('join-call', getMeetingLink(code), username.trim() || "Guest");
            setConnectionStatus("Connected");
        });

        socketRef.current.on('disconnect', () => {
            if (!isCleaningUpRef.current) {
                setConnectionStatus("Disconnected");
                showNotice("Meeting connection lost. Refresh or rejoin if it does not reconnect.", "warning");
            }
        });

        socketRef.current.on('connect_error', () => {
            setConnectionStatus("Connection error");
            showNotice("Could not connect to the meeting server.", "error");
        });

        socketRef.current.on('user-left', (id) => {
            connectionsRef.current[id]?.close();
            delete connectionsRef.current[id];

            setVideos((currentVideos) => {
                const updatedVideos = currentVideos.filter((item) => item.socketId !== id);
                videoRef.current = updatedVideos;
                return updatedVideos;
            });
        });

        socketRef.current.on('user-joined', async (id, clients) => {
            clients.forEach((socketListId) => {
                createPeerConnection(socketListId);
            });

            if (id === socketIdRef.current) {
                await Promise.allSettled(
                    Object.keys(connectionsRef.current).map((socketId) => createOffer(socketId))
                );
            }
        });
    }, [addMessage, cleanupMeeting, createOffer, createPeerConnection, getMeetingLink, handleSignal, navigate, showNotice]);

    const approveGuest = useCallback((socketId) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("approve-guest", { roomPath: getMeetingLink(), socketId });
        setPendingGuests((currentGuests) => currentGuests.filter((guest) => guest.socketId !== socketId));
    }, [getMeetingLink]);

    const rejectGuest = useCallback((socketId) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("reject-guest", { roomPath: getMeetingLink(), socketId });
        setPendingGuests((currentGuests) => currentGuests.filter((guest) => guest.socketId !== socketId));
    }, [getMeetingLink]);

    const muteAll = useCallback(() => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("mute-all", getMeetingLink());
    }, [getMeetingLink]);

    const toggleWaitingRoom = useCallback(() => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("toggle-waiting-room", { roomPath: getMeetingLink(), enabled: !waitingRoomEnabled });
        setWaitingRoomEnabled((current) => !current);
    }, [getMeetingLink, waitingRoomEnabled]);

    const muteParticipant = useCallback((socketId) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("mute-participant", { roomPath: getMeetingLink(), socketId });
    }, [getMeetingLink]);

    const kickParticipant = useCallback((socketId) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("kick-participant", { roomPath: getMeetingLink(), socketId });
    }, [getMeetingLink]);

    const handleGenerateMeetingCode = () => {
        updateMeetingCode(generateMeetingCode());
    };

    const handleApplyMeetingCode = () => {
        const cleanCode = cleanMeetingCode(meetingCodeInput);

        if (!cleanCode) return;

        if (!updateMeetingCode(cleanCode)) {
            showNotice("Meeting code can only use letters, numbers, hyphens, or underscores.", "warning");
        }
    };

    const handleCopyMeetingLink = async () => {
        const link = getMeetingLink();

        try {
            await navigator.clipboard.writeText(link);
            showNotice("Meeting link copied.", "success");
        } catch (error) {
            showNotice(`Copy failed. Link: ${link}`, "warning");
        }
    };

    const handleShareMeetingLink = async () => {
        const link = getMeetingLink();

        if (!navigator.share) {
            await handleCopyMeetingLink();
            return;
        }

        try {
            await navigator.share({
                title: "Join my Zonex meeting",
                text: `Join my Zonex meeting: ${meetingCode}`,
                url: link
            });
        } catch (error) {
            if (error.name !== "AbortError") {
                showNotice("Sharing failed. The meeting link was not sent.", "warning");
            }
        }
    };

    const handleVideo = () => {
        const nextValue = !video;
        setVideo(nextValue);

        localStreamRef.current?.getVideoTracks().forEach((track) => {
            track.enabled = nextValue;
        });
    };

    const handleAudio = () => {
        const nextValue = !audio;
        setAudio(nextValue);

        localStreamRef.current?.getAudioTracks().forEach((track) => {
            track.enabled = nextValue;
        });
    };

    const stopScreenShare = useCallback(async () => {
        setScreen(false);
        stopStream(screenStreamRef.current);
        screenStreamRef.current = null;

        if (cameraStreamRef.current) {
            await updateLocalStream(cameraStreamRef.current);
        }
    }, [stopStream, updateLocalStream]);

    const startScreenShare = async () => {
        if (!navigator.mediaDevices?.getDisplayMedia) {
            showNotice("Screen sharing is not supported in this browser.", "warning");
            return;
        }

        try {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
            const displayVideoTrack = displayStream.getVideoTracks()[0];
            const micAudioTrack = localStreamRef.current?.getAudioTracks()[0] || getEmptyAudioTrack();
            const shareStream = new MediaStream([displayVideoTrack, micAudioTrack]);

            screenStreamRef.current = displayStream;
            displayVideoTrack.onended = stopScreenShare;

            setScreen(true);
            await updateLocalStream(shareStream);
        } catch (error) {
            showNotice("Screen sharing was cancelled.", "info");
        }
    };

    const handleScreen = () => {
        if (screen) {
            stopScreenShare();
        } else {
            startScreenShare();
        }
    };

    const handleEndCall = () => {
        cleanupMeeting();
        navigate("/home");
    };

    const isHost = roomRole === "host";
    const roomPath = getMeetingLink();
    const participants = useMemo(() => ([
        { id: "local", name: "You", role: isHost ? "host" : "guest" },
        ...videos.map((videoItem) => ({
            id: videoItem.socketId,
            name: videoItem.participantName,
            role: "guest"
        }))
    ]), [isHost, videos]);

    const toggleChat = () => {
        setModalState((currentValue) => !currentValue);
    };

    const setModalState = (nextValue) => {
        setShowChat((currentValue) => {
            const resolvedValue = typeof nextValue === "function" ? nextValue(currentValue) : nextValue;
            showChatRef.current = resolvedValue;
            if (resolvedValue) {
                setNewMessages(0);
            }
            return resolvedValue;
        });
    };

    const sendMessage = () => {
        const trimmedMessage = message.trim();
        if (!trimmedMessage || !socketRef.current?.connected) return;

        socketRef.current.emit('chat-message', trimmedMessage, username.trim() || "Guest");
        setMessage("");
    };

    const connect = () => {
        const cleanCode = cleanMeetingCode(meetingCodeInput) || generateMeetingCode();

        if (!isMeetingCodeValid(cleanCode) || isUsernameAsMeetingCode(cleanCode)) {
            showNotice("Enter a valid meeting code before joining.", "warning");
            return;
        }

        isCleaningUpRef.current = false;
        updateMeetingCode(cleanCode);
        setAskForUsername(false);
        setShowChat(false);
        connectToSocketServer(cleanCode);
    };

    useEffect(() => {
        if (!url) {
            updateMeetingCode(generateMeetingCode());
            return;
        }

        const cleanCode = cleanMeetingCode(url);
        if (isMeetingCodeValid(cleanCode) && !isUsernameAsMeetingCode(cleanCode)) {
            setMeetingCode(cleanCode);
            setMeetingCodeInput(cleanCode);
        } else {
            updateMeetingCode(generateMeetingCode());
            showNotice("Invalid meeting code in the link. A new meeting code was created.", "warning");
        }
    }, [cleanMeetingCode, isMeetingCodeValid, isUsernameAsMeetingCode, showNotice, updateMeetingCode, url]);

    useEffect(() => {
        if (prefillUsername) {
            setUsername(prefillUsername);
        }
    }, [prefillUsername]);

    useEffect(() => {
        initializePreview();

        return () => {
            cleanupMeeting();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        localStreamRef.current?.getVideoTracks().forEach((track) => {
            track.enabled = video;
        });
    }, [video]);

    useEffect(() => {
        localStreamRef.current?.getAudioTracks().forEach((track) => {
            track.enabled = audio;
        });
    }, [audio]);

    useEffect(() => {
        showChatRef.current = showChat;
        if (showChat) {
            setNewMessages(0);
        }
    }, [showChat]);

    useEffect(() => {
        chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    useEffect(() => {
        return () => {
            stopAudioAnalyzers();
        };
    }, [stopAudioAnalyzers]);

    const participantTiles = useMemo(() => ([
        {
            id: "local",
            name: "You",
            stream: localStreamRef.current,
            videoEnabled: video,
            audioEnabled: audio
        },
        ...videos.map((remoteVideo) => ({
            id: remoteVideo.socketId,
            name: remoteVideo.participantName,
            stream: remoteVideo.stream,
            videoEnabled: true,
            audioEnabled: true
        }))
    ]), [audio, video, videos]);

    const activeSpeaker = useMemo(() => {
        const speaker = participantTiles.find((participant) => participant.id === activeSpeakerId);
        return speaker || participantTiles[0];
    }, [activeSpeakerId, participantTiles]);

    const secondaryParticipants = useMemo(() => {
        return participantTiles.filter((participant) => participant.id !== activeSpeaker?.id);
    }, [activeSpeaker, participantTiles]);

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#0f0f13', color: 'white' }}>
            {askForUsername ? (
                <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
                    <Box sx={{ width: '100%', maxWidth: 980, display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 4, alignItems: 'center' }}>
                        <Box sx={{ flex: 1, width: '100%', position: 'relative', borderRadius: 2, overflow: 'hidden', bgcolor: '#000', aspectRatio: '16/9', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }}>
                            <video ref={localVideoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            <Box sx={{ position: 'absolute', top: 16, left: 16, bgcolor: 'rgba(0,0,0,0.6)', color: 'white', px: 1.5, py: 0.5, borderRadius: 1 }}>
                                <Typography variant="caption">{videoAvailable || audioAvailable ? "Preview" : "No camera or microphone"}</Typography>
                            </Box>
                            <Box sx={{ position: 'absolute', bottom: 16, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 2 }}>
                                <IconButton disabled={!videoAvailable} sx={{ bgcolor: video ? 'rgba(255,255,255,0.1)' : '#ea4335', color: 'white', '&:hover': { bgcolor: video ? 'rgba(255,255,255,0.2)' : '#d93025' } }} onClick={handleVideo}>
                                    {video ? <VideocamIcon /> : <VideocamOffIcon />}
                                </IconButton>
                                <IconButton disabled={!audioAvailable} sx={{ bgcolor: audio ? 'rgba(255,255,255,0.1)' : '#ea4335', color: 'white', '&:hover': { bgcolor: audio ? 'rgba(255,255,255,0.2)' : '#d93025' } }} onClick={handleAudio}>
                                    {audio ? <MicIcon /> : <MicOffIcon />}
                                </IconButton>
                            </Box>
                        </Box>

                        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2.5, width: '100%', maxWidth: 420, bgcolor: 'rgba(255,255,255,0.03)', p: 4, borderRadius: 2, border: '1px solid rgba(255,255,255,0.1)' }}>
                            <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#FF9839', textAlign: 'center' }}>
                                Ready to join?
                            </Typography>
                            <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.6)', textAlign: 'center' }}>
                                Use the generated meeting code, enter your own code, or share the current meeting link.
                            </Typography>

                            <TextField
                                value={username}
                                onChange={e => setUsername(e.target.value)}
                                placeholder="Your Name"
                                variant="outlined"
                                fullWidth
                                sx={{
                                    input: { color: 'white' },
                                    '& .MuiOutlinedInput-root': {
                                        '& fieldset': { borderColor: 'rgba(255,255,255,0.2)', borderRadius: 2 },
                                        '&:hover fieldset': { borderColor: '#FF9839' },
                                        '&.Mui-focused fieldset': { borderColor: '#FF9839' },
                                    }
                                }}
                            />

                            <Box sx={{ display: 'flex', gap: 1, alignItems: 'stretch' }}>
                                <TextField
                                    value={meetingCodeInput}
                                    onChange={e => setMeetingCodeInput(e.target.value)}
                                    onBlur={handleApplyMeetingCode}
                                    onKeyDown={(e) => { if (e.key === 'Enter') handleApplyMeetingCode(); }}
                                    placeholder="Meeting code"
                                    variant="outlined"
                                    error={Boolean(meetingCodeError)}
                                    helperText={meetingCodeError}
                                    fullWidth
                                    sx={{
                                        input: { color: 'white' },
                                        '& .MuiFormHelperText-root': { color: '#ffb36b' },
                                        '& .MuiOutlinedInput-root': {
                                            '& fieldset': { borderColor: 'rgba(255,255,255,0.2)', borderRadius: 2 },
                                            '&:hover fieldset': { borderColor: '#FF9839' },
                                            '&.Mui-focused fieldset': { borderColor: '#FF9839' },
                                        }
                                    }}
                                />
                                <IconButton
                                    aria-label="Generate random meeting code"
                                    onClick={handleGenerateMeetingCode}
                                    sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: '#FF9839', borderRadius: 2, width: 56, height: 56, '&:hover': { bgcolor: 'rgba(255,255,255,0.14)' } }}
                                >
                                    <ShuffleIcon />
                                </IconButton>
                            </Box>

                            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', bgcolor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 2, p: 1.5 }}>
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block' }}>
                                        Current meeting link
                                    </Typography>
                                    <Typography variant="body2" noWrap sx={{ color: 'white' }}>
                                        {getMeetingLink()}
                                    </Typography>
                                </Box>
                                <IconButton aria-label="Copy meeting link" onClick={handleCopyMeetingLink} sx={{ color: '#FF9839', flexShrink: 0 }}>
                                    <ContentCopyIcon />
                                </IconButton>
                                <IconButton aria-label="Share meeting link" onClick={handleShareMeetingLink} sx={{ color: '#FF9839', flexShrink: 0 }}>
                                    <ShareIcon />
                                </IconButton>
                            </Box>

                            <Button
                                variant="contained"
                                size="large"
                                onClick={connect}
                                disabled={!username.trim() || Boolean(meetingCodeError) || !isMeetingCodeValid(cleanMeetingCode(meetingCodeInput))}
                                sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, py: 1.5, fontSize: '1.1rem', borderRadius: 8, textTransform: 'none', boxShadow: '0 4px 15px rgba(217, 117, 0, 0.3)' }}
                            >
                                Join Meeting
                            </Button>
                        </Box>
                    </Box>
                </Box>
            ) : waitingRoom ? (
                <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
                    <Box sx={{ width: '100%', maxWidth: 720, bgcolor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 3, p: 4, textAlign: 'center' }}>
                        <Typography variant="h4" sx={{ fontWeight: 'bold', color: '#FF9839', mb: 2 }}>
                            Waiting room
                        </Typography>
                        <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                            The host has been notified. You will join the meeting after approval.
                        </Typography>
                    </Box>
                </Box>
            ) : (
                <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <Box sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, borderBottom: '1px solid rgba(255,255,255,0.06)', bgcolor: 'rgba(0,0,0,0.35)' }}>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ color: 'white', fontWeight: 600 }}>
                                Meeting {meetingCode}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                                <Typography variant="caption" sx={{ color: connectionStatus === "Connected" ? '#71d98a' : '#ffb36b' }}>
                                    {connectionStatus}
                                </Typography>
                                <Typography variant="caption" sx={{ color: isHost ? '#71d98a' : '#ffb36b', bgcolor: 'rgba(255,255,255,0.08)', px: 1, py: 0.3, borderRadius: 1 }}>
                                    {isHost ? "Host" : "Guest"}
                                </Typography>
                            </Box>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            {isHost && (
                                <>
                                    <Button size="small" variant="outlined" onClick={toggleWaitingRoom} sx={{ color: '#FF9839', borderColor: '#FF9839', textTransform: 'none' }}>
                                        {waitingRoomEnabled ? "Waiting Room On" : "Waiting Room Off"}
                                    </Button>
                                    <Button size="small" variant="outlined" onClick={muteAll} sx={{ color: '#FF9839', borderColor: '#FF9839', textTransform: 'none' }}>
                                        Mute All
                                    </Button>
                                </>
                            )}
                            <IconButton aria-label="Participants" size="small" onClick={() => setShowParticipants((current) => !current)} sx={{ color: '#FF9839' }}>
                                <PeopleIcon fontSize="small" />
                            </IconButton>
                            <IconButton aria-label="Copy meeting link" size="small" onClick={handleCopyMeetingLink} sx={{ color: '#FF9839' }}>
                                <ContentCopyIcon fontSize="small" />
                            </IconButton>
                            <IconButton aria-label="Share meeting link" size="small" onClick={handleShareMeetingLink} sx={{ color: '#FF9839' }}>
                                <ShareIcon fontSize="small" />
                            </IconButton>
                        </Box>
                    </Box>

                    {isHost && pendingGuests.length > 0 && (
                        <Box sx={{ px: 2, pt: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                            {pendingGuests.map((guest) => (
                                <Box key={guest.socketId} sx={{ display: 'flex', alignItems: 'center', gap: 1, bgcolor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 2, px: 1.5, py: 1 }}>
                                    <Typography variant="body2" sx={{ color: 'white', fontWeight: 600 }}>
                                        {guest.name}
                                    </Typography>
                                    <Button size="small" onClick={() => approveGuest(guest.socketId)} sx={{ color: '#71d98a', textTransform: 'none' }}>
                                        Approve
                                    </Button>
                                    <Button size="small" onClick={() => rejectGuest(guest.socketId)} sx={{ color: '#ff7b72', textTransform: 'none' }}>
                                        Reject
                                    </Button>
                                </Box>
                            ))}
                        </Box>
                    )}

                    <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative', p: { xs: 1, sm: 2 }, gap: 2, flexDirection: { xs: 'column', xl: 'row' } }}>
                        <Box sx={{ flex: 1.8, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <Box sx={{ minHeight: { xs: 300, sm: 420 }, borderRadius: 3, overflow: 'hidden', position: 'relative', bgcolor: 'black', boxShadow: '0 10px 30px rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.08)' }}>
                                <video
                                    ref={ref => { if (ref && activeSpeaker?.stream) ref.srcObject = activeSpeaker.stream; }}
                                    autoPlay
                                    muted={activeSpeaker?.id === "local"}
                                    playsInline
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                                <Box sx={{ position: 'absolute', top: 16, left: 16, bgcolor: 'rgba(0,0,0,0.65)', color: 'white', px: 1.5, py: 0.5, borderRadius: 1 }}>
                                    <Typography variant="caption" sx={{ letterSpacing: 0.5 }}>
                                        Speaker view {isHost ? "| Host" : "| Guest"}
                                    </Typography>
                                </Box>
                                <Box sx={{ position: 'absolute', bottom: 16, left: 16, display: 'flex', alignItems: 'center', gap: 1, bgcolor: 'rgba(0,0,0,0.6)', color: 'white', px: 2, py: 0.5, borderRadius: 1 }}>
                                    <Typography variant="body2">{activeSpeaker?.name || "You"}</Typography>
                                    {activeSpeaker?.id === "local" && !audio && <MicOffIcon sx={{ fontSize: 16, color: '#ff7b72' }} />}
                                    {activeSpeaker?.id === "local" && !video && <VideocamOffIcon sx={{ fontSize: 16, color: '#ff7b72' }} />}
                                </Box>
                                {participantTiles.length === 1 && (
                                    <Typography sx={{ position: 'absolute', top: 56, left: 16, right: 16, bgcolor: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.85)', px: 2, py: 1, borderRadius: 1 }}>
                                        Waiting for others to join...
                                    </Typography>
                                )}
                            </Box>
                        </Box>

                        {showParticipants && (
                        <Box sx={{ width: { xs: '100%', xl: 360 }, minWidth: { xs: '100%', xl: 360 }, maxWidth: { xs: '100%', xl: 360 }, display: 'flex', flexDirection: 'column', gap: 1.5, overflowY: 'auto', bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 3, p: 2 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                                    Participants
                                </Typography>
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)' }}>
                                    {participants.length} in room
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                {participants.map((participant) => (
                                    <Box key={participant.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, bgcolor: 'rgba(255,255,255,0.04)', borderRadius: 2, px: 1.5, py: 1 }}>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography variant="body2" sx={{ color: 'white', fontWeight: 600 }} noWrap>
                                                {participant.name}
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: participant.role === "host" ? '#71d98a' : '#ffb36b' }}>
                                                {participant.role === "host" ? "Host" : "Guest"}
                                            </Typography>
                                        </Box>
                                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                                            {isHost && participant.id !== "local" && (
                                                <>
                                                    <IconButton size="small" onClick={() => muteParticipant(participant.id)} sx={{ color: '#FF9839' }}>
                                                        <PersonOffIcon fontSize="small" />
                                                    </IconButton>
                                                    <IconButton size="small" onClick={() => kickParticipant(participant.id)} sx={{ color: '#ff7b72' }}>
                                                        <ShieldIcon fontSize="small" />
                                                    </IconButton>
                                                </>
                                            )}
                                        </Box>
                                    </Box>
                                ))}
                            </Box>
                        </Box>
                        )}

                        <Box sx={{ flex: 1, minWidth: { xs: '100%', xl: 320 }, maxWidth: { xs: '100%', xl: 420 }, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, minmax(0, 1fr))', xl: '1fr' }, gap: 1.5, alignContent: 'start', overflowY: 'auto' }}>
                            {secondaryParticipants.map((participant) => (
                                <Box
                                    key={participant.id}
                                    onClick={() => setActiveSpeakerId(participant.id)}
                                    sx={{
                                        minHeight: { xs: 120, sm: 140, xl: 160 },
                                        borderRadius: 2,
                                        overflow: 'hidden',
                                        position: 'relative',
                                        bgcolor: 'black',
                                        cursor: 'pointer',
                                        border: participant.id === activeSpeakerId ? '2px solid #FF9839' : '1px solid rgba(255,255,255,0.08)',
                                        boxShadow: participant.id === activeSpeakerId ? '0 0 0 1px rgba(255,152,57,0.35)' : 'none'
                                    }}
                                >
                                    {participant.stream && (
                                        <video
                                            ref={ref => { if (ref && participant.stream) ref.srcObject = participant.stream; }}
                                            autoPlay
                                            muted={participant.id === "local"}
                                            playsInline
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        />
                                    )}
                                    <Typography sx={{ position: 'absolute', bottom: 10, left: 10, bgcolor: 'rgba(0,0,0,0.6)', color: 'white', px: 1.5, py: 0.4, borderRadius: 1, fontSize: 13 }}>
                                        {participant.name}
                                    </Typography>
                                    {isHost && participant.id !== "local" && (
                                        <Button
                                            size="small"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                kickParticipant(participant.id);
                                            }}
                                            sx={{ position: 'absolute', top: 8, right: 8, bgcolor: 'rgba(0,0,0,0.65)', color: '#ff7b72', textTransform: 'none', minWidth: 0, px: 1 }}
                                        >
                                            Kick
                                        </Button>
                                    )}
                                </Box>
                            ))}
                        </Box>

                        {showChat && (
                            <Box sx={{ width: { xs: '100%', sm: 360 }, display: 'flex', flexDirection: 'column', bgcolor: 'rgba(15,15,19,0.97)', borderRadius: { xs: 0, sm: 2 }, border: '1px solid rgba(255,255,255,0.1)', position: { xs: 'absolute', sm: 'relative' }, inset: { xs: 0, sm: 'auto' }, zIndex: 10, backdropFilter: 'blur(10px)', boxShadow: '-5px 0 20px rgba(0,0,0,0.5)' }}>
                                <Box sx={{ p: 2, borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Typography variant="h6" sx={{ fontWeight: 'bold' }}>Meeting Chat</Typography>
                                    <IconButton size="small" sx={{ color: 'white' }} onClick={() => setModalState(false)}>
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                </Box>

                                <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    {messages.length !== 0 ? messages.map((item, index) => (
                                        <Box key={`${item.sender}-${index}`} sx={{ alignSelf: item.sender === username ? 'flex-end' : 'flex-start', bgcolor: item.sender === username ? '#D97500' : 'rgba(255,255,255,0.1)', px: 2, py: 1, borderRadius: 2, maxWidth: '85%' }}>
                                            <Typography variant="caption" sx={{ fontWeight: 'bold', color: 'rgba(255,255,255,0.7)', display: 'block', mb: 0.5 }}>{item.sender}</Typography>
                                            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{item.data}</Typography>
                                        </Box>
                                    )) : (
                                        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center', mt: 4 }}>No messages yet</Typography>
                                    )}
                                    <Box ref={chatBottomRef} />
                                </Box>

                                <Box sx={{ p: 2, borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', gap: 1 }}>
                                    <TextField
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        placeholder="Type a message..."
                                        variant="outlined"
                                        size="small"
                                        fullWidth
                                        onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}
                                        sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: 'rgba(255,255,255,0.2)', borderRadius: 8 }, '&:hover fieldset': { borderColor: '#FF9839' }, '&.Mui-focused fieldset': { borderColor: '#FF9839' } } }}
                                    />
                                    <Button variant="contained" disabled={!message.trim()} onClick={sendMessage} sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, minWidth: 0, px: 3, borderRadius: 8 }}>
                                        Send
                                    </Button>
                                </Box>
                            </Box>
                        )}
                    </Box>

                    <Box sx={{ p: 2, display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: { xs: 1, sm: 2 }, bgcolor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(10px)', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        <IconButton disabled={!videoAvailable} onClick={handleVideo} sx={{ bgcolor: video ? 'rgba(255,255,255,0.1)' : '#ea4335', color: 'white', '&:hover': { bgcolor: video ? 'rgba(255,255,255,0.2)' : '#d93025' }, width: 50, height: 50 }}>
                            {video ? <VideocamIcon /> : <VideocamOffIcon />}
                        </IconButton>
                        <IconButton disabled={!audioAvailable} onClick={handleAudio} sx={{ bgcolor: audio ? 'rgba(255,255,255,0.1)' : '#ea4335', color: 'white', '&:hover': { bgcolor: audio ? 'rgba(255,255,255,0.2)' : '#d93025' }, width: 50, height: 50 }}>
                            {audio ? <MicIcon /> : <MicOffIcon />}
                        </IconButton>
                        {screenAvailable && (
                            <IconButton onClick={handleScreen} sx={{ bgcolor: screen ? '#D97500' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: screen ? '#b86400' : 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                                {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                            </IconButton>
                        )}
                        <Badge badgeContent={newMessages} max={99} color="error">
                            <IconButton onClick={toggleChat} sx={{ bgcolor: showChat ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                                <ChatIcon />
                            </IconButton>
                        </Badge>
                        <IconButton onClick={handleEndCall} sx={{ bgcolor: '#ea4335', color: 'white', '&:hover': { bgcolor: '#d93025' }, width: 60, height: 50, borderRadius: 8, px: 3, ml: { xs: 0, sm: 2 } }}>
                            <CallEndIcon />
                        </IconButton>
                    </Box>
                </Box>
            )}

            <Snackbar
                open={notice.open}
                autoHideDuration={3500}
                onClose={() => setNotice((currentNotice) => ({ ...currentNotice, open: false }))}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    severity={notice.severity}
                    variant="filled"
                    onClose={() => setNotice((currentNotice) => ({ ...currentNotice, open: false }))}
                    sx={{ width: '100%' }}
                >
                    {notice.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}
