import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Box, IconButton, Slider, Tooltip, Typography } from '@mui/material';
import BrushIcon from '@mui/icons-material/Brush';
import DeleteIcon from '@mui/icons-material/Delete';
import BackspaceIcon from '@mui/icons-material/Backspace';
import GestureIcon from '@mui/icons-material/Gesture';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import DownloadIcon from '@mui/icons-material/Download';

// Curated modern color palette
const COLORS = [
    { value: '#FFFFFF', label: 'White' },
    { value: '#FF5E5B', label: 'Coral Red' },
    { value: '#00E676', label: 'Emerald Green' },
    { value: '#00B0FF', label: 'Neon Blue' },
    { value: '#FFD700', label: 'Vibrant Yellow' },
    { value: '#E040FB', label: 'Cosmic Purple' },
    { value: '#FF9100', label: 'Neon Orange' }
];

const Whiteboard = forwardRef(({ 
    onDraw, 
    onClear, 
    history = [], 
    page = 1, 
    onChangePage,
    onWhiteboardDrawCallbackRef,
    onWhiteboardClearCallbackRef,
    onWhiteboardHistoryCallbackRef,
    onWhiteboardPageCallbackRef,
    whiteboardLocked = false,
    isHost = false
}, ref) => {
    const canvasRef = useRef(null);
    const contextRef = useRef(null);
    const containerRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState('#FFFFFF');
    const [lineWidth, setLineWidth] = useState(4);
    const [tool, setTool] = useState('brush'); // 'brush' or 'eraser'
    const lastPosRef = useRef({ x: 0, y: 0 });

    // Redraw history when history or page changes
    useEffect(() => {
        redrawHistory(history);
    }, [history, page]);

    // Setup coordinate drawing callbacks
    useEffect(() => {
        if (onWhiteboardDrawCallbackRef) {
            onWhiteboardDrawCallbackRef.current = (drawData, drawPage) => {
                if (drawPage === page) {
                    drawRemoteLine(drawData);
                }
            };
        }
        if (onWhiteboardClearCallbackRef) {
            onWhiteboardClearCallbackRef.current = (clearPage) => {
                if (clearPage === page) {
                    clearLocalCanvas();
                }
            };
        }
        if (onWhiteboardHistoryCallbackRef) {
            onWhiteboardHistoryCallbackRef.current = (historyObject, activePage) => {
                if (activePage === page) {
                    redrawHistory(historyObject[page] || []);
                }
            };
        }
        if (onWhiteboardPageCallbackRef) {
            onWhiteboardPageCallbackRef.current = (newPage) => {
                // Redraw happens via the page effect dependency
            };
        }

        return () => {
            if (onWhiteboardDrawCallbackRef) onWhiteboardDrawCallbackRef.current = null;
            if (onWhiteboardClearCallbackRef) onWhiteboardClearCallbackRef.current = null;
            if (onWhiteboardHistoryCallbackRef) onWhiteboardHistoryCallbackRef.current = null;
            if (onWhiteboardPageCallbackRef) onWhiteboardPageCallbackRef.current = null;
        };
    }, [page, history, onWhiteboardDrawCallbackRef, onWhiteboardClearCallbackRef, onWhiteboardHistoryCallbackRef, onWhiteboardPageCallbackRef]);

    // Handle container resizing to keep canvas scaled properly
    useEffect(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const resizeCanvas = () => {
            const rect = container.getBoundingClientRect();
            // Cache current drawings
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = canvas.width;
            tempCanvas.height = canvas.height;
            const tempCtx = tempCanvas.getContext('2d');
            tempCtx.drawImage(canvas, 0, 0);

            canvas.width = rect.width;
            canvas.height = rect.height;

            // Setup context defaults
            const context = canvas.getContext('2d');
            context.lineCap = 'round';
            context.lineJoin = 'round';
            contextRef.current = context;

            redrawHistory(history);
        };

        resizeCanvas();

        const resizeObserver = new ResizeObserver(() => {
            resizeCanvas();
        });
        resizeObserver.observe(container);

        return () => {
            resizeObserver.disconnect();
        };
    }, [history, page]);

    const redrawHistory = (drawHistory) => {
        const canvas = canvasRef.current;
        const ctx = contextRef.current;
        if (!canvas || !ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        drawHistory.forEach((stroke) => {
            ctx.beginPath();
            ctx.strokeStyle = stroke.color;
            ctx.lineWidth = stroke.lineWidth;
            ctx.moveTo(stroke.x0 * canvas.width, stroke.y0 * canvas.height);
            ctx.lineTo(stroke.x1 * canvas.width, stroke.y1 * canvas.height);
            ctx.stroke();
            ctx.closePath();
        });
    };

    const drawRemoteLine = (data) => {
        const canvas = canvasRef.current;
        const ctx = contextRef.current;
        if (!canvas || !ctx) return;

        ctx.beginPath();
        ctx.strokeStyle = data.color;
        ctx.lineWidth = data.lineWidth;
        ctx.moveTo(data.x0 * canvas.width, data.y0 * canvas.height);
        ctx.lineTo(data.x1 * canvas.width, data.y1 * canvas.height);
        ctx.stroke();
        ctx.closePath();
    };

    const clearLocalCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = contextRef.current;
        if (!canvas || !ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    // Expose functions to parent via ref
    useImperativeHandle(ref, () => ({
        drawRemote: (data, drawPage) => {
            if (drawPage === page) {
                drawRemoteLine(data);
            }
        },
        clearLocal: (clearPage) => {
            if (clearPage === page) {
                clearLocalCanvas();
            }
        },
        drawHistory: (newHistoryObj, activePage) => {
            if (activePage === page) {
                redrawHistory(newHistoryObj[page] || []);
            }
        }
    }));

    const getCoordinates = (event) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;

        const rect = canvas.getBoundingClientRect();
        if (event.touches && event.touches[0]) {
            return {
                x: event.touches[0].clientX - rect.left,
                y: event.touches[0].clientY - rect.top
            };
        }
        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top
        };
    };

    const startDrawing = (event) => {
        if (whiteboardLocked && !isHost) return;
        const pos = getCoordinates(event);
        if (!pos) return;
        setIsDrawing(true);
        lastPosRef.current = pos;
    };

    const draw = (event) => {
        if (!isDrawing) return;
        if (whiteboardLocked && !isHost) {
            setIsDrawing(false);
            return;
        }
        const canvas = canvasRef.current;
        const ctx = contextRef.current;
        const lastPos = lastPosRef.current;
        const currentPos = getCoordinates(event);
        if (!canvas || !ctx || !currentPos) return;

        const drawColor = tool === 'eraser' ? '#121216' : color;
        const drawWidth = tool === 'eraser' ? lineWidth * 3 : lineWidth;

        ctx.beginPath();
        ctx.strokeStyle = drawColor;
        ctx.lineWidth = drawWidth;
        ctx.moveTo(lastPos.x, lastPos.y);
        ctx.lineTo(currentPos.x, currentPos.y);
        ctx.stroke();
        ctx.closePath();

        if (onDraw) {
            onDraw({
                x0: lastPos.x / canvas.width,
                y0: lastPos.y / canvas.height,
                x1: currentPos.x / canvas.width,
                y1: currentPos.y / canvas.height,
                color: drawColor,
                lineWidth: drawWidth
            });
        }

        lastPosRef.current = currentPos;
    };

    const stopDrawing = () => {
        setIsDrawing(false);
    };

    const handleClearBoard = () => {
        if (whiteboardLocked && !isHost) return;
        clearLocalCanvas();
        if (onClear) {
            onClear();
        }
    };

    const handleDownload = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Render with gridded canvas background
        const downloadCanvas = document.createElement('canvas');
        downloadCanvas.width = canvas.width;
        downloadCanvas.height = canvas.height;
        const dlCtx = downloadCanvas.getContext('2d');

        // Draw slate background
        dlCtx.fillStyle = '#121216';
        dlCtx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw radial grid dots
        dlCtx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        const dotSpacing = 24;
        for (let x = 0; x < canvas.width; x += dotSpacing) {
            for (let y = 0; y < canvas.height; y += dotSpacing) {
                dlCtx.beginPath();
                dlCtx.arc(x, y, 1.2, 0, Math.PI * 2);
                dlCtx.fill();
            }
        }

        // Draw drawings
        dlCtx.drawImage(canvas, 0, 0);

        const link = document.createElement('a');
        link.download = `zonex-whiteboard-page-${page}-${Date.now()}.png`;
        link.href = downloadCanvas.toDataURL('image/png');
        link.click();
    };

    return (
        <Box 
            sx={{ 
                width: '100%', 
                height: '100%', 
                display: 'flex',
                flexDirection: 'column', 
                borderRadius: 3, 
                overflow: 'hidden', 
                bgcolor: '#121216', 
                boxShadow: '0 12px 40px rgba(0,0,0,0.45)', 
                border: '1px solid rgba(255,255,255,0.06)'
            }}
        >
            {/* Drawing Canvas Area (100% open with no floating overlays on left/bottom drawing spaces) */}
            <Box 
                ref={containerRef} 
                sx={{ 
                    flex: 1, 
                    position: 'relative', 
                    minHeight: 0, 
                    overflow: 'hidden' 
                }}
            >
                <canvas
                    ref={canvasRef}
                    className="whiteboard-canvas"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                    style={{ display: 'block', width: '100%', height: '100%', cursor: 'crosshair' }}
                />

                {whiteboardLocked && !isHost && (
                    <Box 
                        sx={{ 
                            position: 'absolute', 
                            top: 16, 
                            left: '50%', 
                            transform: 'translateX(-50%)',
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: 1, 
                            bgcolor: 'rgba(234, 67, 53, 0.85)', 
                            backdropFilter: 'blur(12px)', 
                            border: '1px solid rgba(255,255,255,0.1)', 
                            borderRadius: 2, 
                            px: 2, 
                            py: 0.8, 
                            zIndex: 3,
                            boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
                            pointerEvents: 'none'
                        }}
                    >
                        <Typography variant="caption" sx={{ color: 'white', fontWeight: 700, letterSpacing: 0.5 }}>
                            READ-ONLY MODE (HOST LOCKED DRAWING)
                        </Typography>
                    </Box>
                )}

                {/* Top-Left Title Overlay */}
                <Box 
                    sx={{ 
                        position: 'absolute', 
                        top: 16, 
                        left: 16, 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: 1, 
                        bgcolor: 'rgba(21, 21, 28, 0.72)', 
                        backdropFilter: 'blur(12px)', 
                        border: '1px solid rgba(255,255,255,0.06)', 
                        borderRadius: 2, 
                        px: 1.5, 
                        py: 0.8, 
                        pointerEvents: 'none',
                        zIndex: 2 
                    }}
                >
                    <GestureIcon sx={{ color: '#FF9839', fontSize: '18px' }} />
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)', fontWeight: 600, letterSpacing: 0.5 }}>
                        COLLABORATIVE WHITEBOARD
                    </Typography>
                </Box>

                {/* Top-Right Page Navigator Overlay */}
                <Box 
                    sx={{ 
                        position: 'absolute', 
                        top: 16, 
                        right: 16, 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: 1.2, 
                        bgcolor: 'rgba(21, 21, 28, 0.8)', 
                        backdropFilter: 'blur(12px)', 
                        border: '1px solid rgba(255,255,255,0.08)', 
                        borderRadius: 2, 
                        px: 1, 
                        py: 0.5, 
                        zIndex: 2,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.3)'
                    }}
                >
                    <IconButton 
                        size="small" 
                        disabled={page <= 1} 
                        onClick={() => onChangePage && onChangePage(page - 1)}
                        sx={{ color: 'white', '&:disabled': { color: 'rgba(255,255,255,0.2)' }, p: 0.5 }}
                    >
                        <NavigateBeforeIcon fontSize="small" />
                    </IconButton>
                    <Typography variant="caption" sx={{ color: 'white', fontWeight: 700, minWidth: 64, textAlign: 'center', userSelect: 'none' }}>
                        Page {page} of 5
                    </Typography>
                    <IconButton 
                        size="small" 
                        disabled={page >= 5} 
                        onClick={() => onChangePage && onChangePage(page + 1)}
                        sx={{ color: 'white', '&:disabled': { color: 'rgba(255,255,255,0.2)' }, p: 0.5 }}
                    >
                        <NavigateNextIcon fontSize="small" />
                    </IconButton>
                </Box>
            </Box>

            {/* Figma-style Bottom Utility Dock (Docked statically below the drawing area) */}
            <Box 
                sx={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    gap: { xs: 2.5, md: 4 }, 
                    px: 3, 
                    py: 1.5, 
                    bgcolor: '#16161f', 
                    borderTop: '1px solid rgba(255, 255, 255, 0.08)', 
                    flexWrap: 'wrap',
                    zIndex: 2
                }}
            >
                {/* Section 1: Toolbar Actions */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Tooltip title="Brush Tool" placement="top">
                        <IconButton 
                            onClick={() => setTool('brush')} 
                            disabled={whiteboardLocked && !isHost}
                            sx={{ 
                                color: tool === 'brush' ? '#FF9839' : 'rgba(255,255,255,0.6)', 
                                bgcolor: tool === 'brush' ? 'rgba(255,152,57,0.12)' : 'transparent',
                                '&:hover': { bgcolor: 'rgba(255,255,255,0.05)', transform: 'scale(1.08)' },
                                transition: 'all 0.15s ease'
                            }}
                        >
                            <BrushIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    <Tooltip title="Eraser Tool" placement="top">
                        <IconButton 
                            onClick={() => setTool('eraser')} 
                            disabled={whiteboardLocked && !isHost}
                            sx={{ 
                                color: tool === 'eraser' ? '#FF9839' : 'rgba(255,255,255,0.6)', 
                                bgcolor: tool === 'eraser' ? 'rgba(255,152,57,0.12)' : 'transparent',
                                '&:hover': { bgcolor: 'rgba(255,255,255,0.05)', transform: 'scale(1.08)' },
                                transition: 'all 0.15s ease'
                            }}
                        >
                            <BackspaceIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    <Tooltip title="Export PNG" placement="top">
                        <IconButton 
                            onClick={handleDownload} 
                            sx={{ 
                                color: '#71d98a', 
                                '&:hover': { bgcolor: 'rgba(113, 217, 138, 0.15)', transform: 'scale(1.08)' },
                                transition: 'all 0.15s ease'
                            }}
                        >
                            <DownloadIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    <Tooltip title="Clear Page" placement="top">
                        <IconButton 
                            onClick={handleClearBoard} 
                            disabled={whiteboardLocked && !isHost}
                            sx={{ 
                                color: '#ff7b72', 
                                '&:hover': { bgcolor: 'rgba(234, 67, 53, 0.15)', transform: 'scale(1.08)' },
                                transition: 'all 0.15s ease'
                            }}
                        >
                            <DeleteIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Box>

                <Box sx={{ width: '1px', height: '24px', bgcolor: 'rgba(255,255,255,0.15)', display: { xs: 'none', sm: 'block' } }} />

                {/* Section 2: Stroke Indicator & Swatches */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                    <Tooltip title="Stroke Width Preview">
                        <Box 
                            sx={{
                                width: 22,
                                height: 22,
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid rgba(255,255,255,0.15)',
                                bgcolor: 'rgba(255,255,255,0.05)'
                            }}
                        >
                            <Box 
                                sx={{
                                    width: Math.max(3, Math.min(16, lineWidth * 1.2)),
                                    height: Math.max(3, Math.min(16, lineWidth * 1.2)),
                                    borderRadius: '50%',
                                    bgcolor: tool === 'eraser' ? '#121216' : color,
                                    border: tool === 'eraser' ? '1px dashed rgba(255,255,255,0.45)' : 'none',
                                    transition: 'all 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275)'
                                }}
                            />
                        </Box>
                    </Tooltip>

                    <Box sx={{ display: 'flex', gap: 1.2, alignItems: 'center', pointerEvents: whiteboardLocked && !isHost ? 'none' : 'auto', opacity: whiteboardLocked && !isHost ? 0.35 : 1 }}>
                        {COLORS.map((c) => (
                            <Tooltip key={c.value} title={c.label}>
                                <Box
                                    onClick={() => {
                                        setColor(c.value);
                                        setTool('brush');
                                    }}
                                    sx={{
                                        width: 18,
                                        height: 18,
                                        borderRadius: '50%',
                                        bgcolor: c.value,
                                        cursor: 'pointer',
                                        border: color === c.value && tool === 'brush' ? '2.5px solid #FF9839' : '1px solid rgba(0,0,0,0.4)',
                                        boxShadow: color === c.value && tool === 'brush' ? '0 0 8px rgba(255,152,57,0.55)' : 'none',
                                        transform: color === c.value && tool === 'brush' ? 'scale(1.25)' : 'scale(1)',
                                        transition: 'all 0.15s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                                        '&:hover': { transform: 'scale(1.2)' }
                                    }}
                                />
                            </Tooltip>
                        ))}
                    </Box>
                </Box>

                <Box sx={{ width: '1px', height: '24px', bgcolor: 'rgba(255,255,255,0.15)', display: { xs: 'none', md: 'block' } }} />

                {/* Section 3: Stroke Width Slider */}
                <Box sx={{ display: 'flex', alignItems: 'center', width: 90 }}>
                    <Slider
                        size="small"
                        min={1}
                        max={15}
                        value={lineWidth}
                        onChange={(e, val) => setLineWidth(val)}
                        disabled={whiteboardLocked && !isHost}
                        sx={{
                            color: '#FF9839',
                            '& .MuiSlider-thumb': {
                                width: 10,
                                height: 10,
                                '&:hover, &.Mui-focusVisible': {
                                    boxShadow: '0px 0px 0px 8px rgba(255,152,57,0.16)'
                                }
                            }
                        }}
                    />
                </Box>
            </Box>
        </Box>
    );
});

export default Whiteboard;
