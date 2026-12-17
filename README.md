# Chat App

A real-time one-to-one chat application with a React Native (Expo) mobile client, an Express.js REST backend, and Firebase (Authentication, Firestore, Storage, Cloud Messaging).

## Overview

Chat App is a mobile messaging project split into two parts: an Expo/React Native client in `Chat/` and a Node.js/Express API in `Backend/`. The client signs users in with Firebase Authentication, keeps chat lists and messages in sync with Firestore real-time listeners, and talks to the backend for user, chat, upload and notification operations. The backend uses the Firebase Admin SDK to verify Firebase ID tokens and to read and write Firestore and Storage.

## Features

- Email and password sign up, sign in, sign out and password reset
- Contacts screen listing registered users with search
- User profiles with online status and last seen, plus FCM token registration
- One-to-one chats with real-time message sync through Firestore `onSnapshot` listeners
- Text messages and image, video and file attachments (uploaded through the backend to Firebase Storage)
- Read receipts: messages fetched by the recipient are marked as read through a `readBy` list
- Offset-based pagination of chats and messages
- Message deletion
- Notification records stored in Firestore, with endpoints to send, list, mark as read and delete
- Backend hardening with `helmet`, `cors`, request validation (`express-validator`), rate limiting dependencies and request logging (`morgan`)

Not yet implemented in the code: Google sign-in and the message copy and forward actions (these show "coming soon" or placeholder behavior).

## Tech stack

Mobile client (`Chat/`)

- React Native 0.7x via Expo (`expo ~53`), React Navigation (stack and bottom tabs)
- `react-native-gifted-chat` for the chat UI
- Firebase JS SDK (Auth, Firestore, Storage, Messaging)
- `expo-image-picker`, `expo-document-picker`, `expo-notifications`, AsyncStorage

Backend (`Backend/`)

- Node.js, Express 5
- Firebase Admin SDK (Firestore, Storage, Auth) and Firebase JS SDK
- `multer` for uploads, `jsonwebtoken`, `bcryptjs`
- `helmet`, `cors`, `morgan`, `express-validator`, `express-rate-limit`, `node-cron`, `dotenv`
- `nodemon` for development

## Project structure

```
Backend/
  server.js          Express entry point and route mounting
  config/            Firebase Admin and App SDK initialization (firebase.js)
  middleware/        Firebase ID token verification
  routes/            auth, users, chats, upload and notifications routes
Chat/
  App.js             Navigation setup and app root
  app.json           Expo app configuration
  assets/            App icons and splash image
  src/
    config/          Firebase client configuration and API client
    contexts/        AuthContext and ChatContext
    screens/         auth, chat, contacts and profile screens
```

## Prerequisites

- Node.js 18 or later and npm
- A Firebase project with Authentication (email/password), Firestore, Storage and Cloud Messaging enabled
- A Firebase service account for the backend
- Expo Go on a device, or an Android or iOS simulator

## Setup and installation

```bash
git clone https://github.com/mudassirabbas444/Chat-App.git
cd Chat-App

cd Backend
npm install

cd ../Chat
npm install
```

Backend Firebase credentials: `Backend/config/firebase.js` contains empty `serviceAccount` and `firebaseConfig` objects that must be filled with your own Firebase service account and web app configuration. Client Firebase settings live in `Chat/src/config/firebase.js`, and the backend URL used by the app is set in `Chat/src/config/api.js` (`http://localhost:5000/api` in development; replace the production placeholder before releasing). Use your own Firebase project values and never commit credentials.

### Environment variables

Create `Backend/.env`. Variables read by the backend code:

| Variable | Purpose |
| --- | --- |
| `PORT` | Port the API listens on (default `5000`) |
| `NODE_ENV` | Runtime environment (`development` or `production`) |
| `JWT_SECRET` | Secret used to sign JWTs |
| `JWT_EXPIRES_IN` | JWT lifetime |
| `MAX_FILE_SIZE` | Maximum upload size in bytes (default 10 MB) |
| `ALLOWED_FILE_TYPES` | Comma-separated list of accepted upload MIME types (default JPEG, PNG, GIF, MP4, QuickTime and PDF) |

## Running locally

Start the API:

```bash
cd Backend
npm run dev
```

Start the Expo development server in a second terminal:

```bash
cd Chat
npm start
```

Scan the QR code with Expo Go, or run `npm run android`, `npm run ios` or `npm run web` from `Chat/`. When testing on a physical device, point `API_BASE_URL` in `Chat/src/config/api.js` at your computer's LAN address instead of `localhost`.

Production backend: `cd Backend && npm start`.

## API overview

All routes are prefixed with `/api`. Most routes require a Firebase ID token in the `Authorization: Bearer` header.

| Group | Endpoints |
| --- | --- |
| `/auth` | `POST /signup`, `POST /signin`, `POST /forgot-password`, `POST /reset-password`, `POST /signout` |
| `/users` | `GET /`, `GET /profile`, `PUT /profile`, `GET /:userId`, `POST /fcm-token`, `POST /online-status` |
| `/chats` | `GET /`, `POST /`, `GET /:chatId/messages`, `POST /:chatId/messages`, `DELETE /:chatId/messages/:messageId` |
| `/upload` | `POST /image`, `POST /video`, `POST /file`, `DELETE /:fileName` |
| `/notifications` | `POST /send`, `POST /send-to-chat`, `GET /`, `PUT /:notificationId/read`, `PUT /read-all`, `DELETE /:notificationId` |

## Firestore data model

- `users/{userId}`: profile fields, online status, last seen and FCM token
- `chats/{chatId}`: participants, last message, unread counts
- `chats/{chatId}/messages/{messageId}`: sender, content, type (text, image, video, file), media URL, file metadata and `readBy`
- `notifications/{notificationId}`: recipient, sender, chat, title, body, read flag
