import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import io from 'socket.io-client';
import { AuthContext } from './AuthContext';

export const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { user } = useContext(AuthContext);

  // Map localhost address according to platform constraints
  const SOCKET_URL = Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

  useEffect(() => {
    // Establish connection only when user is authenticated
    if (!user) return;

    const newSocket = io(SOCKET_URL, {
      query: { userId: user._id },
    });
    
    setSocket(newSocket);
    
    // Clean up connection on user state changes or component unmount
    return () => {
      newSocket.disconnect();
      setSocket(null);
    };
  }, [user]);

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
};