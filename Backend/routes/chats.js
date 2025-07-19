const express = require('express');
const { body, validationResult } = require('express-validator');
const { db } = require('../config/firebase');
const { verifyFirebaseToken } = require('../middleware/auth');

const router = express.Router();

const generateChatId = (uid1, uid2) => {
  return [uid1, uid2].sort().join('_');
};

router.get('/', verifyFirebaseToken, async (req, res) => {
  try {
    const { uid } = req.user;
    const { limit = 20, offset = 0 } = req.query;

    const chatsSnapshot = await db.collection('chats')
      .where('participants', 'array-contains', uid)
      .orderBy('lastMessageAt', 'desc')
      .limit(parseInt(limit))
      .offset(parseInt(offset))
      .get();

    const chats = [];
    
    for (const chatDoc of chatsSnapshot.docs) {
      const chatData = chatDoc.data();
      const otherParticipantId = chatData.participants.find(id => id !== uid);
      const otherUserDoc = await db.collection('users').doc(otherParticipantId).get();
      const otherUserData = otherUserDoc.data();

      chats.push({
        id: chatDoc.id,
        ...chatData,
        otherParticipant: {
          uid: otherUserData.uid,
          displayName: otherUserData.displayName,
          photoURL: otherUserData.photoURL,
          isOnline: otherUserData.isOnline,
          lastSeen: otherUserData.lastSeen
        }
      });
    }

    res.json({
      success: true,
      data: {
        chats,
        total: chats.length,
        hasMore: chats.length === parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get chats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching chats',
      error: error.message
    });
  }
});

router.post('/', [
  verifyFirebaseToken,
  body('participantId').notEmpty()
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
    const { participantId } = req.body;

    const participantDoc = await db.collection('users').doc(participantId).get();
    if (!participantDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Participant not found'
      });
    }

    const chatId = generateChatId(uid, participantId);

    const existingChatDoc = await db.collection('chats').doc(chatId).get();

    if (existingChatDoc.exists) {
      const chatData = existingChatDoc.data();
      const participantData = participantDoc.data();

      return res.json({
        success: true,
        message: 'Chat already exists',
        data: {
          id: existingChatDoc.id,
          ...chatData,
          otherParticipant: {
            uid: participantData.uid,
            displayName: participantData.displayName,
            photoURL: participantData.photoURL,
            isOnline: participantData.isOnline,
            lastSeen: participantData.lastSeen
          }
        }
      });
    }

    const chatData = {
      participants: [uid, participantId],
      createdAt: new Date(),
      lastMessageAt: new Date(),
      lastMessage: null,
      unreadCount: {
        [uid]: 0,
        [participantId]: 0
      }
    };

    await db.collection('chats').doc(chatId).set(chatData);

    const participantData = participantDoc.data();

    res.status(201).json({
      success: true,
      message: 'Chat created successfully',
      data: {
        id: chatId,
        ...chatData,
        otherParticipant: {
          uid: participantData.uid,
          displayName: participantData.displayName,
          photoURL: participantData.photoURL,
          isOnline: participantData.isOnline,
          lastSeen: participantData.lastSeen
        }
      }
    });

  } catch (error) {
    console.error('Create chat error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating chat',
      error: error.message
    });
  }
});

router.get('/:chatId/messages', verifyFirebaseToken, async (req, res) => {
  try {
    const { chatId } = req.params;
    const { uid } = req.user;
    const { limit = 50, offset = 0 } = req.query;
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

    const messagesSnapshot = await db.collection('chats')
      .doc(chatId)
      .collection('messages')
      .orderBy('createdAt', 'desc')
      .limit(parseInt(limit))
      .offset(parseInt(offset))
      .get();

    const messages = [];
    messagesSnapshot.forEach(doc => {
      const messageData = doc.data();
      messages.push({
        id: doc.id,
        ...messageData
      });
    });

    const unreadMessages = messages.filter(msg => 
      msg.senderId !== uid && !msg.readBy?.includes(uid)
    );

    if (unreadMessages.length > 0) {
      const batch = db.batch();
      
      unreadMessages.forEach(msg => {
        const messageRef = db.collection('chats').doc(chatId).collection('messages').doc(msg.id);
        batch.update(messageRef, {
          readBy: [...(msg.readBy || []), uid],
          readAt: new Date()
        });
      });

      batch.update(db.collection('chats').doc(chatId), {
        [`unreadCount.${uid}`]: 0
      });

      await batch.commit();
    }

    res.json({
      success: true,
      data: {
        messages: messages.reverse(), 
        total: messages.length,
        hasMore: messages.length === parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching messages',
      error: error.message
    });
  }
});

router.post('/:chatId/messages', [
  verifyFirebaseToken,
  body('content').notEmpty().trim(),
  body('type').isIn(['text', 'image', 'video', 'file']).optional()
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

    const { chatId } = req.params;
    const { uid } = req.user;
    const { content, type = 'text', mediaURL, fileName, fileSize } = req.body;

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

  
    const messageData = {
      senderId: uid,
      content,
      type,
      mediaURL: mediaURL || null,
      fileName: fileName || null,
      fileSize: fileSize || null,
      createdAt: new Date(),
      readBy: [uid], 
      readAt: new Date()
    };

    const messageRef = await db.collection('chats')
      .doc(chatId)
      .collection('messages')
      .add(messageData);

    const otherParticipantId = chatData.participants.find(id => id !== uid);
    await db.collection('chats').doc(chatId).update({
      lastMessage: {
        content,
        type,
        senderId: uid,
        createdAt: new Date()
      },
      lastMessageAt: new Date(),
      [`unreadCount.${otherParticipantId}`]: (chatData.unreadCount[otherParticipantId] || 0) + 1
    });

    const createdMessage = {
      id: messageRef.id,
      ...messageData
    };

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: createdMessage
    });

  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while sending message',
      error: error.message
    });
  }
});

router.delete('/:chatId/messages/:messageId', verifyFirebaseToken, async (req, res) => {
  try {
    const { chatId, messageId } = req.params;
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

    const messageDoc = await db.collection('chats')
      .doc(chatId)
      .collection('messages')
      .doc(messageId)
      .get();

    if (!messageDoc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    const messageData = messageDoc.data();

    if (messageData.senderId !== uid) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own messages'
      });
    }

    await messageDoc.ref.delete();

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });

  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting message',
      error: error.message
    });
  }
});

module.exports = router; 