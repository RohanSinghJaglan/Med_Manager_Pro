import express from 'express';
import { 
    getMedicationRecommendations, 
    chatWithAssistant, 
    clearChatHistory, 
    getHealthTips 
} from '../controllers/aiController.js';
import authUser from '../middleware/authUser.js';

const aiRouter = express.Router();

// Public routes
aiRouter.post('/recommendations', getMedicationRecommendations);

// Protected routes
aiRouter.post('/chat', authUser, chatWithAssistant);
aiRouter.post('/chat/clear', authUser, clearChatHistory);
aiRouter.post('/health-tips', authUser, getHealthTips);

export default aiRouter; 