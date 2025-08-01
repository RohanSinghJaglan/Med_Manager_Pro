import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import validator from "validator";
import userModel from "../models/userModel.js";
import doctorModel from "../models/doctorModel.js";
import appointmentModel from "../models/appointmentModel.js";
import { cloudinary, razorpay, stripeInstance, MSG91_CONFIG } from '../config/services.js';
import passport from "passport";
import otpService from '../services/otpService.js';

import axios from 'axios';
import crypto from 'crypto';

// Helper function to generate tokens
const generateTokens = (userId) => {
    console.log(`Generating new tokens for user ID: ${userId}`);
    
    // Access token with shorter expiry
    const accessToken = jwt.sign(
        { id: userId },
        process.env.JWT_SECRET,
        { expiresIn: '1d' }
    );
    
    // Refresh token with longer expiry
    const refreshToken = jwt.sign(
        { id: userId },
        process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, // Consistently use the same secret
        { expiresIn: '7d' }
    );
    
    // Log expiry times to help with debugging
    try {
        const decodedAccess = jwt.decode(accessToken);
        const decodedRefresh = jwt.decode(refreshToken);
        
        console.log(`Token expiry times - Access: ${new Date(decodedAccess.exp * 1000).toISOString()}, Refresh: ${new Date(decodedRefresh.exp * 1000).toISOString()}`);
    } catch (error) {
        console.error('Error decoding tokens for logging:', error);
    }
    
    return { accessToken, refreshToken };
};

// API to register user
export const registerUser = async (req, res) => {
    try {
        const { name, email, password, phone } = req.body;

        // Validate input
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields"
            });
        }

        if (!validator.isEmail(email)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email"
            });
        }

        // Check if user already exists by email
        const existingUser = await userModel.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                success: false,
                message: "User already exists with this email"
            });
        }

        // If phone is provided, check for uniqueness
        if (phone) {
            const existingPhone = await userModel.findOne({ phone });
            if (existingPhone) {
                return res.status(400).json({
                    success: false,
                    message: "User already exists with this phone number"
                });
            }
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user object
        const userData = {
            name,
            email,
            password: hashedPassword
        };
        if (phone) userData.phone = phone;

        // Create user
        const user = await userModel.create(userData);

        // Generate tokens
        const { accessToken, refreshToken } = generateTokens(user._id);

        // Remove password from user object
        const userWithoutPassword = user.toObject();
        delete userWithoutPassword.password;

        res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: {
                user: userWithoutPassword,
                tokens: {
                    accessToken,
                    refreshToken
                }
            }
        });
    } catch (error) {
        console.error("Registration error:", error);
        res.status(500).json({
            success: false,
            message: error.code === 11000 ? "Duplicate field value entered (email or phone)" : "Internal server error"
        });
    }
};

// API to login user
export const loginUser = async (req, res) => {
    try {
        // Validate input
        const { email, password } = req.body;
        
        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Email is required'
            });
        }
        
        if (!password) {
            return res.status(400).json({
                success: false,
                message: 'Password is required'
            });
        }
        
        // Check if user exists
        const user = await userModel.findOne({ email });
        
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }
        
        // Check if password is correct
        const isPasswordCorrect = await bcrypt.compare(password, user.password);
        
        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: 'Invalid email or password'
            });
        }
        
        // Generate tokens
        const { accessToken, refreshToken } = generateTokens(user._id);

        // Remove password from user object
        const userData = user.toObject();
        delete userData.password;
        
        // Send response
        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                user: userData,
                tokens: {
                    accessToken,
                    refreshToken
                }
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'An error occurred during login. Please try again.'
        });
    }
};

// API to get user profile data
export const getProfile = async (req, res) => {
    try {
        // Get userId from auth token
        const userId = req.user.id;
        
        if (!userId) {
            return res.status(401).json({ 
                success: false, 
                message: 'Unauthorized',
                code: 'AUTH_FAILED' 
            });
        }

        const userData = await userModel.findById(userId).select('-password');
        
        if (!userData) {
            return res.status(404).json({ 
                success: false, 
                message: 'User not found',
                code: 'USER_NOT_FOUND' 
            });
        }

        res.json({ 
            success: true, 
            userData 
        });

    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch user profile',
            code: 'SERVER_ERROR' 
        });
    }
};

// API to update user profile
export const updateProfile = async (req, res) => {
    try {
        const { userId, name, phone, address, dob, gender } = req.body
        const imageFile = req.file

        if (!name || !phone || !dob || !gender) {
            return res.json({ success: false, message: "Data Missing" })
        }

        await userModel.findByIdAndUpdate(userId, { name, phone, address: JSON.parse(address), dob, gender })

        if (imageFile) {
            // upload image to cloudinary
            const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: "image" })
            const imageURL = imageUpload.secure_url

            await userModel.findByIdAndUpdate(userId, { image: imageURL })
        }

        res.json({ success: true, message: 'Profile Updated' })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// API to book appointment 
export const bookAppointment = async (req, res) => {
    try {
        const { userId, docId, slotDate, slotTime } = req.body;

        // Input validation with specific error messages for each missing field
        if (!userId) {
            return res.status(400).json({ 
                success: false, 
                message: 'userId is required but was not provided' 
            });
        }
        
        if (!docId) {
            return res.status(400).json({ 
                success: false, 
                message: 'docId is required but was not provided' 
            });
        }
        
        if (!slotDate) {
            return res.status(400).json({ 
                success: false, 
                message: 'slotDate is required but was not provided' 
            });
        }
        
        if (!slotTime) {
            return res.status(400).json({ 
                success: false, 
                message: 'slotTime is required but was not provided' 
            });
        }

        // Get doctor data
        const docData = await doctorModel.findById(docId).select("-password");
        if (!docData) {
            return res.status(404).json({ 
                success: false, 
                message: 'Doctor not found' 
            });
        }

        if (!docData.available) {
            return res.status(400).json({ 
                success: false, 
                message: 'Doctor Not Available' 
            });
        }

        // Get user data
        const userData = await userModel.findById(userId).select("-password");
        if (!userData) {
            return res.status(404).json({ 
                success: false, 
                message: 'User not found' 
            });
        }

        // Check slot availability
        let slots_booked = docData.slots_booked || {};
        if (slots_booked[slotDate] && slots_booked[slotDate].includes(slotTime)) {
            return res.status(400).json({ 
                success: false, 
                message: 'Slot Not Available' 
            });
        }

        // Update slots_booked
        if (!slots_booked[slotDate]) {
            slots_booked[slotDate] = [];
        }
        slots_booked[slotDate].push(slotTime);

        // Prepare appointment data
        const appointmentData = {
            userId,
            docId,
            userData: userData.toObject(), // Convert mongoose document to plain object
            docData: docData.toObject(), // Convert mongoose document to plain object
            amount: docData.fees,
            slotTime,
            slotDate,
            date: Date.now()
        };

        // Create and save appointment
        const newAppointment = new appointmentModel(appointmentData);
        await newAppointment.save();

        // Update doctor's slots
        await doctorModel.findByIdAndUpdate(docId, { slots_booked });

        res.status(201).json({ 
            success: true, 
            message: 'Appointment Booked',
            appointment: newAppointment
        });

    } catch (error) {
        console.error('Appointment booking error:', error);
        
        // Handle MongoDB validation errors
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({
                success: false,
                message: 'Validation Error',
                errors
            });
        }

        // Handle MongoDB cast errors (invalid IDs)
        if (error.name === 'CastError') {
            return res.status(400).json({
                success: false,
                message: `Invalid ${error.path}: ${error.value}`
            });
        }

        res.status(500).json({ 
            success: false, 
            message: error.message || 'Failed to book appointment. Please try again.' 
        });
    }
};

// API to cancel appointment
export const cancelAppointment = async (req, res) => {
    try {
        const { userId, appointmentId } = req.body
        const appointmentData = await appointmentModel.findById(appointmentId)

        // verify appointment user 
        if (appointmentData.userId !== userId) {
            return res.json({ success: false, message: 'Unauthorized action' })
        }

        await appointmentModel.findByIdAndUpdate(appointmentId, { cancelled: true })

        // releasing doctor slot 
        const { docId, slotDate, slotTime } = appointmentData

        const doctorData = await doctorModel.findById(docId)

        let slots_booked = doctorData.slots_booked

        slots_booked[slotDate] = slots_booked[slotDate].filter(e => e !== slotTime)

        await doctorModel.findByIdAndUpdate(docId, { slots_booked })

        res.json({ success: true, message: 'Appointment Cancelled' })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// API to get user appointments for frontend my-appointments page
export const listAppointment = async (req, res) => {
    try {
        const { userId } = req.body
        const appointments = await appointmentModel.find({ userId })

        res.json({ success: true, appointments })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// API to make payment of appointment using razorpay
export const paymentRazorpay = async (req, res) => {
    try {
        // Check if Razorpay is properly initialized
        if (!razorpay) {
            console.error('Razorpay service not initialized. Check environment variables.');
            console.error('RAZORPAY_KEY_ID exists:', !!process.env.RAZORPAY_KEY_ID);
            console.error('RAZORPAY_KEY_SECRET exists:', !!process.env.RAZORPAY_KEY_SECRET);
            
            return res.status(500).json({ 
                success: false, 
                message: 'Payment service not configured properly. Please contact support.' 
            });
        }

        const { appointmentId } = req.body;
        
        if (!appointmentId) {
            console.error('Missing appointmentId in payment request');
            return res.status(400).json({
                success: false,
                message: 'appointmentId is required'
            });
        }

        const appointmentData = await appointmentModel.findById(appointmentId);
        console.log('Appointment data for payment:', appointmentData ? {
            id: appointmentData._id,
            amount: appointmentData.amount,
            cancelled: appointmentData.cancelled
        } : 'Not found');

        if (!appointmentData) {
            return res.status(404).json({ 
                success: false, 
                message: 'Appointment not found' 
            });
        }
        
        if (appointmentData.cancelled) {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot process payment for cancelled appointment' 
            });
        }

        // creating options for razorpay payment
        const options = {
            amount: appointmentData.amount * 100,
            currency: process.env.CURRENCY || 'INR',
            receipt: appointmentId.toString(),
        };
        
        console.log('Creating Razorpay order with options:', options);

        // creation of an order
        const order = await razorpay.orders.create(options);
        console.log('Razorpay order created:', order);
        
        res.status(200).json({ success: true, order });
    } catch (error) {
        console.error('Razorpay payment error:', error);
        
        // Handle MongoDB cast errors (invalid IDs)
        if (error.name === 'CastError') {
            return res.status(400).json({
                success: false,
                message: `Invalid ${error.path}: ${error.value}`
            });
        }
        
        // Log detailed error information
        if (error.response) {
            console.error('Razorpay API response error:', error.response.data);
        }
        
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Payment service error' 
        });
    }
};

// API to verify payment of razorpay
export const verifyRazorpay = async (req, res) => {
    try {
        // Check if Razorpay is properly initialized
        if (!razorpay) {
            console.error('Razorpay service not initialized during verification');
            return res.status(500).json({ 
                success: false, 
                message: 'Payment service not configured' 
            });
        }

        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        
        // Log verification attempt
        console.log('Payment verification attempt:', { 
            razorpay_order_id, 
            razorpay_payment_id, 
            signature_provided: !!razorpay_signature 
        });
        
        if (!razorpay_order_id) {
            return res.status(400).json({
                success: false,
                message: 'razorpay_order_id is required'
            });
        }
        
        if (!razorpay_payment_id) {
            return res.status(400).json({
                success: false,
                message: 'razorpay_payment_id is required'
            });
        }
        
        if (!razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: 'razorpay_signature is required'
            });
        }
        
        try {
            // Fetch order details
            const orderInfo = await razorpay.orders.fetch(razorpay_order_id);
            console.log('Order info from Razorpay:', orderInfo);
            
            // Verify the payment signature
            const generated_signature = crypto
                .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
                .update(razorpay_order_id + "|" + razorpay_payment_id)
                .digest('hex');
            
            const isSignatureValid = generated_signature === razorpay_signature;
            console.log('Signature validation:', {
                isValid: isSignatureValid,
                orderStatus: orderInfo.status
            });

            if (isSignatureValid && orderInfo.status === 'paid') {
                // Update appointment to mark payment as complete
                await appointmentModel.findByIdAndUpdate(orderInfo.receipt, { payment: true });
                console.log('Payment marked as successful for appointment:', orderInfo.receipt);
                
                res.status(200).json({ success: true, message: "Payment Successful" });
            } else {
                console.log('Payment verification failed:', {
                    signatureValid: isSignatureValid,
                    orderStatus: orderInfo.status
                });
                
                res.status(400).json({ 
                    success: false, 
                    message: 'Payment verification failed',
                    details: {
                        signatureValid: isSignatureValid,
                        orderStatus: orderInfo.status
                    }
                });
            }
        } catch (error) {
            console.error('Error fetching order info:', error);
            throw error;
        }
    } catch (error) {
        console.error('Razorpay verification error:', error);
        
        if (error.response) {
            console.error('Razorpay API error response:', error.response.data);
        }
        
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Payment verification error' 
        });
    }
};

// API to make payment of appointment using Stripe
export const paymentStripe = async (req, res) => {
    try {
        const { appointmentId } = req.body
        const { origin } = req.headers

        const appointmentData = await appointmentModel.findById(appointmentId)

        if (!appointmentData || appointmentData.cancelled) {
            return res.json({ success: false, message: 'Appointment Cancelled or not found' })
        }

        const currency = process.env.CURRENCY.toLocaleLowerCase()

        const line_items = [{
            price_data: {
                currency,
                product_data: {
                    name: "Appointment Fees"
                },
                unit_amount: appointmentData.amount * 100
            },
            quantity: 1
        }]

        const session = await stripeInstance.checkout.sessions.create({
            success_url: `${origin}/verify?success=true&appointmentId=${appointmentData._id}`,
            cancel_url: `${origin}/verify?success=false&appointmentId=${appointmentData._id}`,
            line_items: line_items,
            mode: 'payment',
        })

        res.json({ success: true, session_url: session.url });
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// API to verify stripe payment
export const verifyStripe = async (req, res) => {
    try {
        const { appointmentId, success } = req.body

        if (success === "true") {
            await appointmentModel.findByIdAndUpdate(appointmentId, { payment: true })
            return res.json({ success: true, message: 'Payment Successful' })
        }

        res.json({ success: false, message: 'Payment Failed' })
    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }
}

// Google Authentication
export const googleAuth = passport.authenticate('google', { scope: ['profile', 'email'] });

export const googleAuthCallback = async (req, res) => {
    try {
        const { user } = req;
        if (!user) {
            return res.redirect('/login?error=Authentication failed');
        }

        // Generate tokens
        const accessToken = jwt.sign(
            { userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        const refreshToken = jwt.sign(
            { userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        // Remove sensitive data
        const userData = { ...user._doc };
        delete userData.password;

        // Redirect to frontend with tokens
        const redirectUrl = `${process.env.FRONTEND_URL}/auth/callback?` + 
            `accessToken=${accessToken}&` +
            `refreshToken=${refreshToken}&` +
            `user=${encodeURIComponent(JSON.stringify(userData))}`;

        res.redirect(redirectUrl);
    } catch (error) {
        console.error('Google auth callback error:', error);
        res.redirect('/login?error=Server error during authentication');
    }
};

// Login with OTP
export const loginWithOTP = async (req, res) => {
    try {
        const { phone, otp } = req.body;

        if (!phone || !otp) {
            return res.status(400).json({
                success: false,
                message: 'Phone number and OTP are required'
            });
        }

        // Format phone number to standard format
        const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;

        // Verify OTP using the imported singleton instance
        const verificationResult = await otpService.verifyOTP(formattedPhone, otp);

        if (verificationResult.success) {
            // Check if user exists with this phone
            let user = await userModel.findOne({ phone: formattedPhone });

            // If user doesn't exist, create one
            if (!user) {
                user = new userModel({
                    phone: formattedPhone,
                    name: `User-${Math.floor(1000 + Math.random() * 9000)}`,
                    email: `user-${Math.floor(1000 + Math.random() * 9000)}@example.com`,
                    password: await bcrypt.hash(Math.random().toString(36).slice(-8), 10)
                });
                await user.save();
            }

            // Generate tokens
            const { accessToken, refreshToken } = generateTokens(user._id);

            // Remove password from user object
            const userData = user.toObject();
            delete userData.password;

            // Return success response
            return res.status(200).json({
                success: true,
                message: 'OTP verification successful',
                data: {
                    user: userData,
                    tokens: {
                        accessToken,
                        refreshToken
                    }
                }
            });
        } else {
            return res.status(400).json({
                success: false,
                message: verificationResult.error || 'OTP verification failed'
            });
        }
    } catch (error) {
        console.error('Error in login with OTP:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process login request'
        });
    }
};

export const refreshToken = async (req, res) => {
    try {
        const { refreshToken } = req.body;
        
        if (!refreshToken) {
            return res.status(400).json({ 
                success: false, 
                message: 'Refresh token is required',
                code: 'REFRESH_TOKEN_MISSING'
            });
        }

        try {
            // Consistently use JWT_REFRESH_SECRET with fallback to JWT_SECRET
            const secret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
            console.log(`Verifying refresh token using ${process.env.JWT_REFRESH_SECRET ? 'JWT_REFRESH_SECRET' : 'JWT_SECRET'}`);
            
            // Verify the refresh token
            const decoded = jwt.verify(refreshToken, secret);
            
            if (!decoded.id) {
                console.error('Missing user ID in refresh token');
                return res.status(401).json({ 
                    success: false, 
                    message: 'Invalid refresh token',
                    code: 'INVALID_TOKEN_PAYLOAD'
                });
            }
            
            // Generate new tokens
            const { accessToken: newAccessToken, refreshToken: newRefreshToken } = generateTokens(decoded.id);
            console.log(`Generated new tokens for user ${decoded.id}`);
            
            // Get user data
            const user = await userModel.findById(decoded.id).select('-password');
            if (!user) {
                console.error(`User ${decoded.id} not found during token refresh`);
                return res.status(404).json({ 
                    success: false, 
                    message: 'User not found',
                    code: 'USER_NOT_FOUND'
                });
            }

            return res.status(200).json({
                success: true,
                message: 'Tokens refreshed successfully',
                data: {
                    user,
                    tokens: {
                        accessToken: newAccessToken,
                        refreshToken: newRefreshToken
                    }
                }
            });
        } catch (error) {
            if (error.name === 'JsonWebTokenError') {
                console.error('Invalid JWT format:', error.message);
                return res.status(401).json({ 
                    success: false, 
                    message: 'Invalid refresh token',
                    code: 'INVALID_TOKEN'
                });
            }
            if (error.name === 'TokenExpiredError') {
                console.error('JWT expired:', error.message);
                return res.status(401).json({ 
                    success: false, 
                    message: 'Refresh token expired',
                    code: 'TOKEN_EXPIRED'
                });
            }
            throw error; // Let the outer catch block handle unexpected errors
        }
    } catch (error) {
        console.error('Error in refreshToken:', error);
        return res.status(500).json({ 
            success: false, 
            message: 'Internal server error',
            code: 'SERVER_ERROR'
        });
    }
};