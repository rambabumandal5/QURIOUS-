import { Conversation } from "../models/conversation.models.js";
import { Message } from "../models/message.models.js";
import { getReceiverSocketId, io } from "../socket/socket.js";

// Send message to participant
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

    // Debug logging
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

// Get message history
export const getMessages = async (req, res) => {
  try {
    const { targetUserId } = req.params;
    const currentUserId = req.user._id;

    // Find conversation involving both participants
    const conversation = await Conversation.findOne({
      participants: { $all: [currentUserId, targetUserId] },
    });

    // Return empty list if no conversation exists yet
    if (!conversation) {
      return res.status(200).json({ messages: [] });
    }

    // Fetch messages for the conversation sorted chronologically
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

// Get or create conversation between two users
export const getOrCreateConversation = async (req, res) => {
  try {
    const currentUserId = req.user._id;
    const { targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ message: "Target User ID is required" });
    }

    // Check if conversation already exists
    let conversation = await Conversation.findOne({
      participants: { $all: [currentUserId, targetUserId] },
    });

    // Return existing conversation if found
    if (conversation) {
      return res.status(200).json(conversation);
    }

    // Initialize new conversation if none exists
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
