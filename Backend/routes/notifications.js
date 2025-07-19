const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../config/firebase');
const { verifyFirebaseToken } = require('../middleware/auth');
const admin = require('firebase-admin');

const router = express.Router();

router.post('/send', [
  verifyFirebaseToken,
  body('userId').notEmpty(),
  body('title').notEmpty(),
  body('body').notEmpty(),
  body('data').optional().isObject()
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

    const { userId, title, body, data = {} } = req.body;
    const { uid } = req.user;

    const userDoc = await db.collection('users').doc(userId).get();
    if (!userDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const userData = userDoc.data();
    if (!userData.fcmToken) {
      return res.status(400).json({
        success: false,
        message: 'User has no FCM token registered'
      });
    }

    const message = {
      token: userData.fcmToken,
      notification: {
        title,
        body
      },
      data: {
        ...data,
        senderId: uid,
        timestamp: new Date().toISOString()
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'chat-messages',
          priority: 'high',
          defaultSound: true,
          defaultVibrateTimings: true
        }
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1
          }
        }
      }
    };

    const response = await admin.messaging().send(message);

    const notificationData = {
      recipientId: userId,
      senderId: uid,
      title,
      body,
      data,
      sentAt: new Date(),
      read: false,
      messageId: response
    };

    await db.collection('notifications').add(notificationData);

    res.json({
      success: true,
      message: 'Notification sent successfully',
      data: {
        messageId: response
      }
    });

  } catch (error) {
    console.error('Send notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while sending notification',
      error: error.message
    });
  }
});

router.post('/send-to-chat', [
  verifyFirebaseToken,
  body('chatId').notEmpty(),
  body('title').notEmpty(),
  body('body').notEmpty(),
  body('data').optional().isObject()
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

    const { chatId, title, body, data = {} } = req.body;
    const { uid } = req.user;

    const chatDoc = await db.collection('chats').doc(chatId).get();
    if (!chatDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    const chatData = chatDoc.data();
    if (!chatData.participants.includes(uid)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this chat'
      });
    }

    const recipientIds = chatData.participants.filter(id => id !== uid);
    const usersSnapshot = await db.collection('users')
      .where('uid', 'in', recipientIds)
      .get();

    const tokens = [];
    const validUsers = [];

    usersSnapshot.forEach(doc => {
      const userData = doc.data();
      if (userData.fcmToken) {
        tokens.push(userData.fcmToken);
        validUsers.push(userData.uid);
      }
    });

    if (tokens.length === 0) {
      return res.json({
        success: true,
        message: 'No valid FCM tokens found',
        data: {
          sentCount: 0
        }
      });
    }

    const message = {
      notification: {
        title,
        body
      },
      data: {
        ...data,
        senderId: uid,
        chatId,
        timestamp: new Date().toISOString()
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'chat-messages',
          priority: 'high',
          defaultSound: true,
          defaultVibrateTimings: true
        }
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1
          }
        }
      },
      tokens
    };

   const response = await admin.messaging().sendMulticast(message);
    const batch = db.batch();
    const timestamp = new Date();

    validUsers.forEach(userId => {
      const notificationRef = db.collection('notifications').doc();
      batch.set(notificationRef, {
        recipientId: userId,
        senderId: uid,
        chatId,
        title,
        body,
        data,
        sentAt: timestamp,
        read: false
      });
    });

    await batch.commit();

    res.json({
      success: true,
      message: 'Notifications sent successfully',
      data: {
        sentCount: response.successCount,
        failureCount: response.failureCount,
        totalTokens: tokens.length
      }
    });

  } catch (error) {
    console.error('Send chat notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while sending chat notification',
      error: error.message
    });
  }
});

router.get('/', verifyFirebaseToken, async (req, res) => {
  try {
    const { uid } = req.user;
    const { limit = 20, offset = 0, unreadOnly = false } = req.query;

    let query = db.collection('notifications')
      .where('recipientId', '==', uid)
      .orderBy('sentAt', 'desc');

    if (unreadOnly === 'true') {
      query = query.where('read', '==', false);
    }

    const snapshot = await query
      .limit(parseInt(limit))
      .offset(parseInt(offset))
      .get();

    const notifications = [];
    snapshot.forEach(doc => {
      const notificationData = doc.data();
      notifications.push({
        id: doc.id,
        ...notificationData
      });
    });

    res.json({
      success: true,
      data: {
        notifications,
        total: notifications.length,
        hasMore: notifications.length === parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching notifications',
      error: error.message
    });
  }
});

router.put('/:notificationId/read', verifyFirebaseToken, async (req, res) => {
  try {
    const { notificationId } = req.params;
    const { uid } = req.user;

    const notificationDoc = await db.collection('notifications').doc(notificationId).get();
    
    if (!notificationDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    const notificationData = notificationDoc.data();
    if (notificationData.recipientId !== uid) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this notification'
      });
    }

    await notificationDoc.ref.update({
      read: true,
      readAt: new Date()
    });

    res.json({
      success: true,
      message: 'Notification marked as read'
    });

  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while marking notification as read',
      error: error.message
    });
  }
});

router.put('/read-all', verifyFirebaseToken, async (req, res) => {
  try {
    const { uid } = req.user;

    const unreadNotifications = await db.collection('notifications')
      .where('recipientId', '==', uid)
      .where('read', '==', false)
      .get();

    const batch = db.batch();
    unreadNotifications.forEach(doc => {
      batch.update(doc.ref, {
        read: true,
        readAt: new Date()
      });
    });

    await batch.commit();

    res.json({
      success: true,
      message: 'All notifications marked as read',
      data: {
        updatedCount: unreadNotifications.size
      }
    });

  } catch (error) {
    console.error('Mark all notifications read error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while marking all notifications as read',
      error: error.message
    });
  }
});

router.delete('/:notificationId', verifyFirebaseToken, async (req, res) => {
  try {
    const { notificationId } = req.params;
    const { uid } = req.user;

    const notificationDoc = await db.collection('notifications').doc(notificationId).get();
    
    if (!notificationDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    const notificationData = notificationDoc.data();
    if (notificationData.recipientId !== uid) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this notification'
      });
    }

    await notificationDoc.ref.delete();

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });

  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting notification',
      error: error.message
    });
  }
});

module.exports = router; 