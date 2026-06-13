import React, { useState, useMemo } from 'react';
import { Box, Button, IconButton, Typography, Chip, TextField, Divider } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import MeetingRoomIcon from '@mui/icons-material/MeetingRoom';
import ShuffleIcon from '@mui/icons-material/Shuffle';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import CallMergeIcon from '@mui/icons-material/CallMerge';

export default function BreakoutRoomsDrawer({
    participants,
    breakoutRooms,
    breakoutActive,
    myBreakoutRoom,
    isHost,
    onCreateRooms,
    onEndRooms,
    onClose,
    socket,
    meetingLink
}) {
    const [roomCount, setRoomCount] = useState(2);
    const [draftRooms, setDraftRooms] = useState(null); // null means not yet drafted

    const guestParticipants = useMemo(() => participants.filter(p => p.id !== 'local'), [participants]);

    const handleAutoAssign = () => {
        const count = Math.max(1, Math.min(roomCount, guestParticipants.length || 1));
        const rooms = Array.from({ length: count }, (_, i) => ({
            id: `breakout-${i + 1}`,
            name: `Room ${i + 1}`,
            members: []
        }));

        // Shuffle participants
        const shuffled = [...guestParticipants].sort(() => Math.random() - 0.5);
        shuffled.forEach((p, idx) => {
            rooms[idx % count].members.push(p.id);
        });

        setDraftRooms(rooms);
    };

    const handleMoveMember = (memberId, fromRoomId, toRoomId) => {
        setDraftRooms(prev => prev.map(room => {
            if (room.id === fromRoomId) {
                return { ...room, members: room.members.filter(m => m !== memberId) };
            }
            if (room.id === toRoomId) {
                return { ...room, members: [...room.members, memberId] };
            }
            return room;
        }));
    };

    const handleStart = () => {
        if (!draftRooms) return;
        onCreateRooms(draftRooms);
    };

    const handleEnd = () => {
        onEndRooms();
        setDraftRooms(null);
    };

    const getParticipantName = (id) => {
        const p = participants.find(p => p.id === id);
        return p?.name || id.slice(0, 6);
    };

    const allRooms = breakoutActive
        ? Object.entries(breakoutRooms).map(([id, r]) => ({ id, ...r }))
        : (draftRooms || []);

    return (
        <Box sx={{
            width: { xs: '100%', sm: 360 },
            display: 'flex',
            flexDirection: 'column',
            bgcolor: 'rgba(15,15,19,0.97)',
            borderRadius: { xs: 0, sm: 2 },
            border: '1px solid rgba(255,255,255,0.1)',
            position: { xs: 'absolute', sm: 'relative' },
            inset: { xs: 0, sm: 'auto' },
            zIndex: 10,
            backdropFilter: 'blur(10px)',
            boxShadow: '-5px 0 20px rgba(0,0,0,0.5)',
            maxHeight: '100%',
            overflow: 'hidden'
        }}>
            {/* Header */}
            <Box sx={{ p: 2, borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <MeetingRoomIcon sx={{ color: '#FF9839', fontSize: 20 }} />
                    <Typography variant="h6" sx={{ fontWeight: 'bold', fontSize: 16 }}>Breakout Rooms</Typography>
                </Box>
                <IconButton size="small" sx={{ color: 'white' }} onClick={onClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Box>

            <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {/* My assigned room (non-host view or host view) */}
                {myBreakoutRoom && (
                    <Box sx={{ bgcolor: 'rgba(255,152,57,0.12)', border: '1px solid rgba(255,152,57,0.35)', borderRadius: 2, p: 1.5 }}>
                        <Typography variant="caption" sx={{ color: '#FF9839', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Your Room</Typography>
                        <Typography sx={{ color: 'white', fontWeight: 600, mt: 0.5 }}>{myBreakoutRoom.roomName}</Typography>
                    </Box>
                )}

                {/* Active breakout rooms */}
                {breakoutActive ? (
                    <>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                            Active Rooms ({allRooms.length})
                        </Typography>
                        {allRooms.map((room) => (
                            <Box key={room.id} sx={{ bgcolor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 2, p: 1.5 }}>
                                <Typography sx={{ color: '#FF9839', fontWeight: 700, fontSize: 13, mb: 0.8 }}>{room.name}</Typography>
                                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                    {(room.members || []).length === 0 ? (
                                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)' }}>No participants</Typography>
                                    ) : (
                                        (room.members || []).map(memberId => (
                                            <Chip
                                                key={memberId}
                                                label={getParticipantName(memberId)}
                                                size="small"
                                                sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: 'white', fontSize: 11, height: 22 }}
                                            />
                                        ))
                                    )}
                                </Box>
                            </Box>
                        ))}

                        {isHost && (
                            <Button
                                variant="contained"
                                startIcon={<CallMergeIcon />}
                                fullWidth
                                onClick={handleEnd}
                                sx={{ mt: 1, bgcolor: '#ea4335', '&:hover': { bgcolor: '#d93025' }, textTransform: 'none', borderRadius: 2, fontWeight: 600 }}
                            >
                                End Breakout Rooms
                            </Button>
                        )}
                    </>
                ) : isHost ? (
                    <>
                        {/* Room count selector */}
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography sx={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, flexShrink: 0 }}>Number of rooms:</Typography>
                            <TextField
                                type="number"
                                value={roomCount}
                                onChange={(e) => setRoomCount(Math.max(1, Math.min(10, Number(e.target.value))))}
                                size="small"
                                inputProps={{ min: 1, max: 10 }}
                                sx={{
                                    width: 70,
                                    '& input': { color: 'white', textAlign: 'center' },
                                    '& .MuiOutlinedInput-root': {
                                        '& fieldset': { borderColor: 'rgba(255,255,255,0.2)' },
                                        '&:hover fieldset': { borderColor: '#FF9839' },
                                        '&.Mui-focused fieldset': { borderColor: '#FF9839' }
                                    }
                                }}
                            />
                            <Button
                                variant="outlined"
                                size="small"
                                startIcon={<ShuffleIcon />}
                                onClick={handleAutoAssign}
                                sx={{ color: '#FF9839', borderColor: '#FF9839', textTransform: 'none', '&:hover': { borderColor: '#b86400' }, flexShrink: 0 }}
                            >
                                Auto-assign
                            </Button>
                        </Box>

                        {/* Draft rooms */}
                        {draftRooms && draftRooms.length > 0 && (
                            <>
                                <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)' }} />
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                                    Preview — Drag members between rooms
                                </Typography>
                                {draftRooms.map((room) => (
                                    <Box key={room.id} sx={{ bgcolor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 2, p: 1.5 }}>
                                        <Typography sx={{ color: '#FF9839', fontWeight: 700, fontSize: 13, mb: 0.8 }}>{room.name}</Typography>
                                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                            {room.members.length === 0 ? (
                                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)' }}>No participants</Typography>
                                            ) : (
                                                room.members.map(memberId => {
                                                    const otherRooms = draftRooms.filter(r => r.id !== room.id);
                                                    return (
                                                        <Chip
                                                            key={memberId}
                                                            label={getParticipantName(memberId)}
                                                            size="small"
                                                            onDelete={otherRooms.length > 0 ? () => {
                                                                // Move to next room
                                                                const targetIdx = (draftRooms.findIndex(r => r.id === room.id) + 1) % draftRooms.length;
                                                                handleMoveMember(memberId, room.id, draftRooms[targetIdx].id);
                                                            } : undefined}
                                                            deleteIcon={otherRooms.length > 0 ? <span style={{ fontSize: 10, color: '#FF9839', cursor: 'pointer', padding: '0 4px' }}>↔</span> : undefined}
                                                            sx={{ bgcolor: 'rgba(255,152,57,0.15)', color: 'white', fontSize: 11, height: 22, '& .MuiChip-deleteIcon': { color: '#FF9839' } }}
                                                        />
                                                    );
                                                })
                                            )}
                                        </Box>
                                    </Box>
                                ))}
                            </>
                        )}

                        {draftRooms && (
                            <Button
                                variant="contained"
                                startIcon={<PlayArrowIcon />}
                                fullWidth
                                onClick={handleStart}
                                disabled={!draftRooms.some(r => r.members.length > 0)}
                                sx={{ mt: 1, bgcolor: '#FF9839', '&:hover': { bgcolor: '#b86400' }, textTransform: 'none', borderRadius: 2, fontWeight: 600, '&.Mui-disabled': { bgcolor: 'rgba(255,152,57,0.3)', color: 'rgba(255,255,255,0.5)' } }}
                            >
                                Start Breakout Rooms
                            </Button>
                        )}

                        {!draftRooms && guestParticipants.length === 0 && (
                            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)', textAlign: 'center', mt: 2 }}>
                                No participants to assign yet. Wait for guests to join.
                            </Typography>
                        )}
                    </>
                ) : (
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)', textAlign: 'center', mt: 4 }}>
                        No active breakout rooms.
                    </Typography>
                )}
            </Box>
        </Box>
    );
}
