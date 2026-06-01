import { Conversation } from "../models/conversation.models.js";
import { Message } from "../models/message.models.js";
import { getReceiverSocketId, io } from "../socket/socket.js";

// 1. Controller to handle sending messages
export const sendMessage = async (req, res) => {
  try {
    const { receiverId } = req.params;
    const { content } = req.body;
    const senderId = req.user._id;

    if (!content || content.trim() === "") {
      return res
        .status(400)
        .json({ message: "Message content cannot be empty" });
    }

    let conversation = await Conversation.findOne({
      participants: { $all: [senderId, receiverId] },
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [senderId, receiverId],
      });
    }

    const newMessage = await Message.create({
      conversationId: conversation._id,
      sender: senderId,
      receiver: receiverId,
      content,
    });

    conversation.lastMessage = newMessage._id;
    await conversation.save({ validateBeforeSave: false });

    // 🔥 ADDED DEBUG LOGS
    console.log("-----------------------------------------");
    console.log("📩 MESSAGE INITIATED!");
    console.log("Target Receiver ID:", String(receiverId));

    const receiverSocketId = getReceiverSocketId(receiverId);

    if (receiverSocketId) {
      console.log("✅ MATCH FOUND! Emitting to socket:", receiverSocketId);
      io.to(receiverSocketId).emit("newMessage", newMessage);
    } else {
      console.log("❌ NO MATCH FOUND! Receiver is offline or ID mismatch.");
    }
    console.log("-----------------------------------------");

    return res.status(201).json({
      message: "Message sent successfully",
      newMessage,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Something went wrong while sending the message",
      error: error.message,
    });
  }
};

// 2. Controller to get chat history
export const getMessages = async (req, res) => {
  try {
    const { targetUserId } = req.params;
    const currentUserId = req.user._id;

    // Find the 1v1 room holding these two specific users
    const conversation = await Conversation.findOne({
      participants: { $all: [currentUserId, targetUserId] },
    });

    // If they have never messaged before, don't throw an error; just send an empty array back
    if (!conversation) {
      return res.status(200).json({ messages: [] });
    }

    // Pull every text bubble tied to this room's unique ID, ordered from oldest to newest
    const messages = await Message.find({
      conversationId: conversation._id,
    }).sort({ createdAt: 1 });

    return res.status(200).json({
      message: "Chat history retrieved successfully",
      messages,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Something went wrong while fetching chat history",
      error: error.message,
    });
  }
};

// 🔥 3. NEW: Controller to get or create a conversation when clicking "Message" on a profile
export const getOrCreateConversation = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const { targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ message: "Target User ID is required" });
    }

    // Check if conversation already exists between these two users
    let conversation = await Conversation.findOne({
      participants: { $all: [currentUserId, targetUserId] },
    });

    // If it exists, return it
    if (conversation) {
      return res.status(200).json(conversation);
    }

    // If it doesn't exist, create an empty one
    const newConversation = await Conversation.create({
      participants: [currentUserId, targetUserId],
    });

    return res.status(201).json(newConversation);
  } catch (error) {
    console.error("Error in getOrCreateConversation:", error);
    return res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};
