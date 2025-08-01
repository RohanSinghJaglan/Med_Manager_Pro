import axios from "axios";
import { createContext, useState, useEffect } from "react";
import { toast } from "react-toastify";
import PropTypes from 'prop-types';


export const AdminContext = createContext()

const AdminContextProvider = (props) => {

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const MAX_RETRY_ATTEMPTS = 3;

    const [aToken, setAToken] = useState(localStorage.getItem('aToken') || '');
    const [refreshToken, setRefreshToken] = useState(localStorage.getItem('aRefreshToken') || '');
    const [retryCount, setRetryCount] = useState(0);

    const [appointments, setAppointments] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [dashData, setDashData] = useState(null);

    // Configure axios globally
    useEffect(() => {
        // Configure axios defaults
        axios.defaults.baseURL = backendUrl;
        axios.defaults.withCredentials = true;
        
        // Set default headers
        if (aToken) {
            axios.defaults.headers.common["Authorization"] = `Bearer ${aToken}`;
        }
        
        // Enable credentials and handle CORS
        axios.defaults.withCredentials = true;
        
        console.log("Axios configured with:", { 
            baseURL: backendUrl,
            hasToken: !!aToken 
        });
    }, [aToken, backendUrl]);

    // Function to refresh access token
    const refreshAccessToken = async () => {
        if (retryCount >= MAX_RETRY_ATTEMPTS) {
            console.error('Max retry attempts reached');
            logout();
            return false;
        }

        try {
            setRetryCount(prev => prev + 1);
            console.log('Attempting to refresh admin token');
            
            if (!refreshToken) {
                console.error('No refresh token available');
                logout();
                return false;
            }

            const response = await axios.post(`${backendUrl}/api/admin/refresh-token`, {
                refreshToken
            });
            
            if (response.data.success) {
                const { accessToken: newAccessToken, refreshToken: newRefreshToken } = 
                    response.data.data?.tokens || response.data;
                
                console.log('Token refresh successful');
                updateTokens(newAccessToken, newRefreshToken);
                setRetryCount(0);
                return true;
            }
            console.error('Token refresh response was not successful', response.data);
            return false;
        } catch (error) {
            console.error("Error refreshing token:", error);
            if (error.response?.status === 401) {
                console.log('Refresh token expired or invalid, logging out');
                toast.error('Your session has expired. Please log in again.');
                logout();
            }
            return false;
        }
    };

    // Add response interceptor for token refresh
    useEffect(() => {
        const interceptor = axios.interceptors.response.use(
            (response) => response,
            async (error) => {
                const originalRequest = error.config;
                
                if (error.response?.status === 401 && !originalRequest._retry && retryCount < MAX_RETRY_ATTEMPTS) {
                    originalRequest._retry = true;
                    
                    const tokenRefreshed = await refreshAccessToken();
                    if (tokenRefreshed) {
                        originalRequest.headers["Authorization"] = `Bearer ${aToken}`;
                        return axios(originalRequest);
                    }
                }
                
                return Promise.reject(error);
            }
        );

        return () => {
            axios.interceptors.response.eject(interceptor);
        };
    }, [aToken, refreshToken, retryCount]);

    // Update tokens
    const updateTokens = (newToken, newRefreshToken) => {
        if (newToken) {
            setAToken(newToken);
            localStorage.setItem('aToken', newToken);
            axios.defaults.headers.common["Authorization"] = `Bearer ${newToken}`;
        }
        
        if (newRefreshToken) {
            setRefreshToken(newRefreshToken);
            localStorage.setItem('aRefreshToken', newRefreshToken);
        }
    };

    // Logout function
    const logout = () => {
        setAToken('');
        setRefreshToken('');
        localStorage.removeItem('aToken');
        localStorage.removeItem('aRefreshToken');
        delete axios.defaults.headers.common["Authorization"];
        window.location.href = '/admin/login';
    };

    // Getting all Doctors data from Database using API
    const getAllDoctors = async () => {
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/doctors`);
            if (data.success) {
                setDoctors(data.doctors)
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error fetching doctors:', error);
            if (error.response?.status === 401) {
                toast.error('Session expired. Please login again');
                // Clear token and redirect to login
                logout();
            } else {
                toast.error(error.response?.data?.message || 'Failed to fetch doctors');
            }
        }
    }

    // Function to change doctor availablity using API
    const changeAvailability = async (docId) => {
        try {
            const { data } = await axios.post(`${backendUrl}/api/admin/change-availability`, { docId });
            if (data.success) {
                toast.success(data.message)
                getAllDoctors()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error changing availability:', error);
            if (error.response?.status === 401) {
                toast.error('Session expired. Please login again');
                logout();
            } else {
                toast.error(error.response?.data?.message || 'Failed to update doctor availability');
            }
        }
    }


    // Getting all appointment data from Database using API
    const getAllAppointments = async () => {
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/appointments`);
            if (data.success) {
                setAppointments(data.appointments.reverse())
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error fetching appointments:', error);
            if (error.response?.status === 401) {
                toast.error('Session expired. Please login again');
                logout();
            } else {
                toast.error(error.response?.data?.message || 'Failed to fetch appointments');
            }
        }
    }

    // Function to cancel appointment using API
    const cancelAppointment = async (appointmentId) => {
        try {
            const { data } = await axios.put(`${backendUrl}/api/admin/appointment/cancel/${appointmentId}`);
            if (data.success) {
                toast.success(data.message)
                getAllAppointments()
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error cancelling appointment:', error);
            if (error.response?.status === 401) {
                toast.error('Session expired. Please login again');
                logout();
            } else {
                toast.error(error.response?.data?.message || 'Failed to cancel appointment');
            }
        }
    }

    // Getting Admin Dashboard data from Database using API
    const getDashData = async () => {
        try {
            const { data } = await axios.get(`${backendUrl}/api/admin/dashboard/stats`);
            if (data.success) {
                // Map backend stats to expected frontend keys
                setDashData({
                    doctors: data.stats.totalDoctors,
                    appointments: data.stats.totalAppointments,
                    patients: data.stats.totalUsers,
                    latestAppointments: data.stats.recentAppointments || [],
                });
            } else {
                toast.error(data.message)
            }
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            if (error.response?.status === 401) {
                toast.error('Session expired. Please login again');
                logout();
            } else {
                toast.error(error.response?.data?.message || 'Failed to fetch dashboard data');
            }
        }
    }

    const value = {
        aToken, 
        setAToken,
        refreshToken,
        updateTokens,
        logout,
        doctors,
        getAllDoctors,
        changeAvailability,
        appointments,
        getAllAppointments,
        getDashData,
        cancelAppointment,
        dashData
    }

    return (
        <AdminContext.Provider value={value}>
            {props.children}
        </AdminContext.Provider>
    )
}

AdminContextProvider.propTypes = {
    children: PropTypes.node.isRequired,
};

export default AdminContextProvider