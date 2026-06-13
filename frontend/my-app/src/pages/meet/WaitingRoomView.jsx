import React from 'react';
import { Box, Typography } from '@mui/material';

export default function WaitingRoomView() {
    return (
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
    );
}
