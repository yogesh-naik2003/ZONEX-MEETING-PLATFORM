import React from 'react';
import {
    Box,
    Button,
    IconButton,
    TextField,
    Typography
} from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import ShuffleIcon from '@mui/icons-material/Shuffle';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import ShareIcon from '@mui/icons-material/Share';

export default function LobbyView({
    localVideoRef,
    videoAvailable,
    audioAvailable,
    video,
    audio,
    handleVideo,
    handleAudio,
    username,
    setUsername,
    meetingCodeInput,
    setMeetingCodeInput,
    handleApplyMeetingCode,
    meetingCodeError,
    handleGenerateMeetingCode,
    getMeetingLink,
    handleCopyMeetingLink,
    handleShareMeetingLink,
    connect,
    isMeetingCodeValid,
    cleanMeetingCode
}) {
    return (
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
    );
}
