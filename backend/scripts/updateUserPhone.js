import mongoose from 'mongoose';
import dotenv from 'dotenv';
import userModel from '../models/userModel.js';

// Load environment variables
dotenv.config();

// User email and new phone number
const userEmail = 'jaglanrohansingh@gmail.com';
const newPhoneNumber = '7014377712';

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    
    try {
      // Find user by email
      const user = await userModel.findOne({ email: userEmail });
      
      if (!user) {
        console.log(`No user found with email ${userEmail}`);
        return;
      }
      
      console.log('User found:');
      console.log(`ID: ${user._id}`);
      console.log(`Name: ${user.name}`);
      console.log(`Email: ${user.email}`);
      console.log(`Current Phone: ${user.phone}`);
      
      // Update phone number
      user.phone = newPhoneNumber;
      await user.save();
      
      console.log(`\nPhone number updated to: ${newPhoneNumber}`);
      
    } catch (error) {
      console.error('Error:', error);
    } finally {
      mongoose.connection.close();
      console.log('MongoDB connection closed');
    }
  })
  .catch(err => {
    console.error('Failed to connect to MongoDB:', err);
    process.exit(1);
  }); 