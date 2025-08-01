const express = require('express');
const router = express.Router();
const { sendOTP, verifyOTP, resendOTP } = require('../controllers/otpController');

// Route to send OTP
router.post('/send', sendOTP);

// Route to verify OTP
router.post('/verify', verifyOTP);

// Route to resend OTP
router.post('/resend', resendOTP);

module.exports = router; 