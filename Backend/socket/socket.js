import { Server } from "socket.io";
import http from "http";
import express from "express";

const app = express();

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*", // Add your Frontend URLs here
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

const userSocketMap = {};

export const getReceiverSocketId = (receiverId) => {
  // 🚨 FIXED: Force String to prevent MongoDB ObjectId mismatches!
  return userSocketMap[String(receiverId)];
};

io.on("connection", (socket) => {
  console.log(`📡 A client connected. Socket Session ID: ${socket.id}`);

  const userId = socket.handshake.query.userId;
  console.log(`👤 User ID mapped: ${userId}`);

  if (userId && userId !== "undefined") {
    // 🚨 FIXED: Map using String
    userSocketMap[String(userId)] = socket.id;
  }

  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  socket.on("disconnect", () => {
    console.log(`🔌 Client disconnected. Session ID: ${socket.id}`);
    if (userId) {
      // 🚨 FIXED: Delete using String
      delete userSocketMap[String(userId)];
    }

    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});

export { app, io, server };
