import jwt from "jsonwebtoken";
import appointmentModel from "../models/appointmentModel.js";
import doctorModel from "../models/doctorModel.js";
import adminModel from "../models/adminModel.js";
import bcrypt from "bcrypt";
import validator from "validator";
import { v2 as cloudinary } from "cloudinary";
import userModel from "../models/userModel.js";
import passport from "passport";

// Helper function to generate tokens
const generateTokens = (adminId) => {
    if (!adminId) {
        console.error('generateTokens called with invalid adminId:', adminId);
        throw new Error('Invalid admin ID for token generation');
    }

    console.log('Generating tokens for adminId:', adminId);
    
    const accessToken = jwt.sign(
        { id: adminId.toString(), role: 'admin' },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
    );
    
    const refreshToken = jwt.sign(
        { id: adminId.toString(), role: 'admin' },
        process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET,
        { expiresIn: '7d' }
    );
    
    return { accessToken, refreshToken };
};

// API for admin login
const loginAdmin = async (req, res) => {
    try {
        console.log('Admin login attempt:', req.body);
        const { email, password } = req.body;

        // Input validation
        if (!email || !password) {
            console.log('Admin login failed: Missing credentials', { 
                hasEmail: !!email, 
                hasPassword: !!password 
            });
            return res.status(400).json({ 
                success: false, 
                message: "Please provide both email and password" 
            });
        }

        if (!validator.isEmail(email)) {
            console.log('Admin login failed: Invalid email format');
            return res.status(400).json({ 
                success: false, 
                message: "Please enter a valid email" 
            });
        }

        // Find admin by email
        const admin = await adminModel.findOne({ email });
        console.log('Admin lookup result:', admin ? `Found admin with ID: ${admin._id}` : 'Not found');
        
        if (!admin) {
            // If no admin exists and this is the first admin being created
            const adminCount = await adminModel.countDocuments();
            console.log('Creating first admin? Admin count:', adminCount);
            
            if (adminCount === 0 && email === process.env.ADMIN_EMAIL) {
                console.log('Creating first admin account with email:', email);
                // Create first admin account
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(password, salt);
                
                const newAdmin = new adminModel({
                    email,
                    password: hashedPassword,
                    name: "Super Admin",
                });
                
                await newAdmin.save();
                console.log('First admin created with ID:', newAdmin._id);
                
                try {
                    const { accessToken, refreshToken } = generateTokens(newAdmin._id);
                    
                    // Remove password from admin object
                    const adminData = newAdmin.toObject();
                    delete adminData.password;
                    
                    console.log('Login successful for first admin');
                    return res.status(201).json({ 
                        success: true, 
                        message: "Admin account created and logged in successfully",
                        data: {
                            user: adminData,
                            tokens: {
                                accessToken,
                                refreshToken
                            }
                        }
                    });
                } catch (tokenError) {
                    console.error('Error generating tokens for first admin:', tokenError);
                    return res.status(500).json({
                        success: false,
                        message: "Error generating authentication tokens"
                    });
                }
            }
            return res.status(401).json({ success: false, message: "Invalid credentials" });
        }

        // Verify password
        const isMatch = await bcrypt.compare(password, admin.password);
        console.log('Password verification result:', isMatch);
        
        if (!isMatch) {
            console.log('Admin login failed: Invalid password');
            return res.status(401).json({ success: false, message: "Invalid credentials" });
        }

        // Generate tokens
        try {
            const { accessToken, refreshToken } = generateTokens(admin._id);
            
            // Remove password from admin object
            const adminData = admin.toObject();
            delete adminData.password;
    
            console.log('Admin login successful:', admin._id);
            res.status(200).json({ 
                success: true, 
                message: "Admin logged in successfully",
                data: {
                    user: adminData,
                    tokens: {
                        accessToken,
                        refreshToken
                    }
                }
            });
        } catch (tokenError) {
            console.error('Error generating tokens:', tokenError);
            return res.status(500).json({
                success: false,
                message: "Error generating authentication tokens"
            });
        }
    } catch (error) {
        console.error("Admin login error:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};

// API for refreshing admin token
const refreshAdminToken = async (req, res) => {
    try {
        const { refreshToken } = req.body;
        
        if (!refreshToken) {
            return res.status(400).json({ 
                success: false, 
                message: "Refresh token is required" 
            });
        }
        
        try {
            // Verify refresh token
            const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
            
            // Check if admin still exists
            const admin = await adminModel.findById(decoded.id).select('-password');
            if (!admin) {
                return res.status(404).json({ 
                    success: false, 
                    message: "Admin not found" 
                });
            }
            
            // Generate new tokens
            const { accessToken: newAccessToken, refreshToken: newRefreshToken } = generateTokens(admin._id);
            
            res.status(200).json({
                success: true,
                message: "Tokens refreshed successfully",
                data: {
                    user: admin,
                    tokens: {
                        accessToken: newAccessToken,
                        refreshToken: newRefreshToken
                    }
                }
            });
        } catch (error) {
            if (error.name === 'JsonWebTokenError') {
                return res.status(401).json({ 
                    success: false, 
                    message: "Invalid refresh token" 
                });
            }
            if (error.name === 'TokenExpiredError') {
                return res.status(401).json({ 
                    success: false, 
                    message: "Refresh token expired" 
                });
            }
            throw error; // Let the outer catch handle it
        }
    } catch (error) {
        console.error("Error refreshing admin token:", error);
        res.status(500).json({ 
            success: false, 
            message: "Failed to refresh tokens" 
        });
    }
};

// API to get all appointments list
const appointmentsAdmin = async (req, res) => {
    try {

        const appointments = await appointmentModel.find({})
        res.json({ success: true, appointments })

    } catch (error) {
        console.log(error)
        res.json({ success: false, message: error.message })
    }

}

// API for appointment cancellation
const appointmentCancel = async (req, res) => {
    try {
        const appointmentId = req.params.id || req.body.appointmentId;
        
        if (!appointmentId) {
            return res.status(400).json({ 
                success: false, 
                message: 'Appointment ID is required' 
            });
        }
        
        console.log(`Cancelling appointment: ${appointmentId}`);
        
        const appointment = await appointmentModel.findById(appointmentId);
        if (!appointment) {
            return res.status(404).json({ 
                success: false, 
                message: 'Appointment not found' 
            });
        }
        
        await appointmentModel.findByIdAndUpdate(appointmentId, { cancelled: true });
        console.log(`Appointment cancelled: ${appointmentId}`);
        
        res.json({ success: true, message: 'Appointment Cancelled' });
    } catch (error) {
        console.error('Appointment cancellation error:', error);
        res.status(500).json({ 
            success: false, 
            message: error.message || 'Failed to cancel appointment' 
        });
    }
};

// API for adding Doctor
const addDoctor = async (req, res) => {
    try {
        console.log('Add doctor request received');
        const { name, email, password, speciality, degree, experience, about, fees, address } = req.body;
        const imageFile = req.file;

        // checking for all data to add doctor
        if (!name || !email || !password || !speciality || !degree || !experience || !about || !fees || !address) {
            console.log('Missing details in add doctor request:', { 
                hasName: !!name, 
                hasEmail: !!email,
                hasPassword: !!password,
                hasSpeciality: !!speciality,
                hasDegree: !!degree,
                hasExperience: !!experience,
                hasAbout: !!about,
                hasFees: !!fees,
                hasAddress: !!address
            });
            return res.status(400).json({ 
                success: false, 
                message: "Missing required details" 
            });
        }

        // validating email format
        if (!validator.isEmail(email)) {
            return res.status(400).json({ 
                success: false, 
                message: "Please enter a valid email" 
            });
        }

        // validating strong password
        if (password.length < 8) {
            return res.status(400).json({ 
                success: false, 
                message: "Password must be at least 8 characters long" 
            });
        }

        // Check if doctor with email already exists
        const existingDoctor = await doctorModel.findOne({ email });
        if (existingDoctor) {
            return res.status(400).json({ 
                success: false, 
                message: "A doctor with this email already exists" 
            });
        }

        // hashing user password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        if (!imageFile) {
            return res.status(400).json({ 
                success: false, 
                message: "Doctor image is required" 
            });
        }

        console.log('Uploading image to Cloudinary');
        
        try {
            // upload image to cloudinary
            const imageUpload = await cloudinary.uploader.upload(imageFile.path, { 
                resource_type: "image",
                folder: "doctors"
            });
            
            console.log('Image uploaded successfully:', imageUpload.secure_url);
            
            const doctorData = {
                name,
                email,
                image: imageUpload.secure_url,
                password: hashedPassword,
                speciality,
                degree,
                experience,
                about,
                fees: Number(fees),
                address: typeof address === 'string' ? JSON.parse(address) : address,
                date: Date.now()
            };

            console.log('Creating new doctor entry');
            const newDoctor = new doctorModel(doctorData);
            await newDoctor.save();
            
            console.log('Doctor added successfully:', newDoctor._id);
            res.status(201).json({ 
                success: true, 
                message: 'Doctor Added Successfully',
                doctorId: newDoctor._id
            });
        } catch (cloudinaryError) {
            console.error('Cloudinary upload error:', cloudinaryError);
            return res.status(500).json({ 
                success: false, 
                message: "Image upload failed. Please try again." 
            });
        }
    } catch (error) {
        console.error('Add doctor error:', error);
        res.status(500).json({ 
            success: false, 
            message: error.message || "Failed to add doctor" 
        });
    }
};

// API to get all doctors list for admin panel
const allDoctors = async (req, res) => {
    try {
        console.log('Fetching all doctors');
        const doctors = await doctorModel.find({}).select('-password');
        
        console.log(`Found ${doctors.length} doctors`);
        return res.status(200).json({ 
            success: true, 
            doctors,
            count: doctors.length
        });
    } catch (error) {
        console.error('Error fetching doctors:', error);
        return res.status(500).json({ 
            success: false, 
            message: error.message || 'Failed to fetch doctors' 
        });
    }
};

// API for getting dashboard statistics
const getDashboardStats = async (req, res) => {
    try {
        const totalDoctors = await doctorModel.countDocuments();
        const totalUsers = await userModel.countDocuments();
        const totalAppointments = await appointmentModel.countDocuments();
        const recentAppointments = await appointmentModel
            .find()
            .sort({ date: -1 })
            .limit(5)
            .populate('userId', 'name email')
            .populate('docId', 'name speciality');

        const appointmentsByStatus = await appointmentModel.aggregate([
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 }
                }
            }
        ]);

        res.json({
            success: true,
            stats: {
                totalDoctors,
                totalUsers,
                totalAppointments,
                recentAppointments,
                appointmentsByStatus
            }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// API for getting admin profile
const getAdminProfile = async (req, res) => {
    try {
        const admin = await adminModel.findById(req.admin.id).select('-password');
        if (!admin) {
            return res.status(404).json({ success: false, message: "Admin not found" });
        }
        res.json({ success: true, admin });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// API for updating admin profile
const updateAdminProfile = async (req, res) => {
    try {
        const { name, email, currentPassword, newPassword } = req.body;
        const admin = await adminModel.findById(req.admin.id);

        if (!admin) {
            return res.status(404).json({ success: false, message: "Admin not found" });
        }

        if (name) admin.name = name;
        if (email) {
            if (!validator.isEmail(email)) {
                return res.status(400).json({ success: false, message: "Invalid email format" });
            }
            admin.email = email;
        }

        if (currentPassword && newPassword) {
            const isMatch = await bcrypt.compare(currentPassword, admin.password);
            if (!isMatch) {
                return res.status(400).json({ success: false, message: "Current password is incorrect" });
            }

            if (newPassword.length < 8) {
                return res.status(400).json({ success: false, message: "New password must be at least 8 characters" });
            }

            const salt = await bcrypt.genSalt(10);
            admin.password = await bcrypt.hash(newPassword, salt);
        }

        await admin.save();
        const adminWithoutPassword = admin.toObject();
        delete adminWithoutPassword.password;

        res.json({ success: true, admin: adminWithoutPassword });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Google OAuth handlers
const googleAuthAdmin = passport.authenticate('google', {
    scope: ['profile', 'email'],
    state: 'admin'
});

const googleAuthCallbackAdmin = async (req, res) => {
    try {
        if (!req.user) {
            return res.redirect('/admin/login?error=auth_failed');
        }

        const { accessToken, refreshToken } = generateTokens(req.user._id);
        
        // Redirect to frontend with tokens
        res.redirect(`${process.env.FRONTEND_URL}/admin/dashboard?accessToken=${accessToken}&refreshToken=${refreshToken}`);
    } catch (error) {
        console.error(error);
        res.redirect('/admin/login?error=server_error');
    }
};

export {
    loginAdmin,
    refreshAdminToken,
    appointmentsAdmin,
    appointmentCancel,
    addDoctor,
    allDoctors,
    getDashboardStats,
    getAdminProfile,
    updateAdminProfile,
    googleAuthAdmin,
    googleAuthCallbackAdmin
};