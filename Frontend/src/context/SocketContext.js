import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import io from 'socket.io-client';
import { AuthContext } from './AuthContext';

export const SocketContext = createContext();

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { user } = useContext(AuthContext);

  // Android Emulator uses 10.0.2.2 to point to your computer's localhost
  // iOS Simulator uses standard localhost
  const SOCKET_URL = Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

  useEffect(() => {
    // Only establish a socket connection if the user is logged in
    if (!user) return;

    const newSocket = io(SOCKET_URL, {
      query: { userId: user._id },
    });
    
    setSocket(newSocket);
    
    // Cleanup function: runs automatically when 'user' changes (logout) or component unmounts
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