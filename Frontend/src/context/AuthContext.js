import React, { createContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../services/api";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const checkLoginStatus = async () => {
    try {
      const userToken = await AsyncStorage.getItem("userToken");
      const userData = await AsyncStorage.getItem("userData");
      if (userToken && userData) {
        setUser(JSON.parse(userData));
      }
    } catch (e) {
      console.log("Error restoring session:", e);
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
      if (identifier.includes("@")) {
        payload.email = identifier.toLowerCase().trim();
      } else {
        payload.userName = identifier.trim();
      }

      const response = await api.post("/user/signin", payload);
      const { activeToken, userData } = response.data;

      await AsyncStorage.setItem("userToken", activeToken);
      await AsyncStorage.setItem("userData", JSON.stringify(userData));

      setUser(userData);
      return { success: true };
    } catch (error) {
      console.log("Login Error Raw:", error.response?.data);

      let backendMsg = "Login failed. Check your credentials.";
      const responseData = error.response?.data;

      if (responseData) {
        if (typeof responseData === "string") {
          try {
            const parsed = JSON.parse(responseData);
            backendMsg = parsed.message || parsed.error || backendMsg;
          } catch (e) {
            backendMsg = responseData;
          }
        } else {
          backendMsg = responseData.message || responseData.error || backendMsg;
        }
      }

      return {
        success: false,
        message: backendMsg,
      };
    }
  };

  const signup = async (name, userName, email, profession, password) => {
    try {
      await api.post("/user/signup", {
        name,
        userName: userName.trim(),
        email: email.toLowerCase().trim(),
        profession,
        password,
      });

      return { success: true };
    } catch (error) {
      console.log("Signup Error:", error.response?.data);
      let backendMsg = "Failed to create account.";
      const responseData = error.response?.data;

      if (responseData) {
        backendMsg =
          typeof responseData === "string"
            ? responseData
            : responseData.message || responseData.error || backendMsg;
      }

      return {
        success: false,
        message: backendMsg,
      };
    }
  };

  const logout = async () => {
    setIsLoading(true);
    setUser(null);
    await AsyncStorage.removeItem("userToken");
    await AsyncStorage.removeItem("userData");
    setIsLoading(false);
  };

  // 🔥 THE FIX IS HERE: Modified Interceptor
  useEffect(() => {
    const responseInterceptor = api.interceptors.response.use(
      (response) => {
        return response;
      },
      async (error) => {
        if (error.response && error.response.status === 401) {
          const originalRequest = error.config;

          // Only trigger auto-logout if the request was NOT for the signin route
          if (
            originalRequest.url &&
            !originalRequest.url.includes("/user/signin")
          ) {
            console.warn("Session expired. Auto-logging out...");
            await logout();
          }
        }
        return Promise.reject(error);
      },
    );

    return () => {
      api.interceptors.response.eject(responseInterceptor);
    };
  }, []);

  const isAdmin = user?.accountType === "admin";

  return (
    <AuthContext.Provider
      value={{ login, signup, logout, user, setUser, isLoading, isAdmin }}
    >
      {children}
    </AuthContext.Provider>
  );
};
