import React, { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom';
import Card from '@mui/material/Card';
import Box from '@mui/material/Box';
import CardContent from '@mui/material/CardContent';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import HomeIcon from '@mui/icons-material/Home';
import DeleteIcon from '@mui/icons-material/Delete';
import Snackbar from '@mui/material/Snackbar';


export default function History() {


    const { getHistoryOfUser, deleteFromUserHistory } = useContext(AuthContext);

    const [meetings, setMeetings] = useState([])

    const [openSnackbar, setOpenSnackbar] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const routeTo = useNavigate();

    const handleDelete = async (id) => {
        try {
            await deleteFromUserHistory(id);
            setMeetings(prev => prev.filter(m => m._id !== id));
            setErrorMsg("Meeting history deleted successfully.");
            setOpenSnackbar(true);
        } catch (err) {
            setErrorMsg("Failed to delete history item. Please try again.");
            setOpenSnackbar(true);
        }
    };

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const history = await getHistoryOfUser();
                setMeetings(history);
            } catch (err) {
                setErrorMsg("Failed to fetch meeting history. Please try again.");
                setOpenSnackbar(true);
            }
        }

        fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    let formatDate = (dateString) => {
        return new Intl.DateTimeFormat("en-GB", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }).format(new Date(dateString));
    }

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: '#0f0f13', color: 'white', p: { xs: 2, md: 4 } }}>
            {/* Header */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4, borderBottom: '1px solid rgba(255,255,255,0.05)', pb: 2 }}>
                <Typography variant="h5" sx={{ fontWeight: 'bold', color: '#FF9839', letterSpacing: 1 }}>
                    Zonex History
                </Typography>
                <Button 
                    startIcon={<HomeIcon />} 
                    onClick={() => routeTo("/home")}
                    sx={{ color: 'white', textTransform: 'none', borderRadius: 8, px: 3, bgcolor: 'rgba(255,255,255,0.05)', '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' } }}
                >
                    Home
                </Button>
            </Box>

            {/* Content */}
            {meetings.length !== 0 ? (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 3 }}>
                    {meetings.map((e, i) => (
                        <Card key={e._id || i} sx={{ bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', borderRadius: 3, boxShadow: '0 4px 20px rgba(0,0,0,0.2)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <CardContent>
                                <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: 1 }} gutterBottom>
                                    Meeting Code
                                </Typography>
                                <Typography variant="h5" component="div" sx={{ mb: 2, fontWeight: 'bold', color: '#D97500' }}>
                                    {e.meetingCode}
                                </Typography>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                                    <Typography sx={{ color: 'rgba(255,255,255,0.7)', fontSize: 14 }}>
                                        Date: {formatDate(e.date)}
                                    </Typography>
                                    <IconButton 
                                        aria-label="delete history" 
                                        size="small" 
                                        onClick={() => handleDelete(e._id)} 
                                        sx={{ color: '#ff7b72', '&:hover': { bgcolor: 'rgba(234, 67, 53, 0.15)' } }}
                                    >
                                        <DeleteIcon fontSize="small" />
                                    </IconButton>
                                </Box>
                            </CardContent>
                        </Card>
                    ))}
                </Box>
            ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', mt: 10 }}>
                    <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.6)' }}>
                        No meeting history found.
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)', mt: 1 }}>
                        Your past meetings will appear here.
                    </Typography>
                </Box>
            )}
            
            <Snackbar
                open={openSnackbar}
                autoHideDuration={4000}
                onClose={() => setOpenSnackbar(false)}
                message={errorMsg}
            />
        </Box>
    )
}
