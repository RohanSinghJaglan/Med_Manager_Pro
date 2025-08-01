import React, { createContext, useContext, useState } from 'react';
// Temporarily remove socket.io-client import
// import { io } from 'socket.io-client';
import { toast } from 'react-toastify';
import { AppContext } from './AppContext';

export const SocketContext = createContext();

const SocketContextProvider = ({ children }) => {
    const { token, userData } = useContext(AppContext);
    // const [socket, setSocket] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [isConnected, setIsConnected] = useState(false);

    // Temporarily removed socket initialization
    // useEffect(() => {
    //    ...socket initialization logic...
    // }, [token, userData, backendUrl]);

    // Dummy function to avoid errors in components
    const sendMessage = (event, data) => {
        console.log('Socket disabled due to dependency issues:', { event, data });
        toast.info('Real-time notifications currently disabled');
        return false;
    };

    // Clear notifications
    const clearNotifications = () => {
        setNotifications([]);
    };

    const value = {
        socket: null,
        isConnected: false,
        notifications,
        clearNotifications,
        sendMessage
    };

    return (
        <SocketContext.Provider value={value}>
            {children}
        </SocketContext.Provider>
    );
};

export default SocketContextProvider; 