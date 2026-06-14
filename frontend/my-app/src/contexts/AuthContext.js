import axios from "axios";
import { createContext, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import server from "../environment";


export const AuthContext = createContext({});

const client = axios.create({
    baseURL: `${server}/api/v1/users`,
    withCredentials: true
})

const HTTP_CREATED = 201;
const HTTP_OK = 200;


export const AuthProvider = ({ children }) => {

    const authContext = useContext(AuthContext);


    const [userData, setUserData] = useState(authContext);


    const router = useNavigate();

    useEffect(() => {
        const responseInterceptor = client.interceptors.response.use(
            (response) => response,
            async (error) => {
                const status = error.response?.status;

                if (status === 401) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("username");

                    try {
                        await client.post("/logout");
                    } catch (logoutError) {
                        console.error("An error occurred during logout.");
                    } finally {
                        router("/auth");
                    }
                }

                return Promise.reject(error);
            }
        );

        return () => {
            client.interceptors.response.eject(responseInterceptor);
        };
    }, [router]);

    const handleRegister = async (name, username, password) => {
        try {
            let request = await client.post("/register", {
                name: name,
                username: username,
                password: password
            })


            if (request.status === HTTP_CREATED) {
                return request.data.message;
            }
        } catch (err) {
            throw err;
        }
    }

    const handleLogin = async (username, password) => {
        try {
            let request = await client.post("/login", {
                username: username,
                password: password
            });

            if (request.status === HTTP_OK) {
                // Set a dummy flag so withAuth() allows us to access protected routes
                localStorage.setItem("token", "cookie-active");
                localStorage.setItem("username", username);
                router("/home")
            }
        } catch (err) {
            throw err;
        }
    }

    const handleLogout = async () => {
        try {
            await client.post("/logout");
        } catch (err) {
            console.error("An error occurred during logout.");
        } finally {
            // Clear the dummy flag when logging out
            localStorage.removeItem("token");
            localStorage.removeItem("username");
            router("/auth");
        }
    }

    const getUserProfile = async () => {
        try {
            let request = await client.get("/profile");
            return request.data;
        } catch (err) {
            throw err;
        }
    }

    const changePassword = async (currentPassword, newPassword) => {
        try {
            let request = await client.post("/change_password", {
                currentPassword,
                newPassword
            });
            return request.data;
        } catch (err) {
            throw err;
        }
    }

    const changeUsername = async (currentPassword, newUsername) => {
        try {
            let request = await client.post("/change_username", {
                currentPassword,
                newUsername
            });
            return request.data;
        } catch (err) {
            throw err;
        }
    }

    const getHistoryOfUser = async () => {
        try {
            let request = await client.get("/get_all_activity");
            return request.data
        } catch
         (err) {
            throw err;
        }
    }

    const addToUserHistory = async (meetingCode) => {
        try {
            let request = await client.post("/add_to_activity", {
                meeting_code: meetingCode
            });
            return request
        } catch (e) {
            throw e;
        }
    }
    const deleteFromUserHistory = async (id) => {
        try {
            let request = await client.delete(`/delete_from_activity/${id}`);
            return request.data;
        } catch (err) {
            throw err;
        }
    }
    const scheduleMeeting = async (data) => {
        try {
            let request = await client.post("/schedule_meeting", data);
            return request.data;
        } catch (err) {
            throw err;
        }
    }

    const getScheduledMeetings = async () => {
        try {
            let request = await client.get("/scheduled_meetings");
            return request.data;
        } catch (err) {
            throw err;
        }
    }

    const data = {
        userData, setUserData, addToUserHistory, getHistoryOfUser, deleteFromUserHistory, getUserProfile, changePassword, changeUsername, handleRegister, handleLogin, handleLogout, scheduleMeeting, getScheduledMeetings
    }

    return (
        <AuthContext.Provider value={data}>
            {children}
        </AuthContext.Provider>
    )

}
