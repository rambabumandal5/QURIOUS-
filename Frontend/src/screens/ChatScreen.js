import React, { useState, useEffect, useContext, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";

// 🎯 IMPORT CUSTOM COMPONENTS & UTILITIES
import MessageBubble from "../components/MessageBubble";
import { io } from "socket.io-client"; // <-- Added Socket.io client import

export default function ChatScreen({ route, navigation }) {
  const {
    conversationId = null,
    targetUser = null,
    targetUserId = null,
  } = route.params || {};
  const { user: currentUser } = useContext(AuthContext);

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const flatListRef = useRef();

  const activeTargetId =
    typeof targetUserId === "string" ? targetUserId : targetUser?._id || null;

  // 1. Manage bottom tab bar layout visibility
  useEffect(() => {
    const parent = navigation.getParent();
    if (parent) {
      parent.setOptions({
        tabBarStyle: { display: "none" },
      });
    }

    return () => {
      if (parent) {
        parent.setOptions({
          tabBarStyle: undefined,
        });
      }
    };
  }, [navigation]);

  // 2. HTTP Fetch for initial historical messages
  useEffect(() => {
    if (!activeTargetId) {
      alert("Error: Missing user information to load chat.");
      navigation.goBack();
      return;
    }

    const fetchChatHistory = async () => {
      try {
        const response = await api.get(`/message/history/${activeTargetId}`);
        setMessages(response.data.messages || []);
      } catch (error) {
        console.error("Failed fetching messages:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchChatHistory();
  }, [activeTargetId]);

  // 🔥 3. REAL-TIME ENGINE: Socket Connection and event listeners
  useEffect(() => {
    if (!currentUser?._id || !activeTargetId) return;

    // NOTE: Replace the string below with your server's backend URL.
    // If testing on a physical mobile device, use your machine's Local IP address (e.g., 'http://192.168.x.x:5000')
    const BACKEND_URL = "http://YOUR_BACKEND_IP_OR_URL:5000";

    // Initialize socket client connection, forwarding the user ID to match server-side mapping requirements
    const socket = io(BACKEND_URL, {
      query: { userId: currentUser._id },
    });

    // Handle real-time incoming messages dispatched from the server backend
    socket.on("newMessage", (newMessage) => {
      // Validate that the arriving message belongs to this current active single conversation instance
      if (newMessage.sender === activeTargetId) {
        setMessages((prev) => [...prev, newMessage]);

        // Push view scroll area forward downward matching content addition
        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      }
    });

    // Cleanup active client subscriptions on screen destruction/unmount
    return () => {
      socket.off("newMessage");
      socket.disconnect();
    };
  }, [currentUser?._id, activeTargetId]);

  // 4. Send operational text bubble handling
  const handleSend = async () => {
    if (!text.trim() || !activeTargetId) return;

    const messageToSend = text.trim();
    setText("");

    try {
      const response = await api.post(`/message/send/${activeTargetId}`, {
        content: messageToSend,
      });

      setMessages((prev) => [...prev, response.data.newMessage]);
      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    } catch (error) {
      console.error("Message send failed:", error);
      alert("Message failed to send.");
    }
  };

  const renderMessageItem = ({ item }) => {
    if (!item || !item.content) return null;

    const isMe = item.sender === currentUser?._id;
    return <MessageBubble message={item} isMine={isMe} />;
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0088cc" />
      </View>
    );
  }

  let headerTitleText = "Chat";
  if (targetUser) {
    const prospectiveName = targetUser.name || targetUser.userName;
    if (prospectiveName && typeof prospectiveName === "string") {
      headerTitleText = prospectiveName;
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.mainLayout}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={24} color="#1a1a1a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{headerTitleText}</Text>
          <View style={{ width: 24 }} />
        </View>

        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) =>
            item?._id ? String(item._id) : Math.random().toString()
          }
          renderItem={renderMessageItem}
          style={styles.chatList}
          contentContainerStyle={styles.listContent}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor="#8e8e93"
            value={text}
            onChangeText={setText}
            multiline
          />
          <TouchableOpacity style={styles.sendBtn} onPress={handleSend}>
            <Ionicons name="send" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9f9f9" },
  mainLayout: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#1a1a1a" },
  chatList: { flex: 1 },
  listContent: { paddingHorizontal: 15, paddingVertical: 10, gap: 10 },
  inputContainer: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: "#fff",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
    paddingBottom: Platform.OS === "ios" ? 10 : 15,
  },
  input: {
    flex: 1,
    backgroundColor: "#f0f0f0",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    fontSize: 15,
    maxHeight: 100,
    marginRight: 10,
    color: "#1a1a1a",
  },
  sendBtn: {
    backgroundColor: "#0088cc",
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
});
