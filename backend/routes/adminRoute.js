import express from 'express';
import passport from 'passport';
import { adminAuthMiddleware } from '../middleware/adminAuthMiddleware.js';
import { 
    loginAdmin, 
    refreshAdminToken,
    getDashboardStats,
    updateAdminProfile,
    getAdminProfile,
    appointmentsAdmin, 
    appointmentCancel, 
    addDoctor, 
    allDoctors, 
    googleAuthAdmin, 
    googleAuthCallbackAdmin
} from '../controllers/adminController.js';
import { changeAvailablity } from '../controllers/doctorController.js';
import authAdmin from '../middleware/authAdmin.js';
import upload from '../middleware/multer.js';

const router = express.Router();

// Public routes
router.post('/login', loginAdmin);
router.post('/refresh-token', refreshAdminToken);

// Google OAuth routes
router.get('/auth/google', googleAuthAdmin);
router.get('/auth/google/callback',
    passport.authenticate('google', { 
        failureRedirect: '/admin/login?error=Google authentication failed',
        session: false 
    }),
    googleAuthCallbackAdmin
);

// Protected routes - require authentication
router.use(adminAuthMiddleware);

router.get('/dashboard/stats', getDashboardStats);
router.get('/profile', getAdminProfile);
router.put('/profile', updateAdminProfile);
router.get('/appointments', appointmentsAdmin);
router.put('/appointment/cancel/:id', appointmentCancel);
router.post('/add-doctor', upload.single('image'), addDoctor);
router.get('/doctors', allDoctors);
router.post('/change-availability', changeAvailablity);

export default router;