const admin = require('firebase-admin');
const { initializeApp } = require('firebase/app');

const serviceAccount = {
  };

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const firebaseConfig = {
  
};

const firebaseApp = initializeApp(firebaseConfig);

const db = admin.firestore();
const storage = admin.storage();
const auth = admin.auth();

module.exports = {
  admin,
  db,
  storage,
  auth,
  firebaseApp
}; 