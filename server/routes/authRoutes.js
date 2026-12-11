const express = require('express');
const router = express.Router();
const { registerUser, loginUser, searchUsers, logoutUser } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/users/search', protect, searchUsers);
router.post('/logout', protect, logoutUser);

module.exports = router;
