import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const checkLoginStatus = async () => {
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      const userData = await AsyncStorage.getItem('userData');
      if (userToken && userData) {
        setUser(JSON.parse(userData));
      }
    } catch (e) {
      console.log('Error restoring session:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkLoginStatus();
  }, []);

  const login = async (identifier, password) => {
    try {
      let payload = { password: password };
      if (identifier.includes('@')) {
        payload.email = identifier.toLowerCase().trim();
      } else {
        payload.userName = identifier.trim();
      }

      const response = await api.post('/user/signin', payload);
      const { activeToken, userData } = response.data;

      await AsyncStorage.setItem('userToken', activeToken);
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
      
      setUser(userData);
      return { success: true };
    } catch (error) {
      console.log('Login Error:', error.response?.data);
      return {
        success: false,
        message: error.response?.data?.message || 'Login failed. Check your credentials.'
      };
    }
  };

  const signup = async (name, userName, email, profession, password) => {
    try {
      await api.post('/user/signup', {
        name,
        userName: userName.trim(),
        email: email.toLowerCase().trim(),
        profession,
        password
      });

      return { success: true };
    } catch (error) {
      console.log('Signup Error:', error.response?.data);
      return {
        success: false,
        message: error.response?.data?.message || 'Failed to create account.'
      };
    }
  };

  const logout = async () => {
    setIsLoading(true);
    setUser(null);
    await AsyncStorage.removeItem('userToken');
    await AsyncStorage.removeItem('userData');
    setIsLoading(false);
  };

  // 🔥 NEW: Global Axios Interceptor for 401 Auto-Logout
  useEffect(() => {
    const responseInterceptor = api.interceptors.response.use(
      (response) => {
        // If the request succeeds, return the response normally
        return response;
      },
      async (error) => {
        // Catch 401 Unauthorized errors globally (Token Expired)
        if (error.response && error.response.status === 401) {
          console.warn('Session expired. Auto-logging out...');
          await logout();
        }
        
        // Pass the error down so local try/catch blocks can still handle it if needed
        return Promise.reject(error);
      }
    );

    // Cleanup the interceptor when the app unmounts
    return () => {
      api.interceptors.response.eject(responseInterceptor);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ login, signup, logout, user, setUser, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};