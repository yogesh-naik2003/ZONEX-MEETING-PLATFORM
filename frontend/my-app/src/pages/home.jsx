import React, { useContext, useState } from 'react'
import withAuth from '../utils/withAuth'
import { useNavigate } from 'react-router-dom'
import "../App.css";
import { Button, IconButton, TextField } from '@mui/material';
import RestoreIcon from '@mui/icons-material/Restore';
import { AuthContext } from '../contexts/AuthContext';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import KeyboardIcon from '@mui/icons-material/Keyboard';

function HomeComponent() {


    let navigate = useNavigate();
    const [meetingCode, setMeetingCode] = useState("");


    const {addToUserHistory, handleLogout} = useContext(AuthContext);
    const getCleanMeetingCode = (value) => {
        if (!value) return "";

        try {
            const parsedUrl = new URL(value);
            return parsedUrl.pathname.split("/").filter(Boolean).pop() || "";
        } catch (error) {
            return value.trim().replace(/^\/+|\/+$/g, "");
        }
    }

    let handleJoinVideoCall = async () => {
        const cleanCode = getCleanMeetingCode(meetingCode);
        if (!cleanCode) return;

        await addToUserHistory(cleanCode)
        navigate(`/${cleanCode}`)
    }

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#0f0f13', color: 'white' }}>
            {/* Navigation Bar */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: { xs: 2, md: 4 }, py: 2, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                    <Typography variant="h5" sx={{ fontWeight: 'bold', color: '#FF9839', letterSpacing: 1 }}>
                        Zonex
                    </Typography>
                </Box>

                <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 1, md: 2 } }}>
                    <Button 
                        startIcon={<RestoreIcon />} 
                        onClick={() => navigate("/history")}
                        sx={{ color: 'white', textTransform: 'none', display: { xs: 'none', sm: 'flex' } }}
                    >
                        History
                    </Button>
                    <IconButton 
                        onClick={() => navigate("/history")}
                        sx={{ color: 'white', display: { xs: 'flex', sm: 'none' } }}
                    >
                        <RestoreIcon />
                    </IconButton>

                    <Button 
                        variant="outlined"
                        onClick={handleLogout}
                        sx={{ borderColor: '#FF9839', color: '#FF9839', textTransform: 'none', borderRadius: 8, px: 3 }}
                    >
                        Logout
                    </Button>
                </Box>
            </Box>

            {/* Main Hero Section */}
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: 'center', justifyContent: 'center', minHeight: 'calc(100vh - 80px)', p: { xs: 3, md: 8 }, gap: { xs: 6, md: 10 } }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 600 }}>
                    <Typography variant="h3" sx={{ fontWeight: 'bold', lineHeight: 1.2, letterSpacing: '-1px' }}>
                        Premium Video Meetings. <br/> <span style={{ color: '#FF9839' }}>Now free for everyone.</span>
                    </Typography>
                    <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: 'normal', mb: 2 }}>
                        We re-engineered the Zonex service for secure business meetings and made it free and available for all to use.
                    </Typography>
                    
                    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2 }}>
                        <Button 
                            variant="contained" 
                            size="large"
                            startIcon={<VideoCallIcon />}
                            onClick={async () => {
                                const code = Math.random().toString(36).substring(2, 8);
                                await addToUserHistory(code);
                                navigate(`/${code}`);
                            }}
                            sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, borderRadius: 2, textTransform: 'none', fontSize: '1.1rem', py: 1.5, px: 3, boxShadow: '0 4px 15px rgba(217, 117, 0, 0.3)' }}
                        >
                            New Meeting
                        </Button>
                        
                        <Box sx={{ display: 'flex', alignItems: 'center', bgcolor: 'rgba(255,255,255,0.03)', borderRadius: 2, px: 2, border: '1px solid rgba(255,255,255,0.1)', flex: 1 }}>
                            <KeyboardIcon sx={{ color: 'rgba(255,255,255,0.5)', mr: 1 }} />
                            <TextField 
                                onChange={e => setMeetingCode(e.target.value)} 
                                placeholder="Enter a code or link"
                                variant="standard" 
                                InputProps={{ disableUnderline: true, sx: { color: 'white' } }}
                                sx={{ flex: 1 }}
                            />
                            <Button 
                                disabled={!getCleanMeetingCode(meetingCode)} 
                                onClick={handleJoinVideoCall}
                                sx={{ color: getCleanMeetingCode(meetingCode) ? '#FF9839' : 'rgba(255,255,255,0.3)', textTransform: 'none', fontWeight: 'bold' }}
                            >
                                Join
                            </Button>
                        </Box>
                    </Box>
                </Box>

                <Box sx={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
                    <img src="/logo3.png" alt="Zonex Meeting Dashboard" style={{ maxWidth: '100%', height: 'auto', borderRadius: '20px', boxShadow: '0 10px 40px rgba(0,0,0,0.5)' }} />
                </Box>
            </Box>
        </Box>
    )
}


export default withAuth(HomeComponent)
