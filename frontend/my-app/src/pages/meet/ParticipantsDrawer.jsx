import React from 'react';
import { Box, IconButton, Typography, Tooltip } from '@mui/material';
import MicOffIcon from '@mui/icons-material/MicOff';
import VideocamOffIcon from '@mui/icons-material/VideocamOff';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import PanToolIcon from '@mui/icons-material/PanTool';

export default function ParticipantsDrawer({
    participants,
    isHost,
    muteParticipant,
    kickParticipant,
    disableVideoParticipant,
    raisedHands = {},
    lowerHandFor
}) {
    return (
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
                        <Box sx={{ minWidth: 0, display: 'flex', alignItems: 'center', gap: 0.8 }}>
                            <Box>
                                <Typography variant="body2" sx={{ color: 'white', fontWeight: 600 }} noWrap>
                                    {participant.name}
                                </Typography>
                                <Typography variant="caption" sx={{ color: participant.role === "host" ? '#71d98a' : '#ffb36b' }}>
                                    {participant.role === "host" ? "Host" : "Guest"}
                                </Typography>
                            </Box>
                            {raisedHands[participant.id] && (
                                <Tooltip title={isHost ? 'Lower hand' : 'Hand raised'}>
                                    <IconButton
                                        size="small"
                                        onClick={isHost && lowerHandFor ? () => lowerHandFor(participant.id) : undefined}
                                        sx={{ color: '#ffb300', p: 0.3, '&:hover': isHost ? { bgcolor: 'rgba(255,179,0,0.1)' } : {} }}
                                    >
                                        <PanToolIcon sx={{ fontSize: 14 }} />
                                    </IconButton>
                                </Tooltip>
                            )}
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                            {isHost && participant.id !== "local" && (
                                <>
                                    <Tooltip title="Force Mute Audio">
                                        <IconButton size="small" onClick={() => muteParticipant(participant.id)} sx={{ color: '#FF9839', '&:hover': { bgcolor: 'rgba(255,152,57,0.1)' } }}>
                                            <MicOffIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Force Stop Video">
                                        <IconButton size="small" onClick={() => disableVideoParticipant(participant.id)} sx={{ color: '#FF9839', '&:hover': { bgcolor: 'rgba(255,152,57,0.1)' } }}>
                                            <VideocamOffIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                    <Tooltip title="Remove Participant">
                                        <IconButton size="small" onClick={() => kickParticipant(participant.id)} sx={{ color: '#ff7b72', '&:hover': { bgcolor: 'rgba(234,67,53,0.1)' } }}>
                                            <RemoveCircleOutlineIcon fontSize="small" />
                                        </IconButton>
                                    </Tooltip>
                                </>
                            )}
                        </Box>
                    </Box>
                ))}
            </Box>
        </Box>
    );
}
