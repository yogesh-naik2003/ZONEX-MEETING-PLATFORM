import React, { useContext, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form';
import withAuth from '../utils/withAuth'
import { useNavigate } from 'react-router-dom'
import "../App.css";
import { Avatar, Button, IconButton, Popover, Snackbar, TextField, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import RestoreIcon from '@mui/icons-material/Restore';
import { AuthContext } from '../contexts/AuthContext';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import KeyboardIcon from '@mui/icons-material/Keyboard';
import PhotoCameraIcon from '@mui/icons-material/PhotoCamera';
import LockResetIcon from '@mui/icons-material/LockReset';
import PersonIcon from '@mui/icons-material/Person';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import EventIcon from '@mui/icons-material/Event';

function HomeComponent() {


    let navigate = useNavigate();
    const [meetingCode, setMeetingCode] = useState("");
    const [profile, setProfile] = useState({ name: "", username: localStorage.getItem("username") || "" });
    const [profileImage, setProfileImage] = useState("");
    const [profileMessage, setProfileMessage] = useState("");
    const [profileError, setProfileError] = useState("");
    const [isProfileUpdating, setIsProfileUpdating] = useState(false);
    const [snackbarOpen, setSnackbarOpen] = useState(false);
    const [profileAnchorEl, setProfileAnchorEl] = useState(null);
    const [scheduledMeetings, setScheduledMeetings] = useState([]);
    const [scheduleModalOpen, setScheduleModalOpen] = useState(false);

    const { register: registerSchedule, handleSubmit: handleSubmitSchedule, reset: resetSchedule } = useForm({
        defaultValues: { title: "", description: "", date: "", time: "" }
    });

    const { register: registerUsername, handleSubmit: handleSubmitUsername, reset: resetUsername } = useForm({
        defaultValues: {
            newUsername: "",
            currentPasswordForUsername: ""
        }
    });

    const { register: registerPassword, handleSubmit: handleSubmitPassword, reset: resetPassword } = useForm({
        defaultValues: {
            currentPasswordForPassword: "",
            newPassword: "",
            confirmPassword: ""
        }
    });


    const {addToUserHistory, changePassword, changeUsername, getUserProfile, handleLogout, scheduleMeeting, getScheduledMeetings} = useContext(AuthContext);

    useEffect(() => {
        const loadProfile = async () => {
            try {
                const data = await getUserProfile();
                setProfile(data);
                localStorage.setItem("username", data.username);

                const savedImage = localStorage.getItem(`profileImage:${data.username}`);
                if (savedImage) {
                    setProfileImage(savedImage);
                }
            } catch (error) {
                const fallbackUsername = localStorage.getItem("username") || "";
                if (fallbackUsername) {
                    setProfile((currentProfile) => ({ ...currentProfile, username: fallbackUsername }));
                    const savedImage = localStorage.getItem(`profileImage:${fallbackUsername}`);
                    if (savedImage) {
                        setProfileImage(savedImage);
                    }
                }
            }
        }

        loadProfile();

        const loadScheduledMeetings = async () => {
            try {
                const meetings = await getScheduledMeetings();
                setScheduledMeetings(meetings);
            } catch (e) {}
        }
        loadScheduledMeetings();
    }, [getUserProfile, getScheduledMeetings]);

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

        if (cleanCode === profile.username) {
            setProfileError("Please enter a valid meeting code. (Your username cannot be used as a meeting code)");
            setSnackbarOpen(true);
            setMeetingCode("");
            return;
        }

        await addToUserHistory(cleanCode)
        navigate(`/meet/${cleanCode}`, { state: { prefillUsername: profile.username } })
    }

    const handleProfileImageChange = (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setProfileError("Please choose an image file.");
            setSnackbarOpen(true);
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            const imageData = reader.result;
            setProfileImage(imageData);

            if (profile.username) {
                localStorage.setItem(`profileImage:${profile.username}`, imageData);
            }

            setProfileMessage("Profile image updated.");
            setProfileError("");
            setSnackbarOpen(true);
        };
        reader.readAsDataURL(file);
    }

    const handlePasswordChange = async (data) => {
        setProfileError("");
        setProfileMessage("");

        const { currentPasswordForPassword, newPassword, confirmPassword } = data;

        if (newPassword.length < 6) {
            setProfileError("New password must be at least 6 characters.");
            setSnackbarOpen(true);
            return;
        }

        if (newPassword !== confirmPassword) {
            setProfileError("New passwords do not match.");
            setSnackbarOpen(true);
            return;
        }

        setIsProfileUpdating(true);

        try {
            const result = await changePassword(currentPasswordForPassword, newPassword);
            setProfileMessage(result.message || "Password changed successfully.");
            resetPassword({ currentPasswordForPassword: "", newPassword: "", confirmPassword: "" });
        } catch (error) {
            setProfileError(error.response?.data?.message || "Password change failed.");
        } finally {
            setIsProfileUpdating(false);
            setSnackbarOpen(true);
        }
    }

    const handleUsernameChange = async (data) => {
        setProfileError("");
        setProfileMessage("");

        const { currentPasswordForUsername, newUsername } = data;

        if (newUsername.trim().length < 3) {
            setProfileError("Username must be at least 3 characters.");
            setSnackbarOpen(true);
            return;
        }

        setIsProfileUpdating(true);

        try {
            const result = await changeUsername(currentPasswordForUsername, newUsername.trim());
            const updatedUsername = result.username || newUsername.trim();
            setProfile((currentProfile) => ({ ...currentProfile, username: updatedUsername }));
            localStorage.setItem("username", updatedUsername);
            resetUsername({ newUsername: "", currentPasswordForUsername: "" });
            setProfileMessage(result.message || "Username changed successfully.");
        } catch (error) {
            setProfileError(error.response?.data?.message || "Username change failed.");
        } finally {
            setIsProfileUpdating(false);
            setSnackbarOpen(true);
        }
    }

    const openProfileMenu = (event) => {
        setProfileAnchorEl(event.currentTarget);
    }

    const closeProfileMenu = () => {
        setProfileAnchorEl(null);
    }

    const handleScheduleSubmit = async (data) => {
        try {
            const code = Math.random().toString(36).substring(2, 8);
            const datetime = new Date(`${data.date}T${data.time}`).toISOString();
            await scheduleMeeting({ title: data.title, description: data.description, date: datetime, meetingCode: code });
            setScheduleModalOpen(false);
            resetSchedule();
            setProfileMessage("Meeting scheduled successfully");
            setSnackbarOpen(true);
            const meetings = await getScheduledMeetings();
            setScheduledMeetings(meetings);
        } catch (error) {
            setProfileError("Failed to schedule meeting");
            setSnackbarOpen(true);
        }
    }

    const generateGoogleCalendarLink = (meeting) => {
        const title = encodeURIComponent(meeting.title);
        const details = encodeURIComponent(meeting.description + `\n\nJoin URL: ${window.location.origin}/meet/${meeting.meetingCode}`);
        const d = new Date(meeting.date);
        const dEnd = new Date(d.getTime() + 60*60*1000);
        const formatStr = (date) => date.toISOString().replace(/-|:|\.\d\d\d/g,"");
        const dates = `${formatStr(d)}/${formatStr(dEnd)}`;
        return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=${dates}`;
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

                    <IconButton onClick={openProfileMenu} sx={{ p: 0.5, border: '1px solid rgba(255,255,255,0.16)' }}>
                        <Avatar src={profileImage} sx={{ width: 38, height: 38, bgcolor: '#D97500' }}>
                            {profile.username ? profile.username.charAt(0).toUpperCase() : <PersonIcon />}
                        </Avatar>
                    </IconButton>
                </Box>
            </Box>

            <Popover
                open={Boolean(profileAnchorEl)}
                anchorEl={profileAnchorEl}
                onClose={closeProfileMenu}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                PaperProps={{
                    sx: {
                        mt: 1.5,
                        width: { xs: 'calc(100vw - 32px)', sm: 380 },
                        bgcolor: '#15151b',
                        color: 'white',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 2,
                        p: 3
                    }
                }}
            >
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ position: 'relative' }}>
                            <Avatar src={profileImage} sx={{ width: 76, height: 76, bgcolor: '#D97500', fontSize: 30 }}>
                                {profile.username ? profile.username.charAt(0).toUpperCase() : <PersonIcon fontSize="large" />}
                            </Avatar>
                            <IconButton component="label" sx={{ position: 'absolute', right: -6, bottom: -6, bgcolor: '#FF9839', color: '#0f0f13', '&:hover': { bgcolor: '#e98620' }, width: 34, height: 34 }}>
                                <PhotoCameraIcon fontSize="small" />
                                <input hidden accept="image/*" type="file" onChange={handleProfileImageChange} />
                            </IconButton>
                        </Box>

                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.5)', letterSpacing: 1 }}>
                                Profile
                            </Typography>
                            <Typography variant="h6" noWrap sx={{ color: 'white', fontWeight: 700 }}>
                                {profile.name || "Zonex User"}
                            </Typography>
                            <Typography variant="body2" noWrap sx={{ color: '#FF9839' }}>
                                @{profile.username || "username"}
                            </Typography>
                        </Box>
                    </Box>

                    <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,0.08)' }} />

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LockResetIcon sx={{ color: '#FF9839' }} />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            Change Username
                        </Typography>
                    </Box>

                    {/* Hidden username field to prevent browser autofill from hijacking the meeting code field */}
                    <input 
                        type="text" 
                        name="hidden-username" 
                        autoComplete="username" 
                        defaultValue={profile.username || ""} 
                        style={{ position: 'absolute', width: 0, height: 0, opacity: 0, overflow: 'hidden' }} 
                        tabIndex={-1}
                        aria-hidden="true"
                    />

                    <TextField
                        placeholder="New username"
                        autoComplete="off"
                        variant="outlined"
                        fullWidth
                        {...registerUsername("newUsername", { required: true })}
                        sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' } }}
                    />
                    <TextField
                        type="password"
                        placeholder="Current password"
                        autoComplete="current-password"
                        variant="outlined"
                        fullWidth
                        {...registerUsername("currentPasswordForUsername", { required: true })}
                        sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' } }}
                    />
                    <Button
                        variant="contained"
                        disabled={isProfileUpdating}
                        onClick={handleSubmitUsername(handleUsernameChange)}
                        sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, borderRadius: 2, textTransform: 'none', py: 1 }}
                    >
                        {isProfileUpdating ? "Updating..." : "Update Username"}
                    </Button>

                    <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,0.08)' }} />

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LockResetIcon sx={{ color: '#FF9839' }} />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            Change Password
                        </Typography>
                    </Box>

                    <TextField
                        type="password"
                        placeholder="Current password"
                        autoComplete="current-password"
                        variant="outlined"
                        fullWidth
                        {...registerPassword("currentPasswordForPassword", { required: true })}
                        sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' } }}
                    />
                    <TextField
                        type="password"
                        placeholder="New password"
                        autoComplete="new-password"
                        variant="outlined"
                        fullWidth
                        {...registerPassword("newPassword", { required: true })}
                        sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' } }}
                    />
                    <TextField
                        type="password"
                        placeholder="Confirm new password"
                        autoComplete="new-password"
                        variant="outlined"
                        fullWidth
                        {...registerPassword("confirmPassword", { required: true })}
                        sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' } }}
                    />

                    <Button
                        variant="contained"
                        disabled={isProfileUpdating}
                        onClick={handleSubmitPassword(handlePasswordChange)}
                        sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, borderRadius: 2, textTransform: 'none', py: 1 }}
                    >
                        {isProfileUpdating ? "Updating..." : "Update Password"}
                    </Button>
                </Box>
            </Popover>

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
                                navigate(`/meet/${code}`, { state: { prefillUsername: profile.username } });
                            }}
                            sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, borderRadius: 2, textTransform: 'none', fontSize: '1.1rem', py: 1.5, px: 3, boxShadow: '0 4px 15px rgba(217, 117, 0, 0.3)' }}
                        >
                            New Meeting
                        </Button>

                        <Button 
                            variant="outlined" 
                            size="large"
                            startIcon={<CalendarTodayIcon />}
                            onClick={() => setScheduleModalOpen(true)}
                            sx={{ borderColor: '#FF9839', color: '#FF9839', '&:hover': { borderColor: '#b86400', color: '#b86400' }, borderRadius: 2, textTransform: 'none', fontSize: '1.1rem', py: 1.5, px: 3 }}
                        >
                            Schedule
                        </Button>
                        
                        <Box sx={{ display: 'flex', alignItems: 'center', bgcolor: 'rgba(255,255,255,0.03)', borderRadius: 2, px: 2, border: '1px solid rgba(255,255,255,0.1)', flex: 1 }}>
                            <KeyboardIcon sx={{ color: 'rgba(255,255,255,0.5)', mr: 1 }} />
                            <TextField 
                                value={meetingCode}
                                onChange={e => setMeetingCode(e.target.value)} 
                                placeholder="Enter a code or link"
                                name="meeting-code-or-link"
                                autoComplete="off"
                                variant="standard" 
                                InputProps={{ disableUnderline: true, sx: { color: 'white' } }}
                                inputProps={{ autoComplete: 'off' }}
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

            {/* Upcoming Meetings Section */}
            {scheduledMeetings.length > 0 && (
                <Box sx={{ px: { xs: 3, md: 8 }, pb: 8 }}>
                    <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 3 }}>Upcoming Meetings</Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 800 }}>
                        {scheduledMeetings.map((meeting) => (
                            <Box key={meeting._id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: 'rgba(255,255,255,0.05)', p: 3, borderRadius: 2 }}>
                                <Box>
                                    <Typography variant="h6" sx={{ color: '#FF9839', fontWeight: 'bold' }}>{meeting.title}</Typography>
                                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.7)', mb: 1 }}>{new Date(meeting.date).toLocaleString()}</Typography>
                                    <Typography variant="body2">{meeting.description}</Typography>
                                </Box>
                                <Box sx={{ display: 'flex', gap: 2 }}>
                                    <Button 
                                        variant="outlined" 
                                        startIcon={<EventIcon />}
                                        href={generateGoogleCalendarLink(meeting)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        sx={{ borderColor: 'rgba(255,255,255,0.2)', color: 'white', textTransform: 'none' }}
                                    >
                                        Add to Calendar
                                    </Button>
                                    <Button 
                                        variant="contained" 
                                        onClick={async () => {
                                            await addToUserHistory(meeting.meetingCode);
                                            navigate(`/meet/${meeting.meetingCode}`, { state: { prefillUsername: profile.username } });
                                        }}
                                        sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, textTransform: 'none' }}
                                    >
                                        Join
                                    </Button>
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </Box>
            )}

            {/* Schedule Meeting Modal */}
            <Dialog open={scheduleModalOpen} onClose={() => setScheduleModalOpen(false)} PaperProps={{ sx: { bgcolor: '#15151b', color: 'white', border: '1px solid rgba(255,255,255,0.1)', minWidth: 400 } }}>
                <DialogTitle sx={{ fontWeight: 'bold', color: '#FF9839' }}>Schedule a Meeting</DialogTitle>
                <DialogContent>
                    <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
                        <TextField 
                            label="Meeting Title" 
                            variant="outlined" 
                            fullWidth 
                            {...registerSchedule("title", { required: true })}
                            sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' }, '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' } }}
                        />
                        <Box sx={{ display: 'flex', gap: 2 }}>
                            <TextField 
                                label="Date" 
                                type="date" 
                                InputLabelProps={{ shrink: true }} 
                                fullWidth 
                                {...registerSchedule("date", { required: true })}
                                sx={{ input: { color: 'white', colorScheme: 'dark' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' }, '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' } }}
                            />
                            <TextField 
                                label="Time" 
                                type="time" 
                                InputLabelProps={{ shrink: true }} 
                                fullWidth 
                                {...registerSchedule("time", { required: true })}
                                sx={{ input: { color: 'white', colorScheme: 'dark' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' }, '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' } }}
                            />
                        </Box>
                        <TextField 
                            label="Description (Optional)" 
                            multiline 
                            rows={3} 
                            variant="outlined" 
                            fullWidth 
                            {...registerSchedule("description")}
                            sx={{ '& .MuiInputBase-input': { color: 'white' }, '& .MuiOutlinedInput-root fieldset': { borderColor: 'rgba(255,255,255,0.18)' }, '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' } }}
                        />
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button onClick={() => setScheduleModalOpen(false)} sx={{ color: 'rgba(255,255,255,0.5)', textTransform: 'none' }}>Cancel</Button>
                    <Button onClick={handleSubmitSchedule(handleScheduleSubmit)} variant="contained" sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, textTransform: 'none' }}>Schedule</Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbarOpen}
                autoHideDuration={3500}
                onClose={() => setSnackbarOpen(false)}
                message={profileError || profileMessage}
            />
        </Box>
    )
}


export default withAuth(HomeComponent)
