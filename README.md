# Chat Application

A modern real-time chat application built with React Native, Express.js, and Firebase.

## Features

### Authentication Module
- Sign in / Sign up with email & password
- Google authentication (optional)
- Password reset functionality
- Session management with Context API

### Contacts / Users Module
- List of registered users (except current user)
- Search users functionality
- User profiles with online status
- Real-time user status updates

### Chat Module
- 1-to-1 real-time chat
- Message sync using Firestore listeners
- Seen/read status
- Message pagination
- Text, image, video, and file messages
- Message timestamps

### Media Uploads Module
- Pick images/videos from gallery or camera
- Upload to Firebase Storage
- File sharing in chats
- Image/video preview in chat

### Push Notifications Module
- Firebase Cloud Messaging (FCM)
- Foreground/background notifications
- Notification tap to open chat

### UI/UX Module
- Modern chat bubbles design
- Long-press message actions (copy, delete, forward)
- Dark mode support (optional)
- Responsive design

## Tech Stack

### Backend
- **Express.js** - Web framework
- **Firebase Admin SDK** - Authentication and database
- **Firestore** - Real-time database
- **Firebase Storage** - File storage
- **JWT** - Token-based authentication
- **Multer** - File upload handling
- **CORS** - Cross-origin resource sharing

### Frontend
- **React Native** - Mobile app framework
- **Expo** - Development platform
- **Firebase SDK** - Client-side Firebase integration
- **React Navigation** - Navigation library
- **React Native Gifted Chat** - Chat UI components
- **Expo Image Picker** - Image/video selection
- **AsyncStorage** - Local storage

## Project Structure

```
Chat/
├── Backend/                 # Express.js backend
│   ├── config/
│   │   └── firebase.js     # Firebase configuration
│   ├── middleware/
│   │   └── auth.js         # Authentication middleware
│   ├── routes/
│   │   ├── auth.js         # Authentication routes
│   │   ├── users.js        # User management routes
│   │   ├── chats.js        # Chat routes
│   │   ├── upload.js       # File upload routes
│   │   └── notifications.js # Push notification routes
│   ├── server.js           # Main server file
│   └── package.json
│
└── Chat/                   # React Native frontend
    ├── src/
    │   ├── config/
    │   │   ├── firebase.js # Firebase config
    │   │   └── api.js      # API service
    │   ├── contexts/
    │   │   ├── AuthContext.js # Authentication context
    │   │   └── ChatContext.js # Chat context
    │   └── screens/
    │       ├── auth/       # Authentication screens
    │       ├── chat/       # Chat screens
    │       ├── contacts/   # Contact screens
    │       └── profile/    # Profile screens
    ├── App.js              # Main app component
    └── package.json
```

### Mobile App Setup

1. Install Expo Go app on your mobile device
2. Scan the QR code from the Expo development server
3. Or run on simulator/emulator:
   ```bash
   npm run android  # For Android
   npm run ios      # For iOS
   ```

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/signin` - User login
- `POST /api/auth/forgot-password` - Send password reset email
- `POST /api/auth/reset-password` - Reset password
- `POST /api/auth/signout` - User logout

### Users
- `GET /api/users` - Get all users
- `GET /api/users/profile` - Get current user profile
- `PUT /api/users/profile` - Update user profile
- `GET /api/users/:userId` - Get specific user
- `POST /api/users/fcm-token` - Update FCM token
- `POST /api/users/online-status` - Update online status

### Chats
- `GET /api/chats` - Get user's chats
- `POST /api/chats` - Create new chat
- `GET /api/chats/:chatId/messages` - Get chat messages
- `POST /api/chats/:chatId/messages` - Send message
- `DELETE /api/chats/:chatId/messages/:messageId` - Delete message

### Upload
- `POST /api/upload/image` - Upload image
- `POST /api/upload/video` - Upload video
- `POST /api/upload/file` - Upload file
- `DELETE /api/upload/:fileName` - Delete file

### Notifications
- `POST /api/notifications/send` - Send notification
- `POST /api/notifications/send-to-chat` - Send chat notification
- `GET /api/notifications` - Get user notifications
- `PUT /api/notifications/:notificationId/read` - Mark as read
- `PUT /api/notifications/read-all` - Mark all as read
- `DELETE /api/notifications/:notificationId` - Delete notification

## Firestore Database Structure

### Users Collection
```javascript
/users/{userId}
{
  uid: string,
  email: string,
  displayName: string,
  photoURL: string,
  createdAt: timestamp,
  lastSeen: timestamp,
  isOnline: boolean,
  fcmToken: string,
  status: string
}
```

### Chats Collection
```javascript
/chats/{chatId}
{
  participants: [string],
  createdAt: timestamp,
  lastMessageAt: timestamp,
  lastMessage: {
    content: string,
    type: string,
    senderId: string,
    createdAt: timestamp
  },
  unreadCount: {
    [userId]: number
  }
}
```

### Messages Collection
```javascript
/chats/{chatId}/messages/{messageId}
{
  senderId: string,
  content: string,
  type: string, // text, image, video, file
  mediaURL: string,
  fileName: string,
  fileSize: number,
  createdAt: timestamp,
  readBy: [string],
  readAt: timestamp
}
```

### Notifications Collection
```javascript
/notifications/{notificationId}
{
  recipientId: string,
  senderId: string,
  chatId: string,
  title: string,
  body: string,
  data: object,
  sentAt: timestamp,
  read: boolean
}
```

## Environment Variables

### Backend (.env)
- `PORT` - Server port (default: 5000)
- `NODE_ENV` - Environment (development/production)
- `FIREBASE_*` - Firebase configuration
- `JWT_SECRET` - JWT signing secret
- `JWT_EXPIRES_IN` - JWT expiration time
- `MAX_FILE_SIZE` - Maximum file upload size
- `ALLOWED_FILE_TYPES` - Allowed file types for upload

## Development

### Backend Development
```bash
cd Backend
npm run dev  # Start with nodemon
```

### Frontend Development
```bash
cd Chat
npm start    # Start Expo development server
```

## License

This project is licensed under the MIT License.

## Support

For support and questions, please open an issue on GitHub or contact the development team. 