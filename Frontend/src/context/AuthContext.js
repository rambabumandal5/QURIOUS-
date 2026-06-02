import React, { createContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../services/api";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch user token and data concurrently
  const checkLoginStatus = async () => {
    try {
      const [[, userToken], [, userData]] = await AsyncStorage.multiGet([
        "userToken",
        "userData",
      ]);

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

      // Store token and user data in storage
      await Promise.all([
        AsyncStorage.setItem("userToken", activeToken),
        AsyncStorage.setItem("userData", JSON.stringify(userData)),
      ]);

      setUser(userData);
      return { success: true };
    } catch (error) {
      const responseData = error.response?.data;
      let backendMsg = "Login failed. Check your credentials.";

      if (responseData) {
        try {
          const parsed =
            typeof responseData === "string"
              ? JSON.parse(responseData)
              : responseData;
          backendMsg = parsed.message || parsed.error || backendMsg;
        } catch (e) {
          backendMsg = responseData;
        }
      }

      return { success: false, message: backendMsg };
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
      const responseData = error.response?.data;
      let backendMsg = "Failed to create account.";

      if (responseData) {
        backendMsg =
          typeof responseData === "string"
            ? responseData
            : responseData.message || responseData.error || backendMsg;
      }

      return { success: false, message: backendMsg };
    }
  };

  const logout = async () => {
    setIsLoading(true);
    setUser(null);
    await AsyncStorage.multiRemove(["userToken", "userData"]);
    setIsLoading(false);
  };

  useEffect(() => {
    const responseInterceptor = api.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401) {
          const originalRequest = error.config;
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
