const jwt = require('jsonwebtoken');
const User = require('../models/User');
const redis = require('../config/redis');
require('dotenv').config();

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.tokenPayload = decoded;
      const isRevoked = await redis.get(`blacklist:${decoded.jti}`);

      if (isRevoked) {
        return res.status(401).json({
          message: 'Token has been revoked. Please login again.',
        });
      }

      req.user = await User.findById(decoded.id).select('-passwordHash');
      if (!req.user) {
        return res.status(401).json({ message: 'User not found' });
      }
      return next();
    } catch (error) {
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  return res.status(401).json({ message: 'Not authorized, no token' });
};

module.exports = { protect };
