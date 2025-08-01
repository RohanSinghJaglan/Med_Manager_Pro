import { v2 as cloudinary } from 'cloudinary';
import { GoogleGenerativeAI } from '@google/generative-ai';
import fs from 'fs';

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function fileToGenerativePart(path, mimeType) {
    const data = await fs.promises.readFile(path);
    return {
        inlineData: {
            data: Buffer.from(data).toString('base64'),
            mimeType
        }
    };
}

const analyzeSkin = async (req, res) => {
    try {
        if (!req.file) {
            return res.json({ success: false, message: 'No image provided' });
        }

        // Upload image to Cloudinary
        const result = await cloudinary.uploader.upload(req.file.path, {
            folder: 'skin-analysis',
        });

        // Prepare image for Gemini
        const imagePart = await fileToGenerativePart(req.file.path, req.file.mimetype);

        // Get Gemini model
        const model = genAI.getGenerativeModel({ model: "gemini-pro-vision" });

        // Analyze image with Gemini
        const prompt = "You are a dermatology expert. Analyze this skin image and provide a detailed analysis including: 1. Possible skin condition 2. Confidence level (as a decimal between 0 and 1) 3. Description of the condition 4. Treatment recommendations. Format the response as JSON with keys: condition, confidence, description, and recommendations (array).";
        
        const result2 = await model.generateContent([prompt, imagePart]);
        const response = await result2.response;
        let analysis = {};
        
        try {
            // Try to parse the response as JSON
            analysis = JSON.parse(response.text());
        } catch (error) {
            // If parsing fails, create a structured response from the text
            const text = response.text();
            analysis = {
                condition: text.split('\n')[0] || 'Analysis not conclusive',
                confidence: 0.7,
                description: text,
                recommendations: ['Please consult a healthcare professional for accurate diagnosis']
            };
        }

        // Clean up the uploaded file
        fs.unlink(req.file.path, (err) => {
            if (err) console.error('Error deleting file:', err);
        });

        res.json({
            success: true,
            result: analysis,
            imageUrl: result.secure_url
        });

    } catch (error) {
        console.error('Skin analysis error:', error);
        res.json({ success: false, message: error.message });
        
        // Clean up the uploaded file in case of error
        if (req.file) {
            fs.unlink(req.file.path, (err) => {
                if (err) console.error('Error deleting file:', err);
            });
        }
    }
};

export { analyzeSkin }; 