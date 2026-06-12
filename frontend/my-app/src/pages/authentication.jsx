import * as React from 'react';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import CssBaseline from '@mui/material/CssBaseline';
import TextField from '@mui/material/TextField';
import Paper from '@mui/material/Paper';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import Typography from '@mui/material/Typography';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { AuthContext } from '../contexts/AuthContext';
import { Snackbar } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import HomeIcon from '@mui/icons-material/Home';



// TODO remove, this demo shouldn't need to reset the theme.

const defaultTheme = createTheme({
    palette: {
        mode: 'dark',
        primary: {
            main: '#D97500', // Zonex branding color
        },
        background: {
            default: '#0f0f13',
            paper: '#0f0f13',
        }
    },
    shape: {
        borderRadius: 12,
    },
    components: {
        MuiButton: {
            styleOverrides: {
                root: {
                    textTransform: 'none',
                    fontWeight: 600,
                },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    backgroundColor: 'rgba(255, 255, 255, 0.03)',
                }
            }
        }
    }
});

export default function Authentication() {

    

    const [username, setUsername] = React.useState("");
    const [password, setPassword] = React.useState("");
    const [name, setName] = React.useState("");
    const [error, setError] = React.useState("");
    const [message, setMessage] = React.useState("");
    const [isLoading, setIsLoading] = React.useState(false);


    const [formState, setFormState] = React.useState(0);

    const [open, setOpen] = React.useState(false)

    const navigate = useNavigate();

    const { handleRegister, handleLogin } = React.useContext(AuthContext);

    let handleAuth = async () => {
        setIsLoading(true);
        setError("");
        
        try {
            if (formState === 0) {

                await handleLogin(username, password)
            }
            if (formState === 1) {
                let result = await handleRegister(name, username, password);
                console.log(result);
                setUsername("");
                setMessage(result);
                setOpen(true);
                setError("")
                setFormState(0)
                setPassword("")
            }
        } catch (err) {

            console.log(err);
            let message = (err.response?.data?.message || "An error occurred");
            setError(message);
        } finally {
            setIsLoading(false);
        }
    }


    return (
        <ThemeProvider theme={defaultTheme}>
            <Grid container component="main" sx={{ height: '100vh', position: 'relative' }}>
                <CssBaseline />

                {/* Absolute positioned logo and home link for the entire page */}
                <Box
                    onClick={() => navigate('/')}
                    sx={{
                        position: 'absolute',
                        top: { xs: 16, sm: 24 },
                        left: { xs: 16, sm: 32 },
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        zIndex: 10,
                        cursor: 'pointer',
                    }}
                >
                    <HomeIcon sx={{ color: 'white', fontSize: 28 }} />
                    <Typography variant="h5" sx={{ fontWeight: 'bold', color: '#FF9839', letterSpacing: 1 }}>
                        Zonex
                    </Typography>
                </Box>

                <Grid
                    item
                    xs={false}
                    sm={4}
                    md={7}
                    sx={{
                        backgroundImage: 'url(https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=1470&auto=format&fit=crop)',
                        backgroundRepeat: 'no-repeat',
                        backgroundColor: (t) =>
                            t.palette.mode === 'light' ? t.palette.grey[50] : t.palette.grey[900],
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        position: 'relative',
                        '&::after': {
                            content: '""',
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            background: 'linear-gradient(to right, rgba(15, 15, 19, 0.2) 0%, rgba(15, 15, 19, 1) 100%)', // Seamless blend into the form
                        }
                    }}
                />
                <Grid item xs={12} sm={8} md={5} component={Paper} elevation={0} square>
                    <Box
                        sx={{
                            my: 8,
                            mx: 4,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                        }}
                    >
                        <Avatar sx={{ 
                            m: 1, 
                            background: 'linear-gradient(135deg, #FF9839 0%, #D97500 100%)', 
                            width: 56, 
                            height: 56, 
                            boxShadow: '0 4px 20px rgba(217, 117, 0, 0.4)' 
                        }}>
                            <LockOutlinedIcon fontSize="large" />
                        </Avatar>

                        <Typography component="h1" variant="h4" sx={{ mb: 3, fontWeight: 'bold', letterSpacing: '-0.5px' }}>
                            {formState === 0 ? "Sign In to Zonex" : "Join Zonex"}
                        </Typography>

                        <Box sx={{ display: 'flex', gap: 2, mb: 4, width: '100%', justifyContent: 'center' }}>
                            <Button variant={formState === 0 ? "contained" : "outlined"} onClick={() => { setFormState(0) }} sx={{ borderRadius: 8, px: 4, py: 1 }}>
                                Sign In
                            </Button>
                            <Button variant={formState === 1 ? "contained" : "outlined"} onClick={() => { setFormState(1) }} sx={{ borderRadius: 8, px: 4, py: 1 }}>
                                Sign Up
                            </Button>
                        </Box>

                        <Box component="form" noValidate sx={{ mt: 1 }}>
                            {formState === 1 ? <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="username"
                                label="Full Name"
                                name="username"
                                value={name}
                                autoFocus
                                onChange={(e) => setName(e.target.value)}
                            /> : <></>}

                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                id="username"
                                label="Username"
                                name="username"
                                value={username}
                                autoFocus
                                onChange={(e) => setUsername(e.target.value)}

                            />
                            <TextField
                                margin="normal"
                                required
                                fullWidth
                                name="password"
                                label="Password"
                                value={password}
                                type="password"
                                onChange={(e) => setPassword(e.target.value)}

                                id="password"
                            />

                        <Typography color="error" variant="body2" sx={{ mt: 1, textAlign: 'center' }}>
                            {error}
                        </Typography>

                            <Button
                                type="button"
                                fullWidth
                                variant="contained"
                                disabled={isLoading}
                                sx={{ mt: 4, mb: 2, py: 1.5, fontSize: '1.1rem', boxShadow: '0 4px 15px rgba(217, 117, 0, 0.3)' }}
                                onClick={handleAuth}
                            >
                            {isLoading ? "Please wait..." : (formState === 0 ? "Login" : "Register")}
                            </Button>

                        </Box>
                    </Box>
                </Grid>
            </Grid>

            <Snackbar

                open={open}
                autoHideDuration={4000}
                message={message}
            />

        </ThemeProvider>
    );
}