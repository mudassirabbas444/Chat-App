import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import apiService from '../config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const profileData = userDoc.data();
            setUserProfile(profileData);
            setUser(firebaseUser);
             const token = await firebaseUser.getIdToken();
            await apiService.setAuthToken(token);
          }
        } catch (error) {
          console.error('Error fetching user profile:', error);
          setUser(firebaseUser);
        }
      } else {
        setUser(null);
        setUserProfile(null);
        await apiService.removeAuthToken();
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signUp = async (email, password, displayName, photoURL = null) => {
    try {
      setLoading(true);
      
     
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;

      await updateProfile(firebaseUser, {
        displayName,
        photoURL
      });

      const userData = {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName,
        photoURL,
        createdAt: new Date(),
        lastSeen: new Date(),
        isOnline: true,
        fcmToken: null
      };

      await setDoc(doc(db, 'users', firebaseUser.uid), userData);

      const token = await firebaseUser.getIdToken();
      await apiService.setAuthToken(token);

      setUserProfile(userData);
      return { success: true, user: firebaseUser };
    } catch (error) {
      console.error('Sign up error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signIn = async (email, password) => {
    try {
      setLoading(true);
      
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;

      const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (userDoc.exists()) {
        const profileData = userDoc.data();
        setUserProfile(profileData);
        
        await setDoc(doc(db, 'users', firebaseUser.uid), {
          ...profileData,
          isOnline: true,
          lastSeen: new Date()
        }, { merge: true });
      }

      const token = await firebaseUser.getIdToken();
      await apiService.setAuthToken(token);

      return { success: true, user: firebaseUser };
    } catch (error) {
      console.error('Sign in error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const signOutUser = async () => {
    try {
      setLoading(true);
      
      if (user) {
        await setDoc(doc(db, 'users', user.uid), {
          isOnline: false,
          lastSeen: new Date()
        }, { merge: true });
      }

      await signOut(auth);
      await apiService.removeAuthToken();
      
      setUser(null);
      setUserProfile(null);
    } catch (error) {
      console.error('Sign out error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const forgotPassword = async (email) => {
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (error) {
      console.error('Forgot password error:', error);
      throw error;
    }
  };

  const updateUserProfile = async (updates) => {
    try {
      if (!user) throw new Error('No user logged in');

      await updateProfile(user, updates);

      await setDoc(doc(db, 'users', user.uid), {
        ...updates,
        updatedAt: new Date()
      }, { merge: true });

      setUserProfile(prev => ({ ...prev, ...updates }));

      return { success: true };
    } catch (error) {
      console.error('Update profile error:', error);
      throw error;
    }
  };
  const updateFCMToken = async (fcmToken) => {
    try {
      if (!user) return;

      await setDoc(doc(db, 'users', user.uid), {
        fcmToken,
        updatedAt: new Date()
      }, { merge: true });

      setUserProfile(prev => ({ ...prev, fcmToken }));
    } catch (error) {
      console.error('Update FCM token error:', error);
    }
  };
  const updateOnlineStatus = async (isOnline) => {
    try {
      if (!user) return;

      await setDoc(doc(db, 'users', user.uid), {
        isOnline,
        lastSeen: new Date()
      }, { merge: true });

      setUserProfile(prev => ({ 
        ...prev, 
        isOnline,
        lastSeen: new Date()
      }));
    } catch (error) {
      console.error('Update online status error:', error);
    }
  };

  const value = {
    user,
    userProfile,
    loading,
    signUp,
    signIn,
    signOut: signOutUser,
    forgotPassword,
    updateUserProfile,
    updateFCMToken,
    updateOnlineStatus
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}; 