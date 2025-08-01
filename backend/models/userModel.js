import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true
    },
    image: {
        type: String,
        default: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAADwCAYAAAA+VemSAAAACXBIWXMAABCcAAAQnAEmzTo0AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAA...'
    },
    phone: {
        type: String,
        default: 'Not Provided'  // ✅ Removed `unique: true`
    },
    address: {
        type: Object,
        default: { line1: '', line2: '' }
    },
    gender: {
        type: String,
        default: 'Not Selected'
    },
    dob: {
        type: String,
        default: 'Not Selected'
    },
    password: {
        type: String,
        required: [true, 'Password is required']
    },
    googleId: {
        type: String,
        unique: true,
        sparse: true
    },
    date: {
        type: Number,
        default: Date.now()
    },
    role: {
        type: String,
        default: 'user'
    },
    appointments: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Appointment'
    }],
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const userModel = mongoose.model("user", userSchema);
export default userModel;
