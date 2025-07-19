const { auth } = require('../config/firebase');
const jwt = require('jsonwebtoken');

const verifyFirebaseToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        success: false, 
        message: 'Access token required' 
      });
    }

    const token = authHeader.split('Bearer ')[1];
    
    const decodedToken = await auth.verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(401).json({ 
      success: false, 
      message: 'Invalid or expired token' 
    });
  }
};

const verifyJWT = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ 
        success: false, 
        message: 'JWT token required' 
      });
    }

    const token = authHeader.split('Bearer ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { ...req.user, ...decoded };
    next();
  } catch (error) {
    console.error('JWT verification error:', error);
    return res.status(401).json({ 
      success: false, 
      message: 'Invalid JWT token' 
    });
  }
};

const rateLimiter = require('express-rate-limit');

const authLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000, 
  max: 5, 
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later'
  }
});

module.exports = {
  verifyFirebaseToken,
  verifyJWT,
  authLimiter
}; 