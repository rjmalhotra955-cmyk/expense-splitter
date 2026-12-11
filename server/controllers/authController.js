const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const crypto = require('crypto');
const redis = require('../config/redis');


const generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET,
    {
      expiresIn: '5h',
      jwtid: crypto.randomUUID(),
    }
  );
};

// @desc    Register a new user
// @route   POST /api/auth/register
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Please provide all fields' });
    }

    const userExists = await User.findOne({ email: email.toLowerCase() });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
    });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email?.toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Search users by email (to add to groups)
// @route   GET /api/auth/users/search?email=xyz
// Helper to escape special regex characters
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const searchUsers = async (req, res) => {
  try {
    const { email } = req.query;
    
    if (typeof email !== 'string' || email.trim().length < 3) {
      return res.status(400).json({ 
        message: 'Email query must be at least 3 characters long' 
      });
    }
    // 2. Escape regex characters to prevent ReDoS/injection
    const safeEmail = escapeRegex(email.trim());

    const users = await User.find({
      email: { $regex: `^${safeEmail}`, $options: 'i' }, 
      _id: { $ne: req.user._id },
    })
      .select('name email')
      .limit(10);

    res.json(users);
    } catch (error) {
        console.error('Search error:', error); // Log internally
        res.status(500).json({ message: 'Internal server error' }); // Generic message to user
    }
};

//@desc    Logout user by revoking JWT
// @route   POST /api/auth/logout


const logoutUser = async (req, res) => {
  try {
    const { jti, exp } = req.tokenPayload;

    const remainingSeconds = exp - Math.floor(Date.now() / 1000);

    if (remainingSeconds > 0) {
      await redis.set(
        `blacklist:${jti}`,
        'revoked',
        'EX',
        remainingSeconds
      );
    }

    res.status(200).json({
      message: 'Logged out successfully',
    });
  } catch (error) {
    res.status(500).json({
      message: 'Logout failed',
    });
  }
};


module.exports = { registerUser, loginUser, searchUsers, logoutUser };
