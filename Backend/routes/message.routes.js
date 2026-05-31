import express from "express";
import { verifyJWT } from "../Middlewares/auth.middleware.js";
import { 
  sendMessage, 
  getMessages, 
  getOrCreateConversation // <-- Import it here
} from "../controllers/message.controller.js";

const messageRouter = express.Router();

// <-- Add this route for your frontend button
messageRouter.post("/getOrCreate", verifyJWT, getOrCreateConversation); 

messageRouter.get("/history/:targetUserId", verifyJWT, getMessages);
messageRouter.post("/send/:receiverId", verifyJWT, sendMessage);

export default messageRouter;