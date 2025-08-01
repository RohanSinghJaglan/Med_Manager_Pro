import { createContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import axios from 'axios'
import jwt_decode from 'jwt-decode';

export const AppContext = createContext()

const AppContextProvider = (props) => {
    const currencySymbol = '₹'
    const backendUrl = import.meta.env.VITE_BACKEND_URL
    const MAX_RETRY_ATTEMPTS = 3

    const [doctors, setDoctors] = useState([])
    const [token, setToken] = useState(() => {
        try {
            return localStorage.getItem('accessToken') || ''
        } catch (error) {
            console.error('Error reading access token:', error)
            return ''
        }
    })
    const [refreshToken, setRefreshToken] = useState(() => {
        try {
            return localStorage.getItem('refreshToken') || ''
        } catch (error) {
            console.error('Error reading refresh token:', error)
            return ''
        }
    })
    const [userData, setUserData] = useState(() => {
        try {
            const storedUserData = localStorage.getItem('userData')
            return storedUserData ? JSON.parse(storedUserData) : null
        } catch (error) {
            console.error('Error reading user data:', error)
            return null
        }
    })
    const [loading, setLoading] = useState(true)
    const [retryCount, setRetryCount] = useState(0)
    const [error, setError] = useState(null)

    // Check if token is expired
    const isTokenExpired = (token) => {
        if (!token) return true;
        try {
            const decoded = jwt_decode(token);
            return decoded.exp * 1000 < Date.now();
        } catch (error) {
            console.error('Error decoding token:', error);
            return true;
        }
    };

    // Configure axios defaults
    useEffect(() => {
        try {
            axios.defaults.baseURL = backendUrl;
            axios.defaults.headers.common["Authorization"] = token ? `Bearer ${token}` : "";
            axios.defaults.withCredentials = true;
        } catch (error) {
            console.error('Error configuring axios:', error);
            setError('Failed to configure API client');
        }
    }, [token, backendUrl]);

    // Add response interceptor for token refresh
    useEffect(() => {
        const interceptor = axios.interceptors.response.use(
            (response) => {
                // Check if the server returned a new token in the header
                const newToken = response.headers['new-token'];
                if (newToken) {
                    console.log('New token received from server');
                    try {
                        // Verify token is valid before setting
                        const decoded = jwt_decode(newToken);
                        if (decoded && decoded.exp && decoded.exp * 1000 > Date.now()) {
                            setToken(newToken);
                            localStorage.setItem('accessToken', newToken);
                            axios.defaults.headers.common["Authorization"] = `Bearer ${newToken}`;
                            console.log('Token updated silently, expires:', new Date(decoded.exp * 1000).toISOString());
                        }
                    } catch (error) {
                        console.error('Error processing new token:', error);
                    }
                }
                return response;
            },
            async (error) => {
                const originalRequest = error.config;
                
                // Only attempt token refresh for 401 errors when we have refresh token
                // and we haven't tried to refresh for this request already
                if (error.response?.status === 401 && 
                    refreshToken && 
                    !originalRequest._retry && 
                    retryCount < MAX_RETRY_ATTEMPTS) {
                    
                    originalRequest._retry = true;
                    
                    try {
                        const tokenRefreshed = await refreshAccessToken();
                        if (tokenRefreshed) {
                            // Only update the auth header if we got a new token
                            originalRequest.headers["Authorization"] = `Bearer ${token}`;
                            return axios(originalRequest);
                        }
                    } catch (refreshError) {
                        console.error('Failed to refresh token in interceptor:', refreshError);
                        // No need to show toast here as refreshAccessToken already handles that
                        return Promise.reject(error);
                    }
                }
                
                return Promise.reject(error);
            }
        );

        return () => {
            axios.interceptors.response.eject(interceptor);
        };
    }, [token, refreshToken, retryCount]);

    // Function to refresh access token
    const refreshAccessToken = async () => {
        if (retryCount >= MAX_RETRY_ATTEMPTS) {
            console.error('Max retry attempts reached');
            logout();
            return false;
        }

        // Prevent multiple simultaneous refresh attempts
        if (window.refreshingToken) {
            console.log('Token refresh already in progress');
            return window.refreshingTokenPromise;
        }

        try {
            setRetryCount(prev => prev + 1);
            console.log('Attempting to refresh token');
            
            if (!refreshToken) {
                console.error('No refresh token available');
                logout();
                return false;
            }

            // Set a flag to prevent multiple simultaneous refresh attempts
            window.refreshingToken = true;
            window.refreshingTokenPromise = new Promise(async (resolve) => {
                try {
                    const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/user/refresh-token`, {
                        refreshToken
                    });
                    
                    if (response.data.success) {
                        const { accessToken: newAccessToken, refreshToken: newRefreshToken } = response.data.data.tokens;
                        console.log('Token refresh successful');
                        updateTokens(newAccessToken, newRefreshToken);
                        setRetryCount(0);
                        resolve(true);
                    } else {
                        console.error('Token refresh response was not successful', response.data);
                        resolve(false);
                    }
                } catch (error) {
                    console.error("Error refreshing token:", error);
                    const errorMsg = error.response?.data?.error || error.message || 'Unknown error during token refresh';
                    
                    if (error.response?.status === 401) {
                        console.log('Refresh token expired or invalid, logging out');
                        toast.error('Your session has expired. Please log in again.');
                        logout();
                    } else {
                        console.error('Non-401 error during token refresh:', errorMsg);
                        toast.error('Authentication error. Please try again later.');
                    }
                    resolve(false);
                } finally {
                    window.refreshingToken = false;
                    delete window.refreshingTokenPromise;
                }
            });
            
            return window.refreshingTokenPromise;
        } catch (error) {
            console.error("Unexpected error in refreshAccessToken:", error);
            window.refreshingToken = false;
            delete window.refreshingTokenPromise;
            return false;
        }
    };

    // Getting Doctors using API
    const getDoctosData = async () => {
        try {
            setLoading(true);
            const { data } = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/doctor/list`)
            if (data.success) {
                setDoctors(data.doctors)
                setError(null);
            } else {
                setError(data.message);
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error fetching doctors:', error)
            setError('Failed to fetch doctors list');
            toast.error('Failed to fetch doctors list')
        } finally {
            setLoading(false);
        }
    }

    // Load user profile data
    const loadUserProfileData = async () => {
        console.log('Loading user profile data');
        const storedToken = localStorage.getItem("accessToken");
        
        if (!storedToken) {
            console.log('No token found, user not logged in');
            return;
        }
        
        // Skip loading if already logging out
        if (window.isLoggingOut) {
            console.log('Logout in progress, skipping profile load');
            return;
        }
        
        setLoading(true);
        
        try {
            console.log('Fetching user profile data');
            const { data } = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/user/profile`);
            console.log('User profile data received');
            
            if (data.userData) {
                console.log('Setting user data in state');
                setUserData(data.userData);
                localStorage.setItem("userData", JSON.stringify(data.userData));
                setError(null);
            } else {
                console.error('Profile API returned success but no user data', data);
                setError('Failed to load user data');
                toast.error('Failed to load user data');
            }
        } catch (error) {
            console.error('Error loading user profile:', error);
            
            // Check if it's a token expiration error
            if (error.response && error.response.status === 401) {
                console.log('Token expired during profile load, attempting to refresh');
                
                // Prevent multiple refreshes/logouts by using a timeout
                const refreshAttemptTimestamp = Date.now();
                if (window.lastProfileRefreshAttempt && 
                    refreshAttemptTimestamp - window.lastProfileRefreshAttempt < 5000) {
                    console.log('Too many refresh attempts in short period, preventing refresh loop');
                    window.suppressLogoutToast = true;
                    logout();
                    return;
                }
                
                window.lastProfileRefreshAttempt = refreshAttemptTimestamp;
                
                try {
                    const tokenRefreshed = await refreshAccessToken();
                    
                    if (tokenRefreshed) {
                        // After refreshing, try loading again
                        try {
                            const retryResponse = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/user/profile`);
                            
                            if (retryResponse.data.userData) {
                                console.log('Setting user data after token refresh');
                                setUserData(retryResponse.data.userData);
                                localStorage.setItem("userData", JSON.stringify(retryResponse.data.userData));
                                setError(null);
                            } else {
                                setError('Failed to load user data after token refresh');
                                window.suppressLogoutToast = true;
                                logout();
                            }
                        } catch (retryError) {
                            console.error('Failed to load profile after token refresh:', retryError);
                            window.suppressLogoutToast = true;
                            logout();
                        }
                    }
                } catch (refreshError) {
                    console.error('Failed to refresh token during profile load:', refreshError);
                    window.suppressLogoutToast = true;
                    logout();
                }
            } else {
                setError('Failed to load user data');
                toast.error(error.response?.data?.message || 'Failed to load user data');
            }
        } finally {
            setLoading(false);
        }
    };

    // Update token and refresh token
    const updateTokens = (newToken, newRefreshToken) => {
        console.log('updateTokens called with:', {
            accessToken: newToken ? `${newToken.substring(0, 10)}...` : null,
            refreshToken: newRefreshToken ? `${newRefreshToken.substring(0, 10)}...` : null
        });
        
        if (!newToken || !newRefreshToken) {
            console.error('Invalid tokens received', { 
                accessToken: !!newToken, 
                refreshToken: !!newRefreshToken 
            });
            setError('Invalid authentication tokens');
            toast.error('Invalid authentication tokens provided');
            return;
        }

        try {
            // Verify tokens are valid before updating
            const decodedAccess = jwt_decode(newToken);
            const decodedRefresh = jwt_decode(newRefreshToken);
            
            console.log('Token validation successful:', {
                accessTokenExpiry: new Date(decodedAccess.exp * 1000).toISOString(),
                refreshTokenExpiry: new Date(decodedRefresh.exp * 1000).toISOString(),
                userId: decodedAccess.id
            });

            setToken(newToken);
            setRefreshToken(newRefreshToken);
            localStorage.setItem("accessToken", newToken);
            localStorage.setItem("refreshToken", newRefreshToken);
            axios.defaults.headers.common["Authorization"] = `Bearer ${newToken}`;
            setError(null);
            
            console.log('Tokens updated successfully and saved to localStorage');
        } catch (error) {
            console.error('Error validating/updating tokens:', error);
            setError('Failed to update authentication tokens');
            toast.error('Failed to validate tokens. Please try again.');
            logout();
        }
    };

    // Clear tokens and user data with enhanced cleanup
    const logout = () => {
        // Prevent multiple logouts in rapid succession
        if (window.isLoggingOut) {
            console.log('Logout already in progress, ignoring repeated call');
            return;
        }

        try {
            window.isLoggingOut = true;
            
            // Clear state
            setToken("");
            setRefreshToken("");
            setUserData(null);
            setRetryCount(0);
            setError(null);
            
            // Clear storage
            localStorage.removeItem("accessToken");
            localStorage.removeItem("refreshToken");
            localStorage.removeItem("userData");
            
            // Clear axios defaults
            delete axios.defaults.headers.common["Authorization"];
            
            // Clear any pending requests
            if (axios.interceptors.request.handlers && axios.interceptors.request.handlers.length > 0) {
                axios.interceptors.request.clear();
            }
            
            // Only show toast if not triggered by an error
            if (!window.suppressLogoutToast) {
                toast.success('Logged out successfully');
            }
            
            console.log('Logout completed successfully');
            
            // Reset after a short delay to prevent multiple rapid-fire logouts
            setTimeout(() => {
                window.isLoggingOut = false;
                window.suppressLogoutToast = false;
            }, 500);
        } catch (error) {
            console.error('Error during logout:', error);
            setError('Failed to logout properly');
            window.isLoggingOut = false;
            window.suppressLogoutToast = false;
        }
    };

    // Initial setup
    useEffect(() => {
        getDoctosData();
    }, []);

    // Load user data on mount and when token changes
    useEffect(() => {
        loadUserProfileData();
    }, [token]);

    const value = {
        doctors,
        getDoctosData,
        currencySymbol,
        backendUrl,
        token,
        refreshToken,
        userData,
        setUserData,
        loading,
        setLoading,
        updateTokens,
        logout,
        loadUserProfileData,
        error,
        setError
    }

    return (
        <AppContext.Provider value={value}>
            {props.children}
        </AppContext.Provider>
    )
}

export default AppContextProvider