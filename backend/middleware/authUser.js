import jwt from 'jsonwebtoken'

// user authentication middleware
const authUser = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader || !authHeader.startsWith('Bearer')) {
            return res.status(401).json({ 
                success: false, 
                message: 'Authorization header missing or invalid format',
                code: 'AUTH_HEADER_INVALID'
            });
        }

        const token = authHeader.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                message: 'No token provided',
                code: 'TOKEN_MISSING'
            });
        }

        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            // Check if token is about to expire (within 15 minutes)
            const tokenExp = decoded.exp * 1000; // Convert to milliseconds
            const now = Date.now();
            const fifteenMinutes = 15 * 60 * 1000;
            
            // Only set a new token if it's about to expire but still valid
            if (tokenExp > now && tokenExp - now < fifteenMinutes) {
                // Generate new token with the same data
                const newToken = jwt.sign({ id: decoded.id }, process.env.JWT_SECRET, { expiresIn: '1d' });
                // Set new token in response header
                res.setHeader('New-Token', newToken);
                console.log('Token refresh header sent');
            }

            // Set user in request
            req.user = decoded;
            next();
        } catch (error) {
            console.error('Token verification error:', error);
            
            if (error.name === 'TokenExpiredError') {
                return res.status(401).json({ 
                    success: false, 
                    message: 'Token has expired. Please login again.',
                    code: 'TOKEN_EXPIRED'
                });
            } else if (error.name === 'JsonWebTokenError') {
                return res.status(401).json({ 
                    success: false, 
                    message: 'Invalid token. Please login again.',
                    code: 'INVALID_TOKEN'
                });
            }
            
            return res.status(401).json({ 
                success: false, 
                message: 'Authentication failed. Please login again.',
                code: 'AUTH_FAILED'
            });
        }
    } catch (error) {
        console.error('Auth middleware error:', error);
        return res.status(500).json({ 
            success: false, 
            message: 'Internal server error during authentication',
            code: 'SERVER_ERROR'
        });
    }
}

export default authUser;