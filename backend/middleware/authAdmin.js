import jwt from "jsonwebtoken"
import adminModel from '../models/adminModel.js'

// admin authentication middleware
const authAdmin = async (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(" ")[1]
        
        if (!token) {
            return res.json({ success: false, message: "No token provided" })
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        
        if (!decoded || !decoded.id || decoded.role !== 'admin') {
            return res.json({ success: false, message: "Invalid token" })
        }

        const admin = await adminModel.findById(decoded.id)
        if (!admin) {
            return res.json({ success: false, message: "Admin not found" })
        }

        req.admin = admin
        next()

    } catch (error) {
        console.error(error)
        res.json({ success: false, message: "Authentication failed" })
    }
}

export default authAdmin;