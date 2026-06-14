import React from 'react';
import { Box, Typography, IconButton, Button, TextField, LinearProgress } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';

export default function PollsDrawer({
    isHost,
    polls,
    setShowPolls,
    newPollQuestion,
    setNewPollQuestion,
    newPollOptions,
    setNewPollOptions,
    handleCreatePoll,
    handleVotePoll,
    handleEndPoll
}) {
    const activePolls = Object.values(polls).filter(p => p.active);
    const pastPolls = Object.values(polls).filter(p => !p.active);

    return (
        <Box sx={{ width: 320, height: '100%', bgcolor: '#15151b', borderLeft: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <Typography variant="h6" sx={{ color: 'white', fontWeight: 600 }}>Polls</Typography>
                <IconButton onClick={() => setShowPolls(false)} sx={{ color: 'rgba(255,255,255,0.5)' }}>
                    <CloseIcon />
                </IconButton>
            </Box>

            <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
                {/* Host Create Poll Section */}
                {isHost && (
                    <Box sx={{ bgcolor: 'rgba(255,255,255,0.03)', p: 2, borderRadius: 2, border: '1px solid rgba(255,255,255,0.05)' }}>
                        <Typography variant="subtitle2" sx={{ color: '#FF9839', fontWeight: 'bold', mb: 1.5 }}>Create a Poll</Typography>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Ask a question..."
                            value={newPollQuestion}
                            onChange={(e) => setNewPollQuestion(e.target.value)}
                            sx={{ mb: 1.5, input: { color: 'white' }, '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: 'rgba(255,255,255,0.2)' } } }}
                        />
                        {newPollOptions.map((opt, idx) => (
                            <TextField
                                key={idx}
                                fullWidth
                                size="small"
                                placeholder={`Option ${idx + 1}`}
                                value={opt}
                                onChange={(e) => {
                                    const next = [...newPollOptions];
                                    next[idx] = e.target.value;
                                    setNewPollOptions(next);
                                }}
                                sx={{ mb: 1, input: { color: 'white' }, '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: 'rgba(255,255,255,0.2)' } } }}
                            />
                        ))}
                        <Button 
                            startIcon={<AddCircleOutlineIcon />} 
                            onClick={() => setNewPollOptions([...newPollOptions, ""])}
                            sx={{ color: '#71d98a', textTransform: 'none', mb: 1.5 }}
                        >
                            Add Option
                        </Button>
                        <Button 
                            fullWidth 
                            variant="contained" 
                            onClick={handleCreatePoll}
                            sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, textTransform: 'none' }}
                        >
                            Start Poll
                        </Button>
                    </Box>
                )}

                {/* Active Polls */}
                {activePolls.length > 0 && (
                    <Box>
                        <Typography variant="subtitle2" sx={{ color: 'white', mb: 1, fontWeight: 'bold' }}>Active Polls</Typography>
                        {activePolls.map(poll => (
                            <Box key={poll.id} sx={{ bgcolor: 'rgba(255,255,255,0.05)', p: 2, borderRadius: 2, mb: 2 }}>
                                <Typography variant="body1" sx={{ color: 'white', mb: 2 }}>{poll.question}</Typography>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    {poll.options.map((opt, idx) => {
                                        const votes = poll.voteCounts ? poll.voteCounts[idx] || 0 : 0;
                                        const percentage = poll.totalVotes ? (votes / poll.totalVotes) * 100 : 0;
                                        const hasVoted = poll.myVote !== undefined;
                                        const isMyVote = poll.myVote === idx;
                                        return (
                                            <Box key={idx} onClick={() => !hasVoted && handleVotePoll(poll.id, idx)} sx={{ cursor: hasVoted ? 'default' : 'pointer', position: 'relative', bgcolor: isMyVote ? 'rgba(217, 117, 0, 0.2)' : 'rgba(255,255,255,0.05)', border: isMyVote ? '1px solid #D97500' : '1px solid transparent', borderRadius: 1, p: 1, overflow: 'hidden' }}>
                                                {hasVoted && (
                                                    <LinearProgress variant="determinate" value={percentage} sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.1, bgcolor: 'transparent', '& .MuiLinearProgress-bar': { bgcolor: '#D97500' } }} />
                                                )}
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
                                                    <Typography variant="body2" sx={{ color: 'white' }}>{opt}</Typography>
                                                    {hasVoted && (
                                                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)' }}>{Math.round(percentage)}% ({votes})</Typography>
                                                    )}
                                                </Box>
                                            </Box>
                                        )
                                    })}
                                </Box>
                                {isHost && (
                                    <Button size="small" onClick={() => handleEndPoll(poll.id)} sx={{ mt: 2, color: '#ff7b72', textTransform: 'none', border: '1px solid rgba(255,123,114,0.3)' }} fullWidth>
                                        End Poll
                                    </Button>
                                )}
                            </Box>
                        ))}
                    </Box>
                )}

                {/* Past Polls */}
                {pastPolls.length > 0 && (
                    <Box>
                        <Typography variant="subtitle2" sx={{ color: 'rgba(255,255,255,0.5)', mb: 1, fontWeight: 'bold' }}>Past Polls</Typography>
                        {pastPolls.map(poll => (
                            <Box key={poll.id} sx={{ bgcolor: 'rgba(255,255,255,0.02)', p: 2, borderRadius: 2, mb: 2, opacity: 0.7 }}>
                                <Typography variant="body2" sx={{ color: 'white', mb: 1 }}>{poll.question}</Typography>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    {poll.options.map((opt, idx) => {
                                        const votes = poll.voteCounts ? poll.voteCounts[idx] || 0 : 0;
                                        const percentage = poll.totalVotes ? (votes / poll.totalVotes) * 100 : 0;
                                        return (
                                            <Box key={idx} sx={{ position: 'relative', bgcolor: 'rgba(255,255,255,0.05)', borderRadius: 1, p: 0.5, px: 1 }}>
                                                <LinearProgress variant="determinate" value={percentage} sx={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.1, bgcolor: 'transparent', '& .MuiLinearProgress-bar': { bgcolor: 'white' } }} />
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
                                                    <Typography variant="caption" sx={{ color: 'white' }}>{opt}</Typography>
                                                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)' }}>{votes}</Typography>
                                                </Box>
                                            </Box>
                                        )
                                    })}
                                </Box>
                            </Box>
                        ))}
                    </Box>
                )}
            </Box>
        </Box>
    );
}
