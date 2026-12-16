const jwt = require('jsonwebtoken');
const User = require('../models/User');
const redis = require('../config/redis');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    token = req.headers.authorization.split(' ')[1];

    let decoded;

    // Step 1: Verify JWT separately
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (typeof decoded.jti !== 'string' ||
          typeof decoded.id !== 'string' ||
          !decoded.jti ||
          !decoded.id) {
        return res.status(401).json({
          message: 'Invalid token payload',
        });
      }
      req.tokenPayload = decoded;
    } catch (error) {
      return res.status(401).json({
        message: 'Not authorized, token failed',
      });
    }

    // Step 2: Check whether token is revoked
    let isRevoked;

    try {
      isRevoked = await redis.get(`blacklist:${decoded.jti}`);
    } catch (error) {
      console.error('Redis error while checking token:', error);

      return res.status(503).json({
        message: 'Authentication service temporarily unavailable. Please try again later.',
      });
    }

    if (isRevoked) {
      return res.status(401).json({
        message: 'Token has been revoked. Please login again.',
      });
    }

    // Step 3: Find user
    try {
      req.user = await User.findById(decoded.id).select('-passwordHash');
    } catch (error) {
      console.error('Database error during authentication:', error);

      return res.status(503).json({
        message: 'Authentication service temporarily unavailable. Please try again later.',
      });
    }

    if (!req.user) {
      return res.status(401).json({
        message: 'User not found',
      });
    }

    return next();
  }

  return res.status(401).json({
    message: 'Not authorized, no token',
  });
};

module.exports = { protect };
