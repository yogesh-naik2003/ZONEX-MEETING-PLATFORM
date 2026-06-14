import React from 'react';
import { Box, Button, IconButton, Badge, Tooltip, Typography, Popover, Switch, FormControlLabel } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import ScreenShareIcon from '@mui/icons-material/ScreenShare';
import StopScreenShareIcon from '@mui/icons-material/StopScreenShare';
import ChatIcon from '@mui/icons-material/Chat';
import PeopleIcon from '@mui/icons-material/People';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ShareIcon from '@mui/icons-material/Share';
import CallEndIcon from '@mui/icons-material/CallEnd';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import StopIcon from '@mui/icons-material/Stop';
import GestureIcon from '@mui/icons-material/Gesture';
import EmojiEmotionsIcon from '@mui/icons-material/EmojiEmotions';
import SettingsIcon from '@mui/icons-material/Settings';
import PanToolIcon from '@mui/icons-material/PanTool';
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom';
import PollIcon from '@mui/icons-material/Poll';

import ChatDrawer from './ChatDrawer';
import ParticipantsDrawer from './ParticipantsDrawer';
import VideoTile from './VideoTile';
import Whiteboard from './Whiteboard';
import BreakoutRoomsDrawer from './BreakoutRoomsDrawer';
import PollsDrawer from './PollsDrawer';

export default function MeetingView({
    meetingCode,
    connectionStatus,
    isHost,
    waitingRoomEnabled,
    toggleWaitingRoom,
    muteAll,
    showParticipants,
    setShowParticipants,
    handleCopyMeetingLink,
    handleShareMeetingLink,
    pendingGuests,
    approveGuest,
    rejectGuest,
    participants,
    muteParticipant,
    kickParticipant,
    activeSpeaker,
    activeSpeakerId,
    setActiveSpeakerId,
    video,
    audio,
    handleVideo,
    handleAudio,
    screen,
    screenAvailable,
    handleScreen,
    showChat,
    setShowChat,
    toggleChat,
    newMessages,
    handleEndCall,
    messages,
    message,
    setMessage,
    sendMessage,
    username,
    chatBottomRef,
    secondaryParticipants,
    participantTiles,
    videoAvailable,
    audioAvailable,
    // Recording props
    isRecording,
    handleRecording,
    // Custom features
    reactions,
    sendEmoji,
    showWhiteboard,
    setShowWhiteboard,
    whiteboardHistoryRef,
    onWhiteboardDrawCallbackRef,
    onWhiteboardClearCallbackRef,
    onWhiteboardHistoryCallbackRef,
    onWhiteboardPageCallbackRef,
    whiteboardRef,
    whiteboardPage,
    changeWhiteboardPage,
    socket,
    isLocked,
    toggleLockRoom,
    whiteboardLocked,
    toggleWhiteboardLock,
    chatAnnouncementsOnly,
    toggleChatAnnouncements,
    disableVideoParticipant,
    // Raise Hand
    raisedHands = {},
    myHandRaised = false,
    toggleRaiseHand,
    lowerHandFor,
    // Breakout Rooms
    breakoutRooms = {},
    breakoutActive = false,
    myBreakoutRoom = null,
    showBreakoutRooms = false,
    setShowBreakoutRooms,
    createBreakoutRooms,
    endBreakoutRooms,
    // WebRTC Stats
    peerStats = {},
    // Polls
    polls = {},
    showPolls = false,
    setShowPolls,
    newPollQuestion,
    setNewPollQuestion,
    newPollOptions,
    setNewPollOptions,
    handleCreatePoll,
    handleVotePoll,
    handleEndPoll
}) {
    const [emojiAnchorEl, setEmojiAnchorEl] = React.useState(null);
    const [hostSettingsAnchorEl, setHostSettingsAnchorEl] = React.useState(null);

    const handleHostSettingsClick = (event) => {
        setHostSettingsAnchorEl(event.currentTarget);
    };

    const handleHostSettingsClose = () => {
        setHostSettingsAnchorEl(null);
    };

    const handleEmojiClick = (event) => {
        setEmojiAnchorEl(event.currentTarget);
    };

    const handleEmojiClose = () => {
        setEmojiAnchorEl(null);
    };

    const handleSendReaction = (emoji) => {
        if (sendEmoji) {
            sendEmoji(emoji);
        }
        handleEmojiClose();
    };

    const emojisList = ['❤️', '😂', '👏', '👍', '🎉', '😮'];
    return (
        <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', bgcolor: '#0f0f13', color: 'white' }}>
            {/* Top Bar */}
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
                        {isRecording && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, bgcolor: 'rgba(234, 67, 53, 0.2)', px: 1, py: 0.3, borderRadius: 1 }}>
                                <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#ea4335', animation: 'blink 1s infinite' }} />
                                <Typography variant="caption" sx={{ color: '#ff7b72', fontWeight: 'bold' }}>REC</Typography>
                            </Box>
                        )}
                    </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    {isHost && (
                        <Button 
                            size="small" 
                            variant="outlined" 
                            onClick={handleHostSettingsClick} 
                            startIcon={<SettingsIcon />}
                            sx={{ color: '#FF9839', borderColor: '#FF9839', textTransform: 'none', '&:hover': { borderColor: '#b86400', color: '#b86400' } }}
                        >
                            Host Controls
                        </Button>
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

            {/* Pending guests notifications */}
            {isHost && pendingGuests.length > 0 && (
                <Box sx={{ px: 2, pt: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5, bgcolor: 'rgba(0,0,0,0.1)' }}>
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

            {/* Main Area */}
            <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative', p: { xs: 1, sm: 2 }, gap: 2, flexDirection: { xs: 'column', xl: 'row' } }}>
                {/* Active Speaker / Whiteboard */}
                <Box sx={{ flex: 1.8, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {showWhiteboard ? (
                        <Whiteboard
                            ref={whiteboardRef}
                            page={whiteboardPage}
                            onChangePage={changeWhiteboardPage}
                            whiteboardLocked={whiteboardLocked}
                            isHost={isHost}
                            onDraw={(drawData) => {
                                if (socket?.connected) {
                                    socket.emit("whiteboard-draw", { page: whiteboardPage, drawData });
                                }
                                if (!whiteboardHistoryRef.current[whiteboardPage]) {
                                    whiteboardHistoryRef.current[whiteboardPage] = [];
                                }
                                whiteboardHistoryRef.current[whiteboardPage].push(drawData);
                            }}
                            onClear={() => {
                                if (socket?.connected) {
                                    socket.emit("whiteboard-clear", { page: whiteboardPage });
                                }
                                whiteboardHistoryRef.current[whiteboardPage] = [];
                            }}
                            history={whiteboardHistoryRef.current[whiteboardPage] || []}
                            onWhiteboardDrawCallbackRef={onWhiteboardDrawCallbackRef}
                            onWhiteboardClearCallbackRef={onWhiteboardClearCallbackRef}
                            onWhiteboardHistoryCallbackRef={onWhiteboardHistoryCallbackRef}
                            onWhiteboardPageCallbackRef={onWhiteboardPageCallbackRef}
                        />
                    ) : (
                        <Box sx={{ minHeight: { xs: 300, sm: 420 }, borderRadius: 3, overflow: 'hidden', position: 'relative', bgcolor: 'black', boxShadow: '0 10px 30px rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.08)', height: '100%' }}>
                            <VideoTile
                                participant={activeSpeaker}
                                isHost={isHost}
                                isActive={false}
                                reactions={reactions[activeSpeaker?.id] || []}
                                stats={peerStats[activeSpeaker?.id]}
                                handRaised={!!raisedHands[activeSpeaker?.id]}
                            />
                            {participantTiles.length === 1 && (
                                <Typography sx={{ position: 'absolute', top: 56, left: 16, right: 16, bgcolor: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.85)', px: 2, py: 1, borderRadius: 1, zIndex: 2 }}>
                                    Waiting for others to join...
                                </Typography>
                            )}
                        </Box>
                    )}
                </Box>

                {/* Drawers and Secondary Videos */}
                {showParticipants && (
                    <ParticipantsDrawer
                        participants={participants}
                        isHost={isHost}
                        muteParticipant={muteParticipant}
                        kickParticipant={kickParticipant}
                        disableVideoParticipant={disableVideoParticipant}
                        raisedHands={raisedHands}
                        lowerHandFor={lowerHandFor}
                    />
                )}

                {showBreakoutRooms && (
                    <BreakoutRoomsDrawer
                        participants={participants}
                        breakoutRooms={breakoutRooms}
                        breakoutActive={breakoutActive}
                        myBreakoutRoom={myBreakoutRoom}
                        isHost={isHost}
                        onCreateRooms={createBreakoutRooms}
                        onEndRooms={endBreakoutRooms}
                        onClose={() => setShowBreakoutRooms(false)}
                    />
                )}

                {showPolls && (
                    <PollsDrawer 
                        isHost={isHost}
                        polls={polls}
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

                {/* Secondary Participants List */}
                <Box sx={{ flex: 1, minWidth: { xs: '100%', xl: 320 }, maxWidth: { xs: '100%', xl: 420 }, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, minmax(0, 1fr))', xl: '1fr' }, gap: 1.5, alignContent: 'start', overflowY: 'auto', maxHeight: '100%' }}>
                    {secondaryParticipants.map((participant) => (
                        <Box key={participant.id} sx={{ minHeight: { xs: 120, sm: 140, xl: 160 } }}>
                            <VideoTile
                                participant={participant}
                                isHost={isHost}
                                isActive={participant.id === activeSpeakerId}
                                onClick={() => setActiveSpeakerId(participant.id)}
                                reactions={reactions[participant.id] || []}
                                stats={peerStats[participant.id]}
                                handRaised={!!raisedHands[participant.id]}
                            />
                        </Box>
                    ))}
                </Box>

                {/* Chat Drawer */}
                {showChat && (
                    <ChatDrawer
                        messages={messages}
                        message={message}
                        setMessage={setMessage}
                        sendMessage={sendMessage}
                        setShowChat={setShowChat}
                        username={username}
                        chatBottomRef={chatBottomRef}
                        chatAnnouncementsOnly={chatAnnouncementsOnly}
                        isHost={isHost}
                    />
                )}
            </Box>

            {/* Actions Bar */}
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: { xs: 1, sm: 2 }, bgcolor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(10px)', borderTop: '1px solid rgba(255,255,255,0.05)', zIndex: 5 }}>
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
                {/* Whiteboard Button */}
                <IconButton onClick={() => setShowWhiteboard(prev => !prev)} sx={{ bgcolor: showWhiteboard ? '#D97500' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: showWhiteboard ? '#b86400' : 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                    <GestureIcon />
                </IconButton>
                {/* Reactions Button */}
                <IconButton onClick={handleEmojiClick} sx={{ bgcolor: Boolean(emojiAnchorEl) ? '#D97500' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: Boolean(emojiAnchorEl) ? '#b86400' : 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                    <EmojiEmotionsIcon />
                </IconButton>
                {/* Raise Hand Button */}
                <Tooltip title={myHandRaised ? 'Lower Hand' : 'Raise Hand'} placement="top">
                    <IconButton onClick={toggleRaiseHand} sx={{ bgcolor: myHandRaised ? '#ffb300' : 'rgba(255,255,255,0.1)', color: myHandRaised ? 'black' : 'white', '&:hover': { bgcolor: myHandRaised ? '#ffa000' : 'rgba(255,255,255,0.2)' }, width: 50, height: 50, position: 'relative' }}>
                        <PanToolIcon />
                        {Object.keys(raisedHands).length > 0 && (
                            <Box sx={{ position: 'absolute', top: -4, right: -4, bgcolor: '#ea4335', borderRadius: '50%', width: 16, height: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Typography sx={{ fontSize: 9, fontWeight: 700, color: 'white', lineHeight: 1 }}>{Object.keys(raisedHands).length}</Typography>
                            </Box>
                        )}
                    </IconButton>
                </Tooltip>
                {/* Breakout Rooms Button (host only) */}
                {isHost && (
                    <Tooltip title="Breakout Rooms" placement="top">
                        <IconButton onClick={() => setShowBreakoutRooms(v => !v)} sx={{ bgcolor: showBreakoutRooms || breakoutActive ? '#D97500' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: showBreakoutRooms || breakoutActive ? '#b86400' : 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                            <MeetingRoomIcon />
                        </IconButton>
                    </Tooltip>
                )}
                {/* Polls Button */}
                <Tooltip title="Polls" placement="top">
                    <IconButton onClick={() => setShowPolls(!showPolls)} sx={{ bgcolor: showPolls ? '#D97500' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: showPolls ? '#b86400' : 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                        <PollIcon />
                    </IconButton>
                </Tooltip>
                {/* Recording Action Button */}
                <IconButton onClick={handleRecording} sx={{ bgcolor: isRecording ? '#ea4335' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: isRecording ? '#d93025' : 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                    {isRecording ? <StopIcon sx={{ animation: 'blink 1.5s infinite' }} /> : <FiberManualRecordIcon />}
                </IconButton>
                <Badge badgeContent={newMessages} max={99} color="error">
                    <IconButton onClick={toggleChat} sx={{ bgcolor: showChat ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)', color: 'white', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' }, width: 50, height: 50 }}>
                        <ChatIcon />
                    </IconButton>
                </Badge>
                <IconButton onClick={handleEndCall} sx={{ bgcolor: '#ea4335', color: 'white', '&:hover': { bgcolor: '#d93025' }, width: 60, height: 50, borderRadius: 8, px: 3, ml: { xs: 0, sm: 2 } }}>
                    <CallEndIcon />
                </IconButton>
            </Box>

            {/* CSS Animation for blinking red recording dot */}
            <style dangerouslySetInnerHTML={{__html: `
                @keyframes blink {
                    0% { opacity: 1.0; }
                    50% { opacity: 0.3; }
                    100% { opacity: 1.0; }
                }
            `}} />

            {/* Reactions Popover */}
            <Popover
                open={Boolean(emojiAnchorEl)}
                anchorEl={emojiAnchorEl}
                onClose={handleEmojiClose}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
                transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                PaperProps={{
                    sx: {
                        bgcolor: '#15151b',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 2,
                        p: 1,
                        display: 'flex',
                        gap: 1,
                        mb: 1
                    }
                }}
            >
                {emojisList.map((emoji) => (
                    <IconButton 
                        key={emoji} 
                        onClick={() => handleSendReaction(emoji)}
                        sx={{ fontSize: '24px', p: 1, '&:hover': { bgcolor: 'rgba(255,255,255,0.05)', transform: 'scale(1.15)' }, transition: 'transform 0.15s ease' }}
                    >
                        {emoji}
                    </IconButton>
                ))}
            </Popover>

            {/* Host Controls Settings Popover */}
            <Popover
                open={Boolean(hostSettingsAnchorEl)}
                anchorEl={hostSettingsAnchorEl}
                onClose={handleHostSettingsClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                PaperProps={{
                    sx: {
                        bgcolor: '#16161f',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 3,
                        p: 2.5,
                        width: 280,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                        mt: 1
                    }
                }}
            >
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'white', borderBottom: '1px solid rgba(255,255,255,0.08)', pb: 1 }}>
                    HOST CONTROLS
                </Typography>
                
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <FormControlLabel
                        control={
                            <Switch 
                                checked={Boolean(waitingRoomEnabled)} 
                                onChange={toggleWaitingRoom} 
                                size="small"
                                sx={{
                                    '& .MuiSwitch-switchBase.Mui-checked': { color: '#FF9839' },
                                    '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#FF9839' }
                                }}
                            />
                        }
                        label={
                            <Box>
                                <Typography variant="body2" sx={{ color: 'white', fontWeight: 600 }}>Waiting Room</Typography>
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block' }}>Approve guests before they join</Typography>
                            </Box>
                        }
                        sx={{ m: 0, alignItems: 'flex-start', gap: 1 }}
                    />

                    <FormControlLabel
                        control={
                            <Switch 
                                checked={Boolean(isLocked)} 
                                onChange={toggleLockRoom} 
                                size="small"
                                sx={{
                                    '& .MuiSwitch-switchBase.Mui-checked': { color: '#FF9839' },
                                    '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#FF9839' }
                                }}
                            />
                        }
                        label={
                            <Box>
                                <Typography variant="body2" sx={{ color: 'white', fontWeight: 600 }}>Lock Meeting</Typography>
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block' }}>Prevent new entries completely</Typography>
                            </Box>
                        }
                        sx={{ m: 0, alignItems: 'flex-start', gap: 1 }}
                    />

                    <FormControlLabel
                        control={
                            <Switch 
                                checked={Boolean(whiteboardLocked)} 
                                onChange={toggleWhiteboardLock} 
                                size="small"
                                sx={{
                                    '& .MuiSwitch-switchBase.Mui-checked': { color: '#FF9839' },
                                    '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#FF9839' }
                                }}
                            />
                        }
                        label={
                            <Box>
                                <Typography variant="body2" sx={{ color: 'white', fontWeight: 600 }}>Lock Whiteboard</Typography>
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block' }}>Only host can draw on whiteboard</Typography>
                            </Box>
                        }
                        sx={{ m: 0, alignItems: 'flex-start', gap: 1 }}
                    />

                    <FormControlLabel
                        control={
                            <Switch 
                                checked={Boolean(chatAnnouncementsOnly)} 
                                onChange={toggleChatAnnouncements} 
                                size="small"
                                sx={{
                                    '& .MuiSwitch-switchBase.Mui-checked': { color: '#FF9839' },
                                    '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#FF9839' }
                                }}
                            />
                        }
                        label={
                            <Box>
                                <Typography variant="body2" sx={{ color: 'white', fontWeight: 600 }}>Announcement Mode</Typography>
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block' }}>Only host can send chat messages</Typography>
                            </Box>
                        }
                        sx={{ m: 0, alignItems: 'flex-start', gap: 1 }}
                    />
                </Box>

                <Button 
                    variant="contained" 
                    fullWidth 
                    onClick={() => { muteAll(); handleHostSettingsClose(); }}
                    sx={{ mt: 1, bgcolor: '#ea4335', '&:hover': { bgcolor: '#d93025' }, textTransform: 'none', borderRadius: 2, fontWeight: 600 }}
                >
                    Mute All Participants
                </Button>
            </Popover>
        </Box>
    );
}
