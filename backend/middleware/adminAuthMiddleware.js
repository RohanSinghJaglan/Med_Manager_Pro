import jwt from 'jsonwebtoken';
import Admin from '../models/adminModel.js';

export const adminAuthMiddleware = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    console.log('Auth header:', authHeader ? `${authHeader.substring(0, 15)}...` : 'none');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('Admin auth failed: No token provided or invalid format');
      return res.status(401).json({ 
        success: false, 
        message: 'No token provided' 
      });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      console.log('Admin auth failed: Empty token after Bearer prefix');
      return res.status(401).json({ 
        success: false, 
        message: 'Empty token' 
      });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log('Token decoded:', JSON.stringify(decoded));
      
      if (!decoded.id) {
        console.log('Admin auth failed: No ID in decoded token');
        return res.status(401).json({ 
          success: false, 
          message: 'Invalid token: missing ID' 
        });
      }
      
      // Check if admin exists
      const admin = await Admin.findById(decoded.id).select('-password');
      console.log('Admin lookup result:', admin ? 'Found' : 'Not found');
      
      if (!admin) {
        console.log('Admin auth failed: Admin not found with ID:', decoded.id);
        return res.status(401).json({ 
          success: false, 
          message: 'Admin not found' 
        });
      }

      // Add admin to request object
      req.admin = admin;
      next();
    } catch (tokenError) {
      if (tokenError.name === 'TokenExpiredError') {
        console.log('Admin auth failed: Token expired');
        return res.status(401).json({
          success: false,
          message: 'Token expired',
          code: 'TOKEN_EXPIRED'
        });
      } else if (tokenError.name === 'JsonWebTokenError') {
        console.log('Admin auth failed: Invalid token -', tokenError.message);
        return res.status(401).json({
          success: false,
          message: 'Invalid token: ' + tokenError.message,
          code: 'INVALID_TOKEN'
        });
      } else {
        console.log('Admin auth failed: Token verification error -', tokenError);
        throw tokenError;
      }
    }
  } catch (error) {
    console.error('Admin auth middleware error:', error);
    return res.status(500).json({
      success: false, 
      message: 'Internal server error during authentication',
      code: 'SERVER_ERROR'
    });
  }
}; 