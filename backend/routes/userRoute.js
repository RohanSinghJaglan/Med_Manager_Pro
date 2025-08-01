import express from 'express'
import passport from 'passport' // ✅ Only use this one

import { 
    loginUser, 
    registerUser, 
    getProfile, 
    updateProfile, 
    bookAppointment, 
    listAppointment, 
    cancelAppointment, 
    paymentRazorpay, 
    verifyRazorpay, 
    paymentStripe, 
    verifyStripe, 
    googleAuthCallback, 
    loginWithOTP, 
    refreshToken 
} from '../controllers/userController.js'

import { sendOTP, verifyOTP, resendOTP } from '../controllers/otpController.js'
import upload from '../middleware/multer.js'
import authUser from '../middleware/authUser.js'

const userRouter = express.Router()

// Auth routes
userRouter.post('/register', registerUser)
userRouter.post('/login', loginUser)
userRouter.post('/refresh-token', refreshToken)

// Google OAuth routes
userRouter.get('/auth/google', passport.authenticate('google', { 
    scope: ['profile', 'email'],
    prompt: 'select_account'
}))

userRouter.get('/auth/google/callback', 
    passport.authenticate('google', { 
        failureRedirect: '/login?error=Google authentication failed',
        session: false
    }),
    googleAuthCallback
)

// Protected routes
userRouter.get('/profile', authUser, getProfile)
userRouter.post('/update-profile', authUser, upload.single('image'), updateProfile)
userRouter.post('/book-appointment', authUser, bookAppointment)
userRouter.post('/list-appointment', authUser, listAppointment)
userRouter.post('/cancel-appointment', authUser, cancelAppointment)

// Payment routes
userRouter.post('/payment-razorpay', authUser, paymentRazorpay)
userRouter.post('/verify-razorpay', authUser, verifyRazorpay)
userRouter.post('/payment-stripe', authUser, paymentStripe)
userRouter.post('/verify-stripe', authUser, verifyStripe)

// OTP routes
userRouter.post('/send-otp', sendOTP)
userRouter.post('/verify-otp', verifyOTP)
userRouter.post('/resend-otp', resendOTP)
userRouter.post('/login-otp', loginWithOTP)

export default userRouter
