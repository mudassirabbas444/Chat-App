const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../config/firebase');
const { verifyFirebaseToken } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyFirebaseToken, async (req, res) => {
  try {
    const { uid } = req.user;
    const { search, limit = 20, offset = 0 } = req.query;

    let query = db.collection('users').where('uid', '!=', uid);


    if (search) {
      query = query.where('displayName', '>=', search)
                   .where('displayName', '<=', search + '\uf8ff');
    }

    const snapshot = await query
      .orderBy('displayName')
      .limit(parseInt(limit))
      .offset(parseInt(offset))
      .get();

    const users = [];
    snapshot.forEach(doc => {
      const userData = doc.data();
      users.push({
        id: doc.id,
        ...userData,
        email: undefined,
        fcmToken: undefined
      });
    });

    res.json({
      success: true,
      data: {
        users,
        total: users.length,
        hasMore: users.length === parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching users',
      error: error.message
    });
  }
});

router.get('/profile', verifyFirebaseToken, async (req, res) => {
  try {
    const { uid } = req.user;

    const userDoc = await db.collection('users').doc(uid).get();
    
    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const userData = userDoc.data();

    res.json({
      success: true,
      data: {
        id: userDoc.id,
        ...userData
      }
    });

  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching profile',
      error: error.message
    });
  }
});

router.put('/profile', [
  verifyFirebaseToken,
  body('displayName').optional().trim().isLength({ min: 2, max: 50 }),
  body('photoURL').optional().isURL(),
  body('status').optional().trim().isLength({ max: 100 })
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

    const { uid } = req.user;
    const { displayName, photoURL, status } = req.body;

    const updateData = {};
    if (displayName) updateData.displayName = displayName;
    if (photoURL) updateData.photoURL = photoURL;
    if (status) updateData.status = status;

    updateData.updatedAt = new Date();

    await db.collection('users').doc(uid).update(updateData);

    const userDoc = await db.collection('users').doc(uid).get();
    const userData = userDoc.data();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        id: userDoc.id,
        ...userData
      }
    });

  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating profile',
      error: error.message
    });
  }
});


router.get('/:userId', verifyFirebaseToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const { uid } = req.user;

   if (userId === uid) {
      return res.status(400).json({
        success: false,
        message: 'Use /profile endpoint for your own profile'
      });
    }

    const userDoc = await db.collection('users').doc(userId).get();
    
    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const userData = userDoc.data();

    res.json({
      success: true,
      data: {
        id: userDoc.id,
        ...userData,
        email: undefined,
        fcmToken: undefined
      }
    });

  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user',
      error: error.message
    });
  }
});

router.post('/fcm-token', [
  verifyFirebaseToken,
  body('fcmToken').notEmpty()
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

    const { uid } = req.user;
    const { fcmToken } = req.body;

    await db.collection('users').doc(uid).update({
      fcmToken,
      updatedAt: new Date()
    });

    res.json({
      success: true,
      message: 'FCM token updated successfully'
    });

  } catch (error) {
    console.error('Update FCM token error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating FCM token',
      error: error.message
    });
  }
});

router.post('/online-status', [
  verifyFirebaseToken,
  body('isOnline').isBoolean()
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

    const { uid } = req.user;
    const { isOnline } = req.body;

    const updateData = {
      isOnline,
      lastSeen: new Date()
    };

    if (!isOnline) {
      updateData.lastSeen = new Date();
    }

    await db.collection('users').doc(uid).update(updateData);

    res.json({
      success: true,
      message: 'Online status updated successfully'
    });

  } catch (error) {
    console.error('Update online status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating online status',
      error: error.message
    });
  }
});

module.exports = router; 