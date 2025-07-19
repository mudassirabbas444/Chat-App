const express = require('express');
const { body, validationResult } = require('express-validator');
const { auth, db } = require('../config/firebase');
const { authLimiter } = require('../middleware/auth');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const router = express.Router();


const generateJWT = (uid, email) => {
  return jwt.sign(
    { uid, email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );
};

router.post('/signup', [
  authLimiter,
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 6 }),
  body('displayName').trim().isLength({ min: 2, max: 50 }),
  body('photoURL').optional().isURL()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { email, password, displayName, photoURL } = req.body;

    const userRef = db.collection('users');
    const userSnapshot = await userRef.where('email', '==', email).get();
    
    if (!userSnapshot.empty) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    const userRecord = await auth.createUser({
      email,
      password,
      displayName,
      photoURL: photoURL || null
    });

    const userData = {
      uid: userRecord.uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      photoURL: userRecord.photoURL,
      createdAt: new Date(),
      lastSeen: new Date(),
      isOnline: false,
      fcmToken: null
    };

    await db.collection('users').doc(userRecord.uid).set(userData);
    const token = generateJWT(userRecord.uid, userRecord.email);

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        user: userData,
        token
      }
    });

  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during signup',
      error: error.message
    });
  }
});

router.post('/signin', [
  authLimiter,
  body('email').isEmail().normalizeEmail(),
  body('password').exists()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { email, password } = req.body;
    const userRef = db.collection('users');
    const userSnapshot = await userRef.where('email', '==', email).get();
    
    if (userSnapshot.empty) {
      return res.status(400).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const userDoc = userSnapshot.docs[0];
    const userData = userDoc.data();
    await userDoc.ref.update({
      lastSeen: new Date(),
      isOnline: true
    });

    const token = generateJWT(userData.uid, userData.email);

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userData,
        token
      }
    });

  } catch (error) {
    console.error('Signin error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during signin',
      error: error.message
    });
  }
});

router.post('/forgot-password', [
  authLimiter,
  body('email').isEmail().normalizeEmail()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { email } = req.body;

    const userRef = db.collection('users');
    const userSnapshot = await userRef.where('email', '==', email).get();
    
    if (userSnapshot.empty) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const resetLink = await auth.generatePasswordResetLink(email);
    res.json({
      success: true,
      message: 'Password reset link generated',
      data: {
        resetLink
      }
    });

  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during password reset',
      error: error.message
    });
  }
});


router.post('/reset-password', [
  authLimiter,
  body('oobCode').notEmpty(),
  body('newPassword').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { oobCode, newPassword } = req.body;

    await auth.confirmPasswordReset(oobCode, newPassword);

    res.json({
      success: true,
      message: 'Password reset successful'
    });

  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during password reset',
      error: error.message
    });
  }
});

router.post('/signout', async (req, res) => {
  try {
    const { uid } = req.user;

    await db.collection('users').doc(uid).update({
      isOnline: false,
      lastSeen: new Date()
    });

    res.json({
      success: true,
      message: 'User signed out successfully'
    });

  } catch (error) {
    console.error('Signout error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during signout',
      error: error.message
    });
  }
});

module.exports = router; 