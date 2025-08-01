import express from 'express';
import { processCommand } from '../controllers/voiceAssistantController.js';
import { analyzeSkin } from '../controllers/skinAnalyzerController.js';
import upload from '../middleware/multer.js';
import authUser from '../middleware/authUser.js';

const featureRouter = express.Router();

// Voice Assistant Routes
featureRouter.post('/voice-assistant', authUser, processCommand);

// Skin Analyzer Routes
featureRouter.post('/analyze-skin', authUser, upload.single('image'), analyzeSkin);

export default featureRouter; 