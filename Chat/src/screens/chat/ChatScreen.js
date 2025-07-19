import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  ActivityIndicator,
  TouchableOpacity
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GiftedChat, Bubble, InputToolbar, Composer, Send } from 'react-native-gifted-chat';
import { MaterialIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useAuth } from '../../contexts/AuthContext';
import { useChat } from '../../contexts/ChatContext';
import apiService from '../../config/api';

const ChatScreen = ({ route, navigation }) => {
  const { chatId, otherParticipant } = route.params;
  const { userProfile } = useAuth();
  const { 
    messages, 
    sendMessage, 
    listenToMessages, 
    stopListeningToMessages,
    markMessagesAsRead 
  } = useChat();
  
  const [loading, setLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);

  useEffect(() => {
    // Set navigation title
    navigation.setOptions({
      title: otherParticipant?.displayName || 'Chat',
      headerRight: () => (
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => {
            // TODO: Navigate to chat info/options
            Alert.alert('Chat Options', 'Chat options coming soon!');
          }}
        >
          <MaterialIcons name="more-vert" size={24} color="#007AFF" />
        </TouchableOpacity>
      ),
    });

    // Start listening to messages
    listenToMessages(chatId);

    // Cleanup on unmount
    return () => {
      stopListeningToMessages(chatId);
    };
  }, [chatId, otherParticipant]);

  useEffect(() => {
    if (messages[chatId]) {
      const formattedMessages = messages[chatId].map(msg => ({
        _id: msg.id,
        text: msg.content,
        createdAt: msg.createdAt?.toDate ? msg.createdAt.toDate() : new Date(msg.createdAt),
        user: {
          _id: msg.senderId,
          name: msg.senderId === userProfile?.uid ? userProfile.displayName : otherParticipant?.displayName,
          avatar: msg.senderId === userProfile?.uid ? userProfile.photoURL : otherParticipant?.photoURL,
        },
        image: msg.type === 'image' ? msg.mediaURL : undefined,
        video: msg.type === 'video' ? msg.mediaURL : undefined,
        audio: msg.type === 'audio' ? msg.mediaURL : undefined,
        file: msg.type === 'file' ? {
          name: msg.fileName,
          size: msg.fileSize,
          url: msg.mediaURL,
        } : undefined,
        system: msg.type === 'system',
      }));
      setChatMessages(formattedMessages);
    }
  }, [messages[chatId], userProfile, otherParticipant]);

  const onSend = useCallback(async (newMessages = []) => {
    try {
      const message = newMessages[0];
      await sendMessage(chatId, message.text, 'text');
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Error', 'Failed to send message');
    }
  }, [chatId, sendMessage]);

  const onLongPress = useCallback((context, message) => {
    const options = ['Copy', 'Delete', 'Forward'];
    
    if (message.user._id === userProfile?.uid) {
      options.push('Edit');
    }

    Alert.alert(
      'Message Options',
      'What would you like to do?',
      options.map(option => ({
        text: option,
        onPress: () => handleMessageAction(option, message),
      })),
      { cancelable: true }
    );
  }, [userProfile]);

  const handleMessageAction = (action, message) => {
    switch (action) {
      case 'Copy':
        // TODO: Implement copy to clipboard
        Alert.alert('Copied', 'Message copied to clipboard');
        break;
      case 'Delete':
        Alert.alert(
          'Delete Message',
          'Are you sure you want to delete this message?',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Delete', 
              style: 'destructive',
              onPress: () => deleteMessage(message._id)
            }
          ]
        );
        break;
      case 'Forward':
        // TODO: Implement forward message
        Alert.alert('Forward', 'Forward message feature coming soon!');
        break;
      case 'Edit':
        // TODO: Implement edit message
        Alert.alert('Edit', 'Edit message feature coming soon!');
        break;
    }
  };

  const deleteMessage = async (messageId) => {
    try {
      // TODO: Implement delete message
      Alert.alert('Success', 'Message deleted');
    } catch (error) {
      console.error('Error deleting message:', error);
      Alert.alert('Error', 'Failed to delete message');
    }
  };

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled) {
        await uploadAndSendMedia(result.assets[0], 'image');
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const pickVideo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Videos,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled) {
        await uploadAndSendMedia(result.assets[0], 'video');
      }
    } catch (error) {
      console.error('Error picking video:', error);
      Alert.alert('Error', 'Failed to pick video');
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled) {
        await uploadAndSendMedia(result.assets[0], 'file');
      }
    } catch (error) {
      console.error('Error picking document:', error);
      Alert.alert('Error', 'Failed to pick document');
    }
  };

  const uploadAndSendMedia = async (file, type) => {
    try {
      setLoading(true);

      // Create form data
      const formData = new FormData();
      formData.append('file', {
        uri: file.uri,
        type: file.mimeType || 'application/octet-stream',
        name: file.name || `file.${type}`,
      });

      // Upload to server
      const response = await apiService.uploadFile(`/upload/${type}`, formData);

      // Send message with media URL
      await sendMessage(
        chatId,
        type === 'file' ? file.name : '',
        type,
        response.data.url,
        file.name,
        file.size
      );
    } catch (error) {
      console.error('Error uploading media:', error);
      Alert.alert('Error', 'Failed to upload media');
    } finally {
      setLoading(false);
    }
  };

  const renderBubble = (props) => {
    return (
      <Bubble
        {...props}
        wrapperStyle={{
          left: {
            backgroundColor: '#F2F2F7',
          },
          right: {
            backgroundColor: '#007AFF',
          },
        }}
        textStyle={{
          left: {
            color: '#1C1C1E',
          },
          right: {
            color: '#FFFFFF',
          },
        }}
      />
    );
  };

  const renderInputToolbar = (props) => {
    return (
      <InputToolbar
        {...props}
        containerStyle={styles.inputToolbar}
        primaryStyle={styles.inputPrimary}
      />
    );
  };

  const renderComposer = (props) => {
    return (
      <View style={styles.composerContainer}>
        <TouchableOpacity style={styles.attachButton} onPress={showAttachmentOptions}>
          <MaterialIcons name="attach-file" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Composer
          {...props}
          textInputStyle={styles.composerText}
          placeholder="Type a message..."
        />
      </View>
    );
  };

  const renderSend = (props) => {
    return (
      <Send {...props} containerStyle={styles.sendContainer}>
        <MaterialIcons name="send" size={24} color="#007AFF" />
      </Send>
    );
  };

  const showAttachmentOptions = () => {
    Alert.alert(
      'Add Attachment',
      'Choose an option',
      [
        { text: 'Photo', onPress: pickImage },
        { text: 'Video', onPress: pickVideo },
        { text: 'Document', onPress: pickDocument },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <GiftedChat
        messages={chatMessages}
        onSend={onSend}
        onLongPress={onLongPress}
        user={{
          _id: userProfile?.uid,
          name: userProfile?.displayName,
          avatar: userProfile?.photoURL,
        }}
        renderBubble={renderBubble}
        renderInputToolbar={renderInputToolbar}
        renderComposer={renderComposer}
        renderSend={renderSend}
        placeholder="Type a message..."
        alwaysShowSend
        scrollToBottom
        infiniteScroll
        loadEarlier={false}
        isLoadingEarlier={false}
        renderAvatarOnTop
        showUserAvatar
        showAvatarForEveryMessage={false}
        dateFormat="MMM DD, YYYY"
        timeFormat="HH:mm"
        maxComposerHeight={100}
        minComposerHeight={40}
        maxInputLength={1000}
        textInputProps={{
          multiline: true,
          returnKeyType: 'send',
          blurOnSubmit: false,
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  headerButton: {
    padding: 8,
  },
  inputToolbar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E5EA',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inputPrimary: {
    alignItems: 'center',
  },
  composerContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#F2F2F7',
    borderRadius: 20,
    marginHorizontal: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flex: 1,
  },
  attachButton: {
    marginRight: 8,
    padding: 4,
  },
  composerText: {
    fontSize: 16,
    color: '#1C1C1E',
    flex: 1,
    maxHeight: 80,
  },
  sendContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginLeft: 8,
    marginRight: 4,
    marginBottom: 4,
  },
});

export default ChatScreen; 