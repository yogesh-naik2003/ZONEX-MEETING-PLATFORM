import React, { useRef, useState } from 'react';
import { Box, Button, IconButton, TextField, Typography, LinearProgress, Tooltip } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import axios from 'axios';
import server from '../../environment';

const parseTextStyles = (text) => {
    const inlineRegex = /(\*\*.*?\*\*|\*.*?\*|`.*?`)/g;
    const parts = text.split(inlineRegex);

    return parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={idx} style={{ fontWeight: 'bold' }}>{part.slice(2, -2)}</strong>;
        } else if (part.startsWith('*') && part.endsWith('*')) {
            return <em key={idx} style={{ fontStyle: 'italic' }}>{part.slice(1, -1)}</em>;
        } else if (part.startsWith('`') && part.endsWith('`')) {
            return (
                <code 
                    key={idx} 
                    style={{ 
                        fontFamily: 'monospace', 
                        backgroundColor: 'rgba(0, 0, 0, 0.25)', 
                        padding: '2px 5px', 
                        borderRadius: '4px', 
                        color: '#ffcda3', 
                        fontSize: '0.9em' 
                    }}
                >
                    {part.slice(1, -1)}
                </code>
            );
        }
        return part;
    });
};

const parseInlineMarkdown = (text) => {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const tokens = [];
    let lastIndex = 0;
    let match;

    while ((match = urlRegex.exec(text)) !== null) {
        const index = match.index;
        const before = text.substring(lastIndex, index);
        const url = match[1];

        if (before) {
            tokens.push({ type: 'text', content: before });
        }
        
        const isImage = /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(url) || url.startsWith('data:image/');
        tokens.push({ type: 'url', content: url, isImage });
        lastIndex = urlRegex.lastIndex;
    }

    if (lastIndex < text.length) {
        tokens.push({ type: 'text', content: text.substring(lastIndex) });
    }

    if (tokens.length === 0) {
        return parseTextStyles(text);
    }

    return tokens.map((token, idx) => {
        if (token.type === 'url') {
            if (token.isImage) {
                return (
                    <Box key={idx} sx={{ my: 0.5, display: 'block' }}>
                        <a href={token.content} target="_blank" rel="noopener noreferrer" style={{ color: '#FF9839', textDecoration: 'underline', wordBreak: 'break-all', fontSize: '12px' }}>
                            {token.content}
                        </a>
                        <img 
                            src={token.content} 
                            alt="Shared preview" 
                            style={{ 
                                maxWidth: '100%', 
                                maxHeight: '160px', 
                                borderRadius: '8px', 
                                display: 'block', 
                                marginTop: '4px',
                                border: '1px solid rgba(255,255,255,0.1)',
                                objectFit: 'contain'
                            }} 
                        />
                    </Box>
                );
            } else {
                return (
                    <a key={idx} href={token.content} target="_blank" rel="noopener noreferrer" style={{ color: '#FF9839', textDecoration: 'underline', wordBreak: 'break-all' }}>
                        {token.content}
                    </a>
                );
            }
        } else {
            return <span key={idx}>{parseTextStyles(token.content)}</span>;
        }
    });
};

const MarkdownRenderer = ({ text }) => {
    if (!text) return null;

    const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = codeBlockRegex.exec(text)) !== null) {
        const index = match.index;
        const before = text.substring(lastIndex, index);
        const lang = match[1];
        const code = match[2];

        if (before) {
            parts.push({ type: 'text', content: before });
        }
        parts.push({ type: 'code-block', lang, content: code });
        lastIndex = codeBlockRegex.lastIndex;
    }

    if (lastIndex < text.length) {
        parts.push({ type: 'text', content: text.substring(lastIndex) });
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {parts.map((part, idx) => {
                if (part.type === 'code-block') {
                    return (
                        <Box
                            key={idx}
                            sx={{
                                bgcolor: '#121216',
                                borderRadius: 1.5,
                                border: '1px solid rgba(255,255,255,0.08)',
                                p: 1,
                                my: 0.5,
                                fontFamily: 'monospace',
                                fontSize: '0.8rem',
                                color: '#a9b2c3',
                                overflowX: 'auto',
                                position: 'relative'
                            }}
                        >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5, borderBottom: '1px solid rgba(255,255,255,0.05)', pb: 0.5 }}>
                                <Typography variant="caption" sx={{ color: '#FF9839', fontWeight: 'bold', fontSize: '10px' }}>
                                    {part.lang ? part.lang.toUpperCase() : 'CODE'}
                                </Typography>
                                <Button
                                    size="small"
                                    onClick={() => navigator.clipboard.writeText(part.content)}
                                    sx={{ minWidth: 0, p: 0, color: 'rgba(255,255,255,0.5)', textTransform: 'none', fontSize: '9px', '&:hover': { color: '#FF9839' } }}
                                >
                                    Copy
                                </Button>
                            </Box>
                            <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{part.content}</pre>
                        </Box>
                    );
                } else {
                    return (
                        <Typography key={idx} variant="body2" component="div" sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
                            {parseInlineMarkdown(part.content)}
                        </Typography>
                    );
                }
            })}
        </Box>
    );
};

export default function ChatDrawer({
    messages,
    message,
    setMessage,
    sendMessage,
    setShowChat,
    username,
    chatBottomRef,
    chatAnnouncementsOnly = false,
    isHost = false
}) {
    const fileInputRef = useRef(null);
    const [uploadProgress, setUploadProgress] = useState(null); // null = idle, 0-100 = uploading
    const [uploadError, setUploadError] = useState('');

    const handleFileSelect = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 25 * 1024 * 1024) {
            setUploadError('File exceeds 25 MB limit.');
            return;
        }
        setUploadError('');
        setUploadProgress(0);
        const formData = new FormData();
        formData.append('file', file);
        try {
            const response = await axios.post(`${server}/api/v1/users/upload_file`, formData, {
                withCredentials: true,
                headers: { 'Content-Type': 'multipart/form-data' },
                onUploadProgress: (progressEvent) => {
                    const pct = Math.round((progressEvent.loaded / progressEvent.total) * 100);
                    setUploadProgress(pct);
                }
            });
            const { url, filename } = response.data;
            // Send the file URL as a chat message
            sendMessage(url, filename);
        } catch (err) {
            setUploadError('Upload failed. Please try again.');
        } finally {
            setUploadProgress(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    return (
        <Box sx={{ width: { xs: '100%', sm: 360 }, display: 'flex', flexDirection: 'column', bgcolor: 'rgba(15,15,19,0.97)', borderRadius: { xs: 0, sm: 2 }, border: '1px solid rgba(255,255,255,0.1)', position: { xs: 'absolute', sm: 'relative' }, inset: { xs: 0, sm: 'auto' }, zIndex: 10, backdropFilter: 'blur(10px)', boxShadow: '-5px 0 20px rgba(0,0,0,0.5)' }}>
            <Box sx={{ p: 2, borderBottom: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6" sx={{ fontWeight: 'bold' }}>Meeting Chat</Typography>
                <IconButton size="small" sx={{ color: 'white' }} onClick={() => setShowChat(false)}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </Box>

            <Box sx={{ flex: 1, overflowY: 'auto', p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {messages.length !== 0 ? messages.map((item, index) => (
                    <Box key={`${item.sender}-${index}`} sx={{ alignSelf: item.sender === username ? 'flex-end' : 'flex-start', bgcolor: item.sender === username ? '#D97500' : 'rgba(255,255,255,0.1)', px: 2, py: 1, borderRadius: 2, maxWidth: '85%' }}>
                        <Typography variant="caption" sx={{ fontWeight: 'bold', color: 'rgba(255,255,255,0.7)', display: 'block', mb: 0.5 }}>{item.sender}</Typography>
                        <MarkdownRenderer text={item.data} />
                    </Box>
                )) : (
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center', mt: 4 }}>No messages yet</Typography>
                )}
                <Box ref={chatBottomRef} />
            </Box>

            {uploadProgress !== null && (
                <Box sx={{ px: 2, pb: 0.5 }}>
                    <LinearProgress variant="determinate" value={uploadProgress} sx={{ height: 3, borderRadius: 2, bgcolor: 'rgba(255,255,255,0.1)', '& .MuiLinearProgress-bar': { bgcolor: '#FF9839' } }} />
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', fontSize: 10 }}>Uploading... {uploadProgress}%</Typography>
                </Box>
            )}
            {uploadError && (
                <Typography variant="caption" sx={{ color: '#ff7b72', px: 2, pb: 0.5, display: 'block' }}>{uploadError}</Typography>
            )}
            <Box sx={{ p: 2, borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', gap: 1, alignItems: 'center' }}>
                {/* Hidden file input */}
                <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFileSelect} />
                <Tooltip title="Attach File (max 25MB)" placement="top">
                    <span>
                        <IconButton
                            size="small"
                            disabled={(chatAnnouncementsOnly && !isHost) || uploadProgress !== null}
                            onClick={() => fileInputRef.current?.click()}
                            sx={{ color: 'rgba(255,255,255,0.5)', '&:hover': { color: '#FF9839', bgcolor: 'rgba(255,152,57,0.1)' }, '&.Mui-disabled': { color: 'rgba(255,255,255,0.2)' } }}
                        >
                            <AttachFileIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <TextField
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={chatAnnouncementsOnly && !isHost ? "Only hosts can send messages." : "Type a message..."}
                    variant="outlined"
                    size="small"
                    fullWidth
                    disabled={chatAnnouncementsOnly && !isHost}
                    onKeyDown={(e) => { if (e.key === 'Enter' && (!chatAnnouncementsOnly || isHost)) sendMessage(); }}
                    sx={{ input: { color: 'white' }, '& .MuiOutlinedInput-root': { '& fieldset': { borderColor: 'rgba(255,255,255,0.2)', borderRadius: 8 }, '&:hover fieldset': { borderColor: '#FF9839' }, '&.Mui-focused fieldset': { borderColor: '#FF9839' } } }}
                />
                <Button 
                    variant="contained" 
                    disabled={(chatAnnouncementsOnly && !isHost) || !message.trim()} 
                    onClick={sendMessage} 
                    sx={{ bgcolor: '#D97500', '&:hover': { bgcolor: '#b86400' }, minWidth: 0, px: 3, borderRadius: 8 }}
                >
                    Send
                </Button>
            </Box>
        </Box>
    );
}
