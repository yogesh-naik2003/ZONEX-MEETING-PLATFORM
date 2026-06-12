import React, { useContext, useEffect, useState } from 'react'
import { AuthContext } from '../contexts/AuthContext'
import { useNavigate } from 'react-router-dom';
import Card from '@mui/material/Card';
import Box from '@mui/material/Box';
import CardContent from '@mui/material/CardContent';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import HomeIcon from '@mui/icons-material/Home';
import Snackbar from '@mui/material/Snackbar';


export default function History() {


    const { getHistoryOfUser } = useContext(AuthContext);

    const [meetings, setMeetings] = useState([])

    const [openSnackbar, setOpenSnackbar] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");

    const routeTo = useNavigate();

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

        const date = new Date(dateString);
        const day = date.getDate().toString().padStart(2, "0");
        const month = (date.getMonth() + 1).toString().padStart(2, "0")
        const year = date.getFullYear();

        return `${day}/${month}/${year}`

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
                        <Card key={i} sx={{ bgcolor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', color: 'white', borderRadius: 3, boxShadow: '0 4px 20px rgba(0,0,0,0.2)' }}>
                            <CardContent>
                                <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: 1 }} gutterBottom>
                                    Meeting Code
                                </Typography>
                                <Typography variant="h5" component="div" sx={{ mb: 2, fontWeight: 'bold', color: '#D97500' }}>
                                    {e.meetingCode}
                                </Typography>
                                <Typography sx={{ color: 'rgba(255,255,255,0.7)', fontSize: 14 }}>
                                    Date: {formatDate(e.date)}
                                </Typography>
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
