const express = require('express');
const router = express.Router();

const controller = require('../controllers/dashboardController');
const authenticate = require('../Middleware/authMiddleware');

router.get('/stats', authenticate, controller.getStats);

module.exports = router;
