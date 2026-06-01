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
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";
import MessageBubble from "../components/MessageBubble";
import { io } from "socket.io-client";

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

  useEffect(() => {
    if (!currentUser?._id || !activeTargetId) return;

    const BACKEND_URL = "http://172.20.10.3:5000";

    const socket = io(BACKEND_URL, {
      query: { userId: currentUser._id },
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("✅ Socket Connected successfully! Session ID:", socket.id);
    });

    socket.on("connect_error", (error) => {
      console.log("❌ Socket Connection Error:", error.message);
    });

    socket.on("newMessage", (newMessage) => {
      console.log("📨 Live socket message received:", newMessage);

      if (String(newMessage.sender) === String(activeTargetId)) {
        setMessages((prev) => [...prev, newMessage]);

        setTimeout(() => {
          flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
      } else {
        console.log("Ignored message: Belongs to a different user session.");
      }
    });

    return () => {
      socket.off("connect");
      socket.off("connect_error");
      socket.off("newMessage");
      socket.disconnect();
    };
  }, [currentUser?._id, activeTargetId]);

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
        <ActivityIndicator size="large" color="#0084FF" />
        <Text style={styles.loadingText}>Loading chat...</Text>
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

  const defaultPfp = `https://ui-avatars.com/api/?name=${encodeURIComponent(headerTitleText)}&background=0084FF&color=fff&size=100`;
  const avatarUrl = targetUser?.profileUrl || defaultPfp;
  const hasText = text.trim().length > 0;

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
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={28} color="#0084FF" />
          </TouchableOpacity>

          {/* Made Header User Info Clickable - FIXED to use userName */}
          <TouchableOpacity
            style={styles.headerUserInfo}
            activeOpacity={0.7}
            onPress={() => {
              if (targetUser?.userName) {
                navigation.navigate("OtherUserProfileScreen", {
                  userName: targetUser.userName,
                });
              } else {
                alert("Cannot load profile: Username missing.");
              }
            }}
          >
            <Image source={{ uri: avatarUrl }} style={styles.headerAvatar} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              {headerTitleText}
            </Text>
          </TouchableOpacity>

          <View style={styles.spacer} />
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
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Message..."
              placeholderTextColor="#8E8E93"
              value={text}
              onChangeText={setText}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, !hasText && styles.sendBtnDisabled]}
              onPress={handleSend}
              disabled={!hasText}
            >
              <Ionicons
                name="arrow-up"
                size={18}
                color={hasText ? "#fff" : "#8E8E93"}
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  mainLayout: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#ffffff",
  },
  loadingText: {
    marginTop: 12,
    color: "#8E8E93",
    fontSize: 15,
    fontWeight: "500",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 10,
    backgroundColor: "rgba(255, 255, 255, 0.98)",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5EA",
    zIndex: 10,
  },
  backBtn: {
    padding: 4,
    marginRight: 4,
  },
  headerUserInfo: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
    backgroundColor: "#F2F2F7",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E5E5EA",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#000000",
    letterSpacing: -0.4,
    flex: 1,
  },
  spacer: {
    width: 32,
  },
  chatList: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    gap: 8,
  },
  inputContainer: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 12 : 16,
    backgroundColor: "#ffffff",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E5E5EA",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: "#F2F2F7",
    borderRadius: 24,
    paddingLeft: 16,
    paddingRight: 6,
    paddingTop: 4,
    paddingBottom: 4,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#000000",
    maxHeight: 120,
    paddingTop: 8,
    paddingBottom: 8,
    marginRight: 8,
  },
  sendBtn: {
    backgroundColor: "#0084FF",
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 2,
  },
  sendBtnDisabled: {
    backgroundColor: "#E5E5EA",
  },
});
