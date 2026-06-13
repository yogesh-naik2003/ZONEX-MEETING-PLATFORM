import React, { useState } from 'react';
import { Box, Typography, Popover } from '@mui/material';
import SignalCellularAltIcon from '@mui/icons-material/SignalCellularAlt';
import SignalCellularAlt1BarIcon from '@mui/icons-material/SignalCellularAlt1Bar';
import SignalCellularAlt2BarIcon from '@mui/icons-material/SignalCellularAlt2Bar';
import PanToolIcon from '@mui/icons-material/PanTool';

const SignalIndicator = ({ stats, onClick }) => {
    if (!stats) return null;

    const rtt = stats.rtt ?? 999;
    const loss = stats.packetLoss ?? 100;

    let color = '#71d98a'; // green
    let quality = 'Good';
    let Icon = SignalCellularAltIcon;

    if (rtt > 300 || loss > 10) {
        color = '#ea4335'; // red
        quality = 'Poor';
        Icon = SignalCellularAlt1BarIcon;
    } else if (rtt > 150 || loss > 3) {
        color = '#ffb36b'; // yellow
        quality = 'Fair';
        Icon = SignalCellularAlt2BarIcon;
    }

    return (
        <Box
            onClick={onClick}
            sx={{
                position: 'absolute',
                top: 8,
                right: 8,
                zIndex: 4,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                bgcolor: 'rgba(0,0,0,0.6)',
                borderRadius: 1,
                px: 0.5,
                py: 0.3,
                gap: 0.3
            }}
        >
            <Icon sx={{ fontSize: 14, color }} />
            <Typography sx={{ fontSize: 9, color, fontWeight: 700, lineHeight: 1 }}>{quality}</Typography>
        </Box>
    );
};

export default function VideoTile({
    participant,
    isHost,
    onClick,
    isActive,
    reactions = [],
    customStyles = {},
    stats = null,
    handRaised = false
}) {
    const [statsAnchorEl, setStatsAnchorEl] = useState(null);

    return (
        <Box
            onClick={onClick}
            sx={{
                width: '100%',
                height: '100%',
                borderRadius: 2,
                overflow: 'hidden',
                position: 'relative',
                bgcolor: 'black',
                border: isActive ? '2px solid #FF9839' : '1px solid rgba(255,255,255,0.08)',
                boxShadow: isActive ? '0 0 0 1px rgba(255,152,57,0.35)' : 'none',
                ...customStyles
            }}
        >
            {participant.stream ? (
                <video
                    ref={ref => {
                        if (ref && ref.srcObject !== participant.stream) {
                            ref.srcObject = participant.stream;
                        }
                    }}
                    autoPlay
                    muted={participant.id === "local"}
                    playsInline
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
            ) : (
                <Box sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: '#121216' }}>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)' }}>Video Off</Typography>
                </Box>
            )}

            {/* Floating Emojis */}
            {reactions.map((r) => (
                <span
                    key={r.id}
                    className="floating-emoji"
                    style={{
                        position: 'absolute',
                        bottom: '24px',
                        left: `calc(50% + ${((r.id * 1000) % 80) - 40}px)`,
                        fontSize: '36px',
                        zIndex: 10,
                        pointerEvents: 'none',
                        lineHeight: 1
                    }}
                >
                    {r.emoji}
                </span>
            ))}

            {/* Hand Raised Indicator */}
            {handRaised && (
                <Box
                    sx={{
                        position: 'absolute',
                        top: 8,
                        left: 8,
                        zIndex: 5,
                        bgcolor: 'rgba(255,176,0,0.9)',
                        borderRadius: 1.5,
                        px: 0.8,
                        py: 0.4,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.4,
                        animation: 'pulse-hand 1.5s infinite'
                    }}
                >
                    <PanToolIcon sx={{ fontSize: 14, color: 'white' }} />
                    <Typography sx={{ fontSize: 10, color: 'white', fontWeight: 700, lineHeight: 1 }}>✋ Hand Raised</Typography>
                </Box>
            )}

            {/* Network Quality Indicator (only for remote peers) */}
            {participant.id !== 'local' && (
                <SignalIndicator stats={stats} onClick={(e) => { e.stopPropagation(); setStatsAnchorEl(e.currentTarget); }} />
            )}

            <Typography sx={{ position: 'absolute', bottom: 10, left: 10, bgcolor: 'rgba(0,0,0,0.6)', color: 'white', px: 1.5, py: 0.4, borderRadius: 1, fontSize: 13, zIndex: 1 }}>
                {participant.name}
            </Typography>

            {/* Stats Popover */}
            <Popover
                open={Boolean(statsAnchorEl)}
                anchorEl={statsAnchorEl}
                onClose={() => setStatsAnchorEl(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                onClick={(e) => e.stopPropagation()}
                PaperProps={{
                    sx: {
                        bgcolor: '#16161f',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 2,
                        p: 1.5,
                        minWidth: 180,
                        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                    }
                }}
            >
                <Typography variant="caption" sx={{ color: '#FF9839', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, display: 'block', mb: 1 }}>
                    Connection Stats
                </Typography>
                {stats ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {[
                            { label: 'RTT', value: stats.rtt != null ? `${stats.rtt} ms` : 'N/A' },
                            { label: 'Packet Loss', value: stats.packetLoss != null ? `${stats.packetLoss.toFixed(1)}%` : 'N/A' },
                            { label: 'Resolution', value: stats.resolution || 'N/A' },
                            { label: 'Frame Rate', value: stats.framerate != null ? `${stats.framerate} fps` : 'N/A' },
                        ].map(({ label, value }) => (
                            <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)' }}>{label}</Typography>
                                <Typography variant="caption" sx={{ color: 'white', fontWeight: 600 }}>{value}</Typography>
                            </Box>
                        ))}
                    </Box>
                ) : (
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>No stats yet</Typography>
                )}
            </Popover>
        </Box>
    );
}
