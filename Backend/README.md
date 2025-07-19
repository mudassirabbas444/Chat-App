# Backend Firebase Configuration

This directory contains the Firebase configuration and initialization for the backend of the project.

## Files
- `firebase.js`: Handles the initialization of Firebase Admin SDK and Firebase App SDK, and exports the necessary Firebase services for use in the backend.

## Firebase Setup
- Uses both `firebase-admin` (for server-side operations) and `firebase/app` (for client-side operations).
- Initializes Firestore, Storage, and Auth services.

### Example Usage
```js
const { db, storage, auth, firebaseApp } = require('./config/firebase');

// Example: Access Firestore
const usersRef = db.collection('users');
```

## Environment Variables
Sensitive credentials (such as the service account) should be securely managed and not hardcoded in production environments.

## Exports
- `admin`: Firebase Admin instance
- `db`: Firestore database instance
- `storage`: Firebase storage instance
- `auth`: Firebase authentication instance
- `firebaseApp`: Firebase App instance

---
**Note:**
- The current `serviceAccount` object is empty. You should provide your Firebase service account credentials for full functionality.
- Never commit sensitive credentials to version control. 