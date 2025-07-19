import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  orderBy, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  where,
  limit,
  startAfter,
  doc,
  updateDoc,
  arrayUnion,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  writeBatch
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from './AuthContext';

const ChatContext = createContext();

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};

export const ChatProvider = ({ children }) => {
  const { user } = useAuth();
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState({});
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState({});
  const lastMessageRefs = useRef({});
  const unsubscribeRefs = useRef({});

  const generateChatId = (uid1, uid2) => {
    return [uid1, uid2].sort().join('_');
  };

  useEffect(() => {
    if (!user) return;

    const chatsQuery = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.uid),
      orderBy('lastMessageAt', 'desc')
    );

    const unsubscribe = onSnapshot(chatsQuery, (snapshot) => {
      const chatsData = [];
      snapshot.forEach((doc) => {
        chatsData.push({
          id: doc.id,
          ...doc.data()
        });
      });
      setChats(chatsData);
    });

    return () => unsubscribe();
  }, [user]);

  const loadMessages = async (chatId, limit = 50) => {
    if (!user) return;

    try {
      setLoading(true);

      const messagesQuery = query(
        collection(db, 'chats', chatId, 'messages'),
        orderBy('createdAt', 'desc'),
        limit(limit)
      );

      const snapshot = await getDocs(messagesQuery);
      const messagesData = [];
      
      snapshot.forEach((doc) => {
        messagesData.push({
          id: doc.id,
          ...doc.data()
        });
      });

      if (messagesData.length > 0) {
        lastMessageRefs.current[chatId] = snapshot.docs[snapshot.docs.length - 1];
      }

      setMessages(prev => ({
        ...prev,
        [chatId]: messagesData.reverse()
      }));

      setHasMore(prev => ({
        ...prev,
        [chatId]: messagesData.length === limit
      }));

    } catch (error) {
      console.error('Error loading messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMoreMessages = async (chatId, limit = 20) => {
    if (!user || !hasMore[chatId] || loading) return;

    try {
      setLoading(true);

      const lastMessageRef = lastMessageRefs.current[chatId];
      if (!lastMessageRef) return;

      const messagesQuery = query(
        collection(db, 'chats', chatId, 'messages'),
        orderBy('createdAt', 'desc'),
        startAfter(lastMessageRef),
        limit(limit)
      );

      const snapshot = await getDocs(messagesQuery);
      const moreMessages = [];
      
      snapshot.forEach((doc) => {
        moreMessages.push({
          id: doc.id,
          ...doc.data()
        });
      });

      if (moreMessages.length > 0) {
        lastMessageRefs.current[chatId] = snapshot.docs[snapshot.docs.length - 1];
        
        setMessages(prev => ({
          ...prev,
          [chatId]: [...moreMessages.reverse(), ...(prev[chatId] || [])]
        }));

        setHasMore(prev => ({
          ...prev,
          [chatId]: moreMessages.length === limit
        }));
      } else {
        setHasMore(prev => ({
          ...prev,
          [chatId]: false
        }));
      }

    } catch (error) {
      console.error('Error loading more messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const listenToMessages = (chatId) => {
    if (!user || unsubscribeRefs.current[chatId]) return;

    const messagesQuery = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(messagesQuery, (snapshot) => {
      const messagesData = [];
      snapshot.forEach((doc) => {
        messagesData.push({
          id: doc.id,
          ...doc.data()
        });
      });

      setMessages(prev => ({
        ...prev,
        [chatId]: messagesData.reverse()
      }));

      const unreadMessages = messagesData.filter(msg => 
        msg.senderId !== user.uid && !msg.readBy?.includes(user.uid)
      );

      if (unreadMessages.length > 0) {
        markMessagesAsRead(chatId, unreadMessages.map(msg => msg.id));
      }
    });

    unsubscribeRefs.current[chatId] = unsubscribe;
  };

  const stopListeningToMessages = (chatId) => {
    if (unsubscribeRefs.current[chatId]) {
      unsubscribeRefs.current[chatId]();
      delete unsubscribeRefs.current[chatId];
    }
  };

  const sendMessage = async (chatId, content, type = 'text', mediaURL = null, fileName = null, fileSize = null) => {
    if (!user) return;

    try {
      const messageData = {
        senderId: user.uid,
        content,
        type,
        mediaURL,
        fileName,
        fileSize,
        createdAt: serverTimestamp(),
        readBy: [user.uid]
      };

      const messageRef = await addDoc(
        collection(db, 'chats', chatId, 'messages'),
        messageData
      );

      const chatRef = doc(db, 'chats', chatId);
      await updateDoc(chatRef, {
        lastMessage: {
          content,
          type,
          senderId: user.uid,
          createdAt: serverTimestamp()
        },
        lastMessageAt: serverTimestamp()
      });

      return messageRef.id;
    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
  };

  const markMessagesAsRead = async (chatId, messageIds) => {
    if (!user) return;

    try {
      const batch = writeBatch(db);
      
      messageIds.forEach(messageId => {
        const messageRef = doc(db, 'chats', chatId, 'messages', messageId);
        batch.update(messageRef, {
          readBy: arrayUnion(user.uid),
          readAt: serverTimestamp()
        });
      });

      await batch.commit();
    } catch (error) {
      console.error('Error marking messages as read:', error);
    }
  };

  const createChat = async (participantId) => {
    if (!user) return;

    try {
      const chatId = generateChatId(user.uid, participantId);
    
      const chatDoc = await getDoc(doc(db, 'chats', chatId));
      
      if (chatDoc.exists()) {
        return chatDoc.data();
      }

      const chatData = {
        participants: [user.uid, participantId],
        createdAt: serverTimestamp(),
        lastMessageAt: serverTimestamp(),
        lastMessage: null,
        unreadCount: {
          [user.uid]: 0,
          [participantId]: 0
        }
      };

      await setDoc(doc(db, 'chats', chatId), chatData);
      return chatData;
    } catch (error) {
      console.error('Error creating chat:', error);
      throw error;
    }
  };

  const deleteMessage = async (chatId, messageId) => {
    if (!user) return;

    try {
      const messageRef = doc(db, 'chats', chatId, 'messages', messageId);
      const messageDoc = await getDoc(messageRef);
      
      if (!messageDoc.exists()) {
        throw new Error('Message not found');
      }

      const messageData = messageDoc.data();
      if (messageData.senderId !== user.uid) {
        throw new Error('You can only delete your own messages');
      }

      await deleteDoc(messageRef);
    } catch (error) {
      console.error('Error deleting message:', error);
      throw error;
    }
  };

  useEffect(() => {
    return () => {
      Object.values(unsubscribeRefs.current).forEach(unsubscribe => {
        if (unsubscribe) unsubscribe();
      });
    };
  }, []);

  const value = {
    chats,
    messages,
    loading,
    hasMore,
    loadMessages,
    loadMoreMessages,
    listenToMessages,
    stopListeningToMessages,
    sendMessage,
    markMessagesAsRead,
    createChat,
    deleteMessage
  };

  return (
    <ChatContext.Provider value={value}>
      {children}
    </ChatContext.Provider>
  );
}; 