import mongoose from 'mongoose';
import dotenv from 'dotenv';
import userModel from '../models/userModel.js';

// Load environment variables
dotenv.config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    
    try {
      // Find all users
      const users = await userModel.find({}, 'name email phone').limit(10);
      console.log('Users found:', users.length);
      
      users.forEach(user => {
        console.log(`Name: ${user.name}, Email: ${user.email}, Phone: ${user.phone}`);
      });
      
      // Look for specific phone number
      const phoneToFind = '7014377712';
      const userWithPhone = await userModel.findOne({ phone: phoneToFind });
      
      if (userWithPhone) {
        console.log(`\nUser found with phone ${phoneToFind}:`);
        console.log(`ID: ${userWithPhone._id}`);
        console.log(`Name: ${userWithPhone.name}`);
        console.log(`Email: ${userWithPhone.email}`);
      } else {
        console.log(`\nNo user found with phone ${phoneToFind}`);
      }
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