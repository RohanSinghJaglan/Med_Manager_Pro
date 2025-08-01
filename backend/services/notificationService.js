class NotificationService {
    // Send notification to a specific user
    sendToUser(req, userId, notification) {
        try {
            const io = req.app.get('io');
            const activeConnections = req.app.get('activeConnections');
            
            if (!io) {
                console.error('Socket.io not initialized');
                return false;
            }
            
            // Create notification object with timestamp
            const notificationObj = {
                ...notification,
                timestamp: new Date()
            };
            
            // If user is online, send directly to their socket
            if (activeConnections.has(userId)) {
                const socketId = activeConnections.get(userId);
                io.to(socketId).emit('notification', notificationObj);
                console.log(`Notification sent to user ${userId}`);
                return true;
            } else {
                // User is offline, send to their room (will receive when they connect)
                io.to(userId).emit('notification', notificationObj);
                console.log(`Notification queued for offline user ${userId}`);
                return true;
            }
        } catch (error) {
            console.error('Error sending notification:', error);
            return false;
        }
    }
    
    // Send notification to all users
    sendToAll(req, notification) {
        try {
            const io = req.app.get('io');
            
            if (!io) {
                console.error('Socket.io not initialized');
                return false;
            }
            
            const notificationObj = {
                ...notification,
                timestamp: new Date()
            };
            
            // Broadcast to all connected clients
            io.emit('notification', notificationObj);
            console.log('Notification broadcast to all users');
            return true;
        } catch (error) {
            console.error('Error broadcasting notification:', error);
            return false;
        }
    }
    
    // Send notification to admin users
    sendToAdmins(req, notification) {
        try {
            const io = req.app.get('io');
            
            if (!io) {
                console.error('Socket.io not initialized');
                return false;
            }
            
            const notificationObj = {
                ...notification,
                timestamp: new Date()
            };
            
            // Broadcast to admin room
            io.to('admins').emit('notification', notificationObj);
            console.log('Notification sent to admins');
            return true;
        } catch (error) {
            console.error('Error sending notification to admins:', error);
            return false;
        }
    }
}

export default new NotificationService(); 