import mongoose from "mongoose";
import dotenv from 'dotenv';
dotenv.config();

async function fixIndex() {
  await mongoose.connect(process.env.MONGODB_URI); // use env variable

  try {
    // Drop the existing phone index if it exists
    try {
      await mongoose.connection.collection("users").dropIndex("phone_1");
      console.log("✅ Index phone_1 dropped successfully.");
    } catch (err) {
      if (err.codeName === 'IndexNotFound') {
        console.log("ℹ️ Index phone_1 does not exist, skipping drop.");
      } else {
        throw err;
      }
    }
    // Create a sparse, non-unique index on phone
    await mongoose.connection.collection("users").createIndex({ phone: 1 }, { sparse: true });
    console.log("✅ Sparse, non-unique index on phone created successfully.");
  } catch (err) {
    console.error("❌ Failed to update index:", err.message);
  } finally {
    mongoose.disconnect();
  }
}

fixIndex();
