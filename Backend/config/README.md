# Backend/config Directory

This directory contains configuration files for the backend services.

## Files
- `firebase.js`: Sets up and exports Firebase Admin and App SDKs, including Firestore, Storage, and Auth services for use throughout the backend.

## Usage
Import the required Firebase services from this module in your backend code:

```js
const { db, storage, auth, firebaseApp } = require('./config/firebase');
```

## Security Note
- The `serviceAccount` object in `firebase.js` should contain your Firebase service account credentials. Do **not** commit sensitive credentials to version control.
- For production, use environment variables or a secure secrets manager to provide credentials. 