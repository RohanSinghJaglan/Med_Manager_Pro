import express from 'express';
const router = express.Router();

// Example endpoint
router.get('/skin', (req, res) => {
  res.send('Skin route is working!');
});

export default router;
