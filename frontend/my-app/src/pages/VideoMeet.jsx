import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import io from "socket.io-client";
import axios from 'axios';
import { Snackbar, Alert, Box } from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import server from '../environment';

// Modular Meet Components
import LobbyView from './meet/LobbyView';
import WaitingRoomView from './meet/WaitingRoomView';
import MeetingView from './meet/MeetingView';

const serverUrl = server;
const meetingCodeRegex = /^[A-Za-z0-9_-]{3,64}$/;

const peerConfigConnections = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:openrelay.metered.ca:80" },
        {
            urls: "turn:openrelay.metered.ca:80",
            username: "openrelayproject",
            credential: "openrelayproject"
        },
        {
            urls: "turn:openrelay.metered.ca:443",
            username: "openrelayproject",
            credential: "openrelayproject"
        },
        {
            urls: "turn:openrelay.metered.ca:443?transport=tcp",
            username: "openrelayproject",
            credential: "openrelayproject"
        }
    ]
};

let sharedAudioContext = null;
let sharedAudioStreamDestination = null;
let sharedOscillator = null;

const getEmptyAudioTrack = () => {
    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        if (!sharedAudioContext) {
            sharedAudioContext = new AudioContextClass();
            sharedAudioStreamDestination = sharedAudioContext.createMediaStreamDestination();
            sharedOscillator = sharedAudioContext.createOscillator();
            sharedOscillator.connect(sharedAudioStreamDestination);
            sharedOscillator.start();
            sharedAudioContext.resume();
        }
        const track = sharedAudioStreamDestination.stream.getAudioTracks()[0];
        if (track) {
            const clonedTrack = track.clone();
            clonedTrack.enabled = false;
            return clonedTrack;
        }
    } catch (e) {
        console.error("Failed to generate empty audio track:", e);
    }
    return null;
};

let sharedVideoTrack = null;
const getEmptyVideoTrack = ({ width = 640, height = 480 } = {}) => {
    try {
        if (!sharedVideoTrack) {
            const canvas = Object.assign(document.createElement("canvas"), { width, height });
            const context = canvas.getContext('2d');
            context.fillStyle = "#000";
            context.fillRect(0, 0, width, height);
            const stream = canvas.captureStream();
            sharedVideoTrack = stream.getVideoTracks()[0];
        }
        if (sharedVideoTrack) {
            const clonedTrack = sharedVideoTrack.clone();
            clonedTrack.enabled = false;
            return clonedTrack;
        }
    } catch (e) {
        console.error("Failed to generate empty video track:", e);
    }
    return null;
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
    const allRequestedStreamsRef = useRef([]);
    const cleanupMeetingRef = useRef(null);
    const stopScreenShareRef = useRef(null);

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
    const showNotice = useCallback((messageText, severity = "info") => {
        setNotice({ open: true, severity, message: messageText });
    }, []);
    const [connectionStatus, setConnectionStatus] = useState("Lobby");
    const [localStream, setLocalStream] = useState(null);
    const [isRecording, setIsRecording] = useState(false);
    const mediaRecorderRef = useRef(null);
    const recordedChunksRef = useRef([]);

    // Custom features: Emoji reactions & Shared whiteboard
    const [reactions, setReactions] = useState({});
    const [showWhiteboard, setShowWhiteboard] = useState(false);
    const [isLocked, setIsLocked] = useState(false);
    const [whiteboardLocked, setWhiteboardLocked] = useState(false);
    const [chatAnnouncementsOnly, setChatAnnouncementsOnly] = useState(false);
    const [whiteboardPage, setWhiteboardPage] = useState(1);
    const whiteboardHistoryRef = useRef({ 1: [], 2: [], 3: [], 4: [], 5: [] });
    const onWhiteboardDrawCallbackRef = useRef(null);
    const onWhiteboardClearCallbackRef = useRef(null);
    const onWhiteboardHistoryCallbackRef = useRef(null);
    const onWhiteboardPageCallbackRef = useRef(null);
    const whiteboardRef = useRef(null);

    // Raise Hand
    const [raisedHands, setRaisedHands] = useState({}); // { socketId: name }
    const [myHandRaised, setMyHandRaised] = useState(false);

    // Breakout Rooms
    const [breakoutRooms, setBreakoutRooms] = useState({});
    const [breakoutActive, setBreakoutActive] = useState(false);
    const [myBreakoutRoom, setMyBreakoutRoom] = useState(null);
    const [showBreakoutRooms, setShowBreakoutRooms] = useState(false);

    // WebRTC Peer Stats: { socketId: { rtt, packetLoss, resolution, framerate } }
    const [peerStats, setPeerStats] = useState({});
    const statsIntervalRef = useRef(null);

    // Polls
    const [polls, setPolls] = useState({});
    const [showPolls, setShowPolls] = useState(false);
    const [newPollQuestion, setNewPollQuestion] = useState("");
    const [newPollOptions, setNewPollOptions] = useState(["", ""]);



    const changeWhiteboardPage = useCallback((newPage) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit("whiteboard-change-page", newPage);
        }
        setWhiteboardPage(newPage);
    }, []);

    const toggleWhiteboardShare = useCallback((sharedStateOrFunc) => {
        setShowWhiteboard((prev) => {
            const nextState = typeof sharedStateOrFunc === 'function' ? sharedStateOrFunc(prev) : sharedStateOrFunc;
            if (socketRef.current?.connected) {
                socketRef.current.emit("whiteboard-toggle-share", { shared: nextState });
            }
            return nextState;
        });
    }, []);

    const triggerReaction = useCallback((senderId, emoji) => {
        const reactionId = Date.now() + Math.random();
        setReactions((prev) => ({
            ...prev,
            [senderId]: [...(prev[senderId] || []), { id: reactionId, emoji }]
        }));

        setTimeout(() => {
            setReactions((prev) => ({
                ...prev,
                [senderId]: (prev[senderId] || []).filter((r) => r.id !== reactionId)
            }));
        }, 2500);
    }, []);

    const sendEmoji = useCallback((emoji) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit("send-emoji", { emoji });
            triggerReaction("local", emoji);
        }
    }, [triggerReaction]);

    const startRecording = useCallback(() => {
        const stream = localStreamRef.current;
        if (!stream) {
            showNotice("No local media stream found to record.", "error");
            return;
        }

        recordedChunksRef.current = [];
        let options = { mimeType: 'video/webm;codecs=vp9' };
        if (!MediaRecorder.isTypeSupported(options.mimeType)) {
            options = { mimeType: 'video/webm;codecs=vp8' };
            if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                options = { mimeType: 'video/webm' };
                if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                    options = { mimeType: '' }; // fallback to default
                }
            }
        }

        try {
            const mediaRecorder = new MediaRecorder(stream, options);
            mediaRecorderRef.current = mediaRecorder;

            mediaRecorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) {
                    recordedChunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstop = () => {
                if (recordedChunksRef.current.length > 0) {
                    const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
                    const downloadUrl = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = downloadUrl;
                    a.download = `zonex-meeting-${meetingCode}-${Date.now()}.webm`;
                    a.click();
                    URL.revokeObjectURL(downloadUrl);
                    recordedChunksRef.current = [];
                    if (!isCleaningUpRef.current) {
                        showNotice("Recording saved and download triggered.", "success");
                    }
                }
            };

            mediaRecorder.start(1000);
            setIsRecording(true);
            showNotice("Meeting recording started.", "success");
        } catch (error) {
            console.error("Failed to start MediaRecorder:", error);
            showNotice("Failed to start recording on this browser.", "error");
        }
    }, [meetingCode, showNotice]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
        setIsRecording(false);
    }, []);

    const handleRecording = useCallback(() => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    }, [isRecording, startRecording, stopRecording]);

    const fetchChatHistory = useCallback(async (code) => {
        try {
            const response = await axios.get(`${server}/api/v1/users/meeting_chat/${code}`, {
                withCredentials: true
            });
            setMessages(response.data.map(msg => ({ sender: msg.sender, data: msg.data })));
        } catch (err) {
            console.log("Failed to fetch chat history:", err);
        }
    }, []);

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
        if (typeof window === "undefined") return `meet/${code}`;
        return `${window.location.origin}/meet/${code}`;
    }, [meetingCode]);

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
            const participantName = existingVideo?.participantName || `Guest ${socketId.slice(0, 4)}`;

            const updatedVideos = existingVideo
                ? currentVideos.map((item) => item.socketId === socketId ? { ...item, stream, participantName: item.participantName || participantName } : item)
                : [...currentVideos, { socketId, stream, participantName }];

            videoRef.current = updatedVideos;
            return updatedVideos;
        });

        createAudioAnalyzer(socketId, stream, (speakerId, level) => {
            if (level > 18) {
                setActiveSpeakerId(speakerId);
            }
        });
    }, [createAudioAnalyzer]);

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
        setLocalStream(normalizedStream);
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
            allRequestedStreamsRef.current.push(stream);
            if (isCleaningUpRef.current) {
                stream.getTracks().forEach((track) => track.stop());
                return ensureFallbackTracks(new MediaStream());
            }
            setVideoAvailable(stream.getVideoTracks().length > 0);
            setAudioAvailable(stream.getAudioTracks().length > 0);
            return stream;
        } catch (error) {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                allRequestedStreamsRef.current.push(stream);
                if (isCleaningUpRef.current) {
                    stream.getTracks().forEach((track) => track.stop());
                    return ensureFallbackTracks(new MediaStream());
                }
                setVideoAvailable(true);
                setAudioAvailable(false);
                showNotice("Microphone access was denied. You can still join with camera only.", "warning");
                return stream;
            } catch (videoError) {
                try {
                    const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
                    allRequestedStreamsRef.current.push(stream);
                    if (isCleaningUpRef.current) {
                        stream.getTracks().forEach((track) => track.stop());
                        return ensureFallbackTracks(new MediaStream());
                    }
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
        if (isCleaningUpRef.current) {
            stream?.getTracks().forEach((track) => track.stop());
            return;
        }
        cameraStreamRef.current = stream;
        await updateLocalStream(stream, false);
    }, [requestCameraStream, updateLocalStream]);

    const cleanupMeeting = useCallback(() => {
        isCleaningUpRef.current = true;

        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            try {
                mediaRecorderRef.current.stop();
            } catch (error) {
                console.error("Failed to stop media recorder on cleanup:", error);
            }
        }
        mediaRecorderRef.current = null;
        setIsRecording(false);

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

        // Stop all tracks on the active local video srcObject
        if (localVideoRef.current?.srcObject) {
            stopStream(localVideoRef.current.srcObject);
            localVideoRef.current.srcObject = null;
        }

        // Stop all tracks on the local stream state
        if (localStream) {
            stopStream(localStream);
            setLocalStream(null);
        }

        // Stop all tracks on reference streams
        stopStream(screenStreamRef.current);
        stopStream(cameraStreamRef.current);
        stopStream(localStreamRef.current);
        
        screenStreamRef.current = null;
        cameraStreamRef.current = null;
        localStreamRef.current = null;

        // Stop ALL media tracks ever requested during this component session
        allRequestedStreamsRef.current.forEach((stream) => {
            try {
                stream?.getTracks().forEach((track) => {
                    if (track.readyState !== 'ended') {
                        track.stop();
                    }
                });
            } catch (err) {
                console.error("Error stopping track:", err);
            }
        });
        allRequestedStreamsRef.current = [];

        whiteboardHistoryRef.current = { 1: [], 2: [], 3: [], 4: [], 5: [] };
        setReactions({});
        setShowWhiteboard(false);
        setWhiteboardPage(1);
    }, [localStream, stopAudioAnalyzers, stopStream]);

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
        socketRef.current = io.connect(serverUrl);
        setConnectionStatus("Connecting");

        socketRef.current.on('signal', handleSignal);
        socketRef.current.on('chat-message', addMessage);
        socketRef.current.on('receive-emoji', ({ emoji, socketId }) => {
            triggerReaction(socketId, emoji);
        });
        socketRef.current.on('whiteboard-draw', ({ page, drawData }) => {
            if (!whiteboardHistoryRef.current[page]) {
                whiteboardHistoryRef.current[page] = [];
            }
            whiteboardHistoryRef.current[page].push(drawData);
            if (onWhiteboardDrawCallbackRef.current) {
                onWhiteboardDrawCallbackRef.current(drawData, page);
            }
        });
        socketRef.current.on('whiteboard-clear', ({ page }) => {
            whiteboardHistoryRef.current[page] = [];
            if (onWhiteboardClearCallbackRef.current) {
                onWhiteboardClearCallbackRef.current(page);
            }
        });
        socketRef.current.on('whiteboard-history', ({ history, page, shared }) => {
            whiteboardHistoryRef.current = history || { 1: [], 2: [], 3: [], 4: [], 5: [] };
            setWhiteboardPage(page || 1);
            setShowWhiteboard(shared || false);
            if (onWhiteboardHistoryCallbackRef.current) {
                onWhiteboardHistoryCallbackRef.current(whiteboardHistoryRef.current[page || 1] || []);
            }
        });

        // ===== POLLS =====
        socketRef.current.on('new-poll', (poll) => {
            setPolls((prev) => ({ ...prev, [poll.id]: poll }));
            setShowPolls(true);
            showNotice("A new poll was created!", "info");
        });

        socketRef.current.on('poll-results', ({ pollId, voteCounts, totalVotes }) => {
            setPolls((prev) => {
                if (!prev[pollId]) return prev;
                return {
                    ...prev,
                    [pollId]: {
                        ...prev[pollId],
                        voteCounts,
                        totalVotes
                    }
                };
            });
        });

        socketRef.current.on('poll-ended', ({ pollId }) => {
            setPolls((prev) => {
                if (!prev[pollId]) return prev;
                return {
                    ...prev,
                    [pollId]: { ...prev[pollId], active: false }
                };
            });
            showNotice("A poll has ended.", "info");
        });

        socketRef.current.on('polls-sync', (syncedPolls) => {
            setPolls(syncedPolls || {});
        });

        socketRef.current.on('whiteboard-change-page', (page) => {
            setWhiteboardPage(page);
            if (onWhiteboardPageCallbackRef.current) {
                onWhiteboardPageCallbackRef.current(page);
            }
        });
        socketRef.current.on('whiteboard-toggle-share', ({ shared, presenterName }) => {
            setShowWhiteboard(shared);
            if (shared) {
                showNotice(`${presenterName} started presenting the whiteboard.`, "info");
            } else {
                showNotice("Whiteboard presentation ended.", "info");
            }
        });
        socketRef.current.on('room-role', (role, hostId) => {
            setRoomRole(role);
        });
        socketRef.current.on('room-settings-sync', ({ isLocked, whiteboardLocked, chatAnnouncementsOnly, waitingRoomEnabled }) => {
            setIsLocked(isLocked);
            setWhiteboardLocked(whiteboardLocked);
            setChatAnnouncementsOnly(chatAnnouncementsOnly);
            setWaitingRoomEnabled(waitingRoomEnabled);
        });
        socketRef.current.on('lock-state-changed', (locked) => {
            setIsLocked(locked);
            showNotice(locked ? "The host locked the meeting." : "The host unlocked the meeting.", "info");
        });
        socketRef.current.on('whiteboard-lock-state', (locked) => {
            setWhiteboardLocked(locked);
            showNotice(locked ? "Whiteboard drawing is locked (Host only)." : "Whiteboard drawing is unlocked for everyone.", "info");
        });
        socketRef.current.on('chat-announcements-state', (enabled) => {
            setChatAnnouncementsOnly(enabled);
            showNotice(enabled ? "Chat is in Announcement Mode (Host only)." : "Chat announcement mode disabled.", "info");
        });
        socketRef.current.on('join-error-locked', () => {
            setWaitingRoom(false);
            setConnectionStatus("Locked Out");
            showNotice("This meeting is locked by the host and cannot be joined.", "error");
            cleanupMeetingRef.current?.();
            navigate("/home");
        });
        socketRef.current.on('disable-video-yourself', () => {
            setVideo(false);
            localStreamRef.current?.getVideoTracks().forEach((track) => {
                track.enabled = false;
            });
            showNotice("Host turned off your camera.", "warning");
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
            cleanupMeetingRef.current?.();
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
                cleanupMeetingRef.current?.();
                navigate("/home");
            } else {
                setVideos((currentVideos) => currentVideos.filter((item) => item.socketId !== socketId));
            }
        });

        socketRef.current.on('connect', () => {
            socketIdRef.current = socketRef.current.id;
            socketRef.current.emit('join-call', getMeetingLink(code), username.trim() || "Guest");
            setConnectionStatus("Connected");
            fetchChatHistory(code);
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

            setPendingGuests((currentGuests) => currentGuests.filter((item) => item.socketId !== id));
        });

        socketRef.current.on('user-joined', async (id, clients, clientsData) => {
            if (clientsData) {
                setVideos((currentVideos) => {
                    let updated = [...currentVideos];
                    clientsData.forEach(client => {
                        if (client.socketId === socketIdRef.current) return;
                        const idx = updated.findIndex(v => v.socketId === client.socketId);
                        if (idx !== -1) {
                            updated[idx] = { ...updated[idx], participantName: client.name, role: client.role };
                        } else {
                            updated.push({ socketId: client.socketId, stream: null, participantName: client.name, role: client.role });
                        }
                    });
                    videoRef.current = updated;
                    return updated;
                });
            }

            clients.forEach((socketListId) => {
                createPeerConnection(socketListId);
            });

            if (id === socketIdRef.current) {
                await Promise.allSettled(
                    Object.keys(connectionsRef.current).map((socketId) => createOffer(socketId))
                );
            }
        });

        // ===== RAISE HAND =====
        socketRef.current.on('hand-raised', ({ socketId, name }) => {
            setRaisedHands((prev) => ({ ...prev, [socketId]: name }));
        });

        socketRef.current.on('hand-lowered', ({ socketId }) => {
            setRaisedHands((prev) => {
                const next = { ...prev };
                delete next[socketId];
                return next;
            });
            // If host lowered our hand
            if (socketId === socketIdRef.current) {
                setMyHandRaised(false);
            }
        });

        socketRef.current.on('raised-hands-sync', (handsMap) => {
            setRaisedHands(handsMap || {});
        });

        // ===== BREAKOUT ROOMS =====
        socketRef.current.on('breakout-assigned', ({ roomId, roomName, members }) => {
            setMyBreakoutRoom({ roomId, roomName, members });
            showNotice(`You've been assigned to "${roomName}"!`, "info");
        });

        socketRef.current.on('breakout-rooms-started', ({ rooms }) => {
            setBreakoutRooms(rooms);
            setBreakoutActive(true);
            setShowBreakoutRooms(true);
        });

        socketRef.current.on('breakout-rooms-ended', () => {
            setBreakoutActive(false);
            setBreakoutRooms({});
            setMyBreakoutRoom(null);
            showNotice("Breakout rooms have ended. Welcome back!", "info");
        });

    }, [addMessage, createOffer, createPeerConnection, fetchChatHistory, getMeetingLink, handleSignal, navigate, showNotice, triggerReaction, username]);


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

    const toggleLockRoom = useCallback(() => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("toggle-lock-room", { roomPath: getMeetingLink(), enabled: !isLocked });
        setIsLocked((current) => !current);
    }, [getMeetingLink, isLocked]);

    const toggleWhiteboardLock = useCallback(() => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("toggle-whiteboard-lock", { roomPath: getMeetingLink(), enabled: !whiteboardLocked });
        setWhiteboardLocked((current) => !current);
    }, [getMeetingLink, whiteboardLocked]);

    const toggleChatAnnouncements = useCallback(() => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("toggle-chat-announcements", { roomPath: getMeetingLink(), enabled: !chatAnnouncementsOnly });
        setChatAnnouncementsOnly((current) => !current);
    }, [getMeetingLink, chatAnnouncementsOnly]);

    const muteParticipant = useCallback((socketId) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("mute-participant", { roomPath: getMeetingLink(), socketId });
    }, [getMeetingLink]);

    const disableVideoParticipant = useCallback((socketId) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("disable-video-participant", { roomPath: getMeetingLink(), socketId });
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

    stopScreenShareRef.current = stopScreenShare;

    const startScreenShare = async () => {
        if (!navigator.mediaDevices?.getDisplayMedia) {
            showNotice("Screen sharing is not supported in this browser.", "warning");
            return;
        }

        try {
            const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
            allRequestedStreamsRef.current.push(displayStream);
            const displayVideoTrack = displayStream.getVideoTracks()[0];
            const micAudioTrack = localStreamRef.current?.getAudioTracks()[0] || getEmptyAudioTrack();
            const shareStream = new MediaStream([displayVideoTrack, micAudioTrack]);

            screenStreamRef.current = displayStream;
            displayVideoTrack.onended = () => {
                stopScreenShareRef.current?.();
            };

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
    const participants = useMemo(() => ([
        { id: "local", name: "You", role: isHost ? "host" : "guest" },
        ...videos.map((videoItem) => ({
            id: videoItem.socketId,
            name: videoItem.participantName,
            role: "guest"
        }))
    ]), [isHost, videos]);

    const toggleChat = () => {
        setShowChat((currentValue) => !currentValue);
    };

    // ===== RAISE HAND =====
    const toggleRaiseHand = useCallback(() => {
        if (!socketRef.current?.connected) return;
        const next = !myHandRaised;
        setMyHandRaised(next);
        if (next) {
            socketRef.current.emit('raise-hand');
            setRaisedHands((prev) => ({ ...prev, [socketIdRef.current]: username || 'You' }));
        } else {
            socketRef.current.emit('lower-hand');
            setRaisedHands((prev) => {
                const next = { ...prev };
                delete next[socketIdRef.current];
                return next;
            });
        }
    }, [myHandRaised, username]);

    const lowerHandFor = useCallback((socketId) => {
        if (!socketRef.current?.connected || !isHost) return;
        socketRef.current.emit('lower-hand-for', { roomPath: getMeetingLink(), socketId });
    }, [getMeetingLink, isHost]);

    // ===== BREAKOUT ROOMS =====
    const createBreakoutRooms = useCallback((rooms) => {
        if (!socketRef.current?.connected || !isHost) return;
        socketRef.current.emit('create-breakout-rooms', { roomPath: getMeetingLink(), rooms });
    }, [getMeetingLink, isHost]);

    const endBreakoutRooms = useCallback(() => {
        if (!socketRef.current?.connected || !isHost) return;
        socketRef.current.emit('end-breakout-rooms', { roomPath: getMeetingLink() });
    }, [getMeetingLink, isHost]);

    // ===== POLLS =====
    const handleCreatePoll = useCallback(() => {
        if (!socketRef.current?.connected) return;
        const validOptions = newPollOptions.filter(opt => opt.trim() !== "");
        if (newPollQuestion.trim() === "" || validOptions.length < 2) {
            showNotice("Please enter a question and at least 2 options.", "warning");
            return;
        }
        socketRef.current.emit("create-poll", { roomPath: getMeetingLink(), poll: { question: newPollQuestion, options: validOptions } });
        setNewPollQuestion("");
        setNewPollOptions(["", ""]);
    }, [newPollQuestion, newPollOptions, getMeetingLink, showNotice]);

    const handleVotePoll = useCallback((pollId, optionIndex) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("vote-poll", { roomPath: getMeetingLink(), pollId, optionIndex });
        setPolls((prev) => {
            const p = prev[pollId];
            if (!p) return prev;
            return {
                ...prev,
                [pollId]: { ...p, myVote: optionIndex }
            };
        });
    }, [getMeetingLink]);

    const handleEndPoll = useCallback((pollId) => {
        if (!socketRef.current?.connected) return;
        socketRef.current.emit("end-poll", { roomPath: getMeetingLink(), pollId });
    }, [getMeetingLink]);

    // ===== WEBRTC STATS =====
    const pollPeerStats = useCallback(async () => {
        const newStats = {};
        await Promise.allSettled(
            Object.entries(connectionsRef.current).map(async ([socketId, connection]) => {
                try {
                    const stats = await connection.getStats();
                    let rtt = null, packetLoss = null, resolution = null, framerate = null;
                    stats.forEach((report) => {
                        if (report.type === 'candidate-pair' && report.nominated) {
                            rtt = Math.round((report.currentRoundTripTime ?? 0) * 1000);
                        }
                        if (report.type === 'inbound-rtp' && report.kind === 'video') {
                            packetLoss = report.packetsLost > 0 && report.packetsReceived > 0
                                ? parseFloat(((report.packetsLost / (report.packetsReceived + report.packetsLost)) * 100).toFixed(1))
                                : 0;
                            resolution = report.frameWidth && report.frameHeight
                                ? `${report.frameWidth}x${report.frameHeight}`
                                : null;
                            framerate = report.framesPerSecond ? Math.round(report.framesPerSecond) : null;
                        }
                    });
                    newStats[socketId] = { rtt, packetLoss, resolution, framerate };
                } catch {}
            })
        );
        setPeerStats(newStats);
    }, []);

    // Start polling when in meeting
    React.useEffect(() => {
        const inMeeting = !askForUsername && !waitingRoom;
        if (inMeeting) {
            statsIntervalRef.current = setInterval(pollPeerStats, 4000);
        } else {
            clearInterval(statsIntervalRef.current);
            statsIntervalRef.current = null;
        }
        return () => {
            clearInterval(statsIntervalRef.current);
        };
    }, [askForUsername, waitingRoom, pollPeerStats]);




    const sendMessage = (overrideText) => {
        const textToSend = typeof overrideText === 'string' ? overrideText.trim() : message.trim();
        if (!textToSend || !socketRef.current?.connected) return;

        socketRef.current.emit('chat-message', textToSend, username.trim() || "Guest");
        if (typeof overrideText !== 'string') {
            setMessage("");
        }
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
        cleanupMeetingRef.current = cleanupMeeting;
    }, [cleanupMeeting]);

    useEffect(() => {
        initializePreview();

        return () => {
            if (cleanupMeetingRef.current) {
                cleanupMeetingRef.current();
            }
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
            stream: localStream,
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
    ]), [audio, video, videos, localStream]);

    const activeSpeaker = useMemo(() => {
        const speaker = participantTiles.find((participant) => participant.id === activeSpeakerId);
        return speaker || participantTiles[0];
    }, [activeSpeakerId, participantTiles]);

    const secondaryParticipants = useMemo(() => {
        if (showWhiteboard) return participantTiles;
        return participantTiles.filter((participant) => participant.id !== activeSpeaker?.id);
    }, [activeSpeaker, participantTiles, showWhiteboard]);

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#0f0f13', color: 'white' }}>
            {askForUsername ? (
                <LobbyView
                    localVideoRef={localVideoRef}
                    videoAvailable={videoAvailable}
                    audioAvailable={audioAvailable}
                    video={video}
                    audio={audio}
                    handleVideo={handleVideo}
                    handleAudio={handleAudio}
                    username={username}
                    setUsername={setUsername}
                    meetingCodeInput={meetingCodeInput}
                    setMeetingCodeInput={setMeetingCodeInput}
                    handleApplyMeetingCode={handleApplyMeetingCode}
                    meetingCodeError={meetingCodeError}
                    handleGenerateMeetingCode={handleGenerateMeetingCode}
                    getMeetingLink={getMeetingLink}
                    handleCopyMeetingLink={handleCopyMeetingLink}
                    handleShareMeetingLink={handleShareMeetingLink}
                    connect={connect}
                    isMeetingCodeValid={isMeetingCodeValid}
                    cleanMeetingCode={cleanMeetingCode}
                />
            ) : waitingRoom ? (
                <WaitingRoomView />
            ) : (
                <MeetingView
                    meetingCode={meetingCode}
                    connectionStatus={connectionStatus}
                    isHost={isHost}
                    waitingRoomEnabled={waitingRoomEnabled}
                    toggleWaitingRoom={toggleWaitingRoom}
                    muteAll={muteAll}
                    showParticipants={showParticipants}
                    setShowParticipants={setShowParticipants}
                    handleCopyMeetingLink={handleCopyMeetingLink}
                    handleShareMeetingLink={handleShareMeetingLink}
                    pendingGuests={pendingGuests}
                    approveGuest={approveGuest}
                    rejectGuest={rejectGuest}
                    participants={participants}
                    muteParticipant={muteParticipant}
                    kickParticipant={kickParticipant}
                    activeSpeaker={activeSpeaker}
                    activeSpeakerId={activeSpeakerId}
                    setActiveSpeakerId={setActiveSpeakerId}
                    video={video}
                    audio={audio}
                    handleVideo={handleVideo}
                    handleAudio={handleAudio}
                    screen={screen}
                    screenAvailable={screenAvailable}
                    handleScreen={handleScreen}
                    showChat={showChat}
                    setShowChat={setShowChat}
                    toggleChat={toggleChat}
                    newMessages={newMessages}
                    handleEndCall={handleEndCall}
                    messages={messages}
                    message={message}
                    setMessage={setMessage}
                    sendMessage={sendMessage}
                    username={username}
                    chatBottomRef={chatBottomRef}
                    secondaryParticipants={secondaryParticipants}
                    participantTiles={participantTiles}
                    videoAvailable={videoAvailable}
                    audioAvailable={audioAvailable}
                    isRecording={isRecording}
                    handleRecording={handleRecording}
                    reactions={reactions}
                    sendEmoji={sendEmoji}
                    showWhiteboard={showWhiteboard}
                    setShowWhiteboard={toggleWhiteboardShare}
                    isLocked={isLocked}
                    toggleLockRoom={toggleLockRoom}
                    whiteboardLocked={whiteboardLocked}
                    toggleWhiteboardLock={toggleWhiteboardLock}
                    chatAnnouncementsOnly={chatAnnouncementsOnly}
                    toggleChatAnnouncements={toggleChatAnnouncements}
                    disableVideoParticipant={disableVideoParticipant}
                    whiteboardHistoryRef={whiteboardHistoryRef}
                    onWhiteboardDrawCallbackRef={onWhiteboardDrawCallbackRef}
                    onWhiteboardClearCallbackRef={onWhiteboardClearCallbackRef}
                    onWhiteboardHistoryCallbackRef={onWhiteboardHistoryCallbackRef}
                    onWhiteboardPageCallbackRef={onWhiteboardPageCallbackRef}
                    whiteboardRef={whiteboardRef}
                    whiteboardPage={whiteboardPage}
                    changeWhiteboardPage={changeWhiteboardPage}
                    socket={socketRef.current}
                    raisedHands={raisedHands}
                    myHandRaised={myHandRaised}
                    toggleRaiseHand={toggleRaiseHand}
                    lowerHandFor={lowerHandFor}
                    breakoutRooms={breakoutRooms}
                    breakoutActive={breakoutActive}
                    myBreakoutRoom={myBreakoutRoom}
                    showBreakoutRooms={showBreakoutRooms}
                    setShowBreakoutRooms={setShowBreakoutRooms}
                    createBreakoutRooms={createBreakoutRooms}
                    endBreakoutRooms={endBreakoutRooms}
                    peerStats={peerStats}
                    polls={polls}
                    showPolls={showPolls}
                    setShowPolls={setShowPolls}
                    newPollQuestion={newPollQuestion}
                    setNewPollQuestion={setNewPollQuestion}
                    newPollOptions={newPollOptions}
                    setNewPollOptions={setNewPollOptions}
                    handleCreatePoll={handleCreatePoll}
                    handleVotePoll={handleVotePoll}
                    handleEndPoll={handleEndPoll}
                />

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
