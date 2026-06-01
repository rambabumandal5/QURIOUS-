import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  Image,
  SafeAreaView,
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useIsFocused } from "@react-navigation/native";
import api from "../services/api";

export default function ChatListScreen() {
  const navigation = useNavigation();
  const isFocused = useIsFocused();

  const [followedUsers, setFollowedUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [chatLoadingId, setChatLoadingId] = useState(null);

  const fetchFollowedUsers = async (showLoadingIndicator = true) => {
    if (showLoadingIndicator) setIsLoading(true);
    try {
      const response = await api.get("/user/following");
      const usersList = response.data.following || [];
      setFollowedUsers(usersList);
    } catch (error) {
      console.error("Error fetching followed users:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isFocused) {
      fetchFollowedUsers(true);
      setSearchQuery(""); // Clear search when returning to screen
    }
  }, [isFocused]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchFollowedUsers(false);
  };

  const handleOpenChat = async (targetUser) => {
    setChatLoadingId(targetUser._id);
    try {
      const response = await api.post("/message/getOrCreate", {
        targetUserId: targetUser._id,
      });

      navigation.navigate("ChatScreen", {
        conversationId: response.data._id,
        targetUser: targetUser,
        targetUserId: targetUser._id,
      });
    } catch (error) {
      console.error("Error starting conversation:", error);
      alert("Could not open conversation. Please try again.");
    } finally {
      setChatLoadingId(null);
    }
  };

  // UX Improvement: Filter users based on search input
  const filteredUsers = useMemo(() => {
    if (!searchQuery.trim()) return followedUsers;
    return followedUsers.filter(
      (user) =>
        user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.userName?.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [followedUsers, searchQuery]);

  const renderItem = ({ item }) => {
    const targetUser = item;
    const defaultPfp = `https://ui-avatars.com/api/?name=${encodeURIComponent(targetUser.name)}&background=0088cc&color=fff&size=150`;
    const isOpeningThisChat = chatLoadingId === targetUser._id;

    return (
      <Pressable
        style={({ pressed }) => [
          styles.chatRow,
          pressed && styles.chatRowPressed,
        ]}
        onPress={() => handleOpenChat(targetUser)}
        disabled={chatLoadingId !== null}
      >
        <View style={styles.avatarContainer}>
          <Image
            source={{ uri: targetUser.profileUrl || defaultPfp }}
            style={styles.avatar}
          />
          {/* Optional: Add a green dot here if you ever implement online status */}
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.name} numberOfLines={1}>
            {targetUser.name}
          </Text>
          <Text style={styles.username} numberOfLines={1}>
            @{targetUser.userName}
          </Text>
        </View>

        <View style={styles.rightAction}>
          {isOpeningThisChat ? (
            <ActivityIndicator size="small" color="#0088cc" />
          ) : (
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={20}
              color="#D1D5DB"
            />
          )}
        </View>
      </Pressable>
    );
  };

  const renderEmptyState = () => {
    if (searchQuery.trim() !== "") {
      return (
        <View style={styles.centerContainer}>
          <Ionicons
            name="search-outline"
            size={48}
            color="#D1D5DB"
            style={{ marginBottom: 16 }}
          />
          <Text style={styles.emptyText}>No users found</Text>
          <Text style={styles.emptySubText}>
            We couldn't find anyone matching "{searchQuery}"
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.centerContainer}>
        <View style={styles.iconCircle}>
          <Ionicons name="people" size={32} color="#0088cc" />
        </View>
        <Text style={styles.emptyText}>No connections yet</Text>
        <Text style={styles.emptySubText}>
          Follow users to start messaging them here.
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {/* Modern Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Messages</Text>
          <Text style={styles.headerSubtitle}>Start a conversation</Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons
              name="search"
              size={20}
              color="#9CA3AF"
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search people..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#0088cc" />
            <Text style={styles.loadingText}>Loading contacts...</Text>
          </View>
        ) : (
          <FlatList
            data={filteredUsers}
            keyExtractor={(item) => item._id}
            renderItem={renderItem}
            contentContainerStyle={[
              styles.listContainer,
              filteredUsers.length === 0 && { flex: 1 },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                tintColor="#0088cc"
                colors={["#0088cc"]}
              />
            }
            ListEmptyComponent={renderEmptyState}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
  },
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: "#ffffff",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#111827",
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "500",
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
    height: "100%",
  },
  listContainer: {
    paddingVertical: 8,
  },
  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  chatRowPressed: {
    backgroundColor: "#F9FAFB", // Smooth native-feeling highlight on tap
  },
  avatarContainer: {
    marginRight: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#E5E7EB",
    borderWidth: 1,
    borderColor: "#F3F4F6",
  },
  textContainer: {
    flex: 1,
    justifyContent: "center",
    paddingRight: 16,
  },
  name: {
    fontSize: 17,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  username: {
    fontSize: 14,
    color: "#6B7280",
    fontWeight: "400",
  },
  rightAction: {
    width: 24,
    alignItems: "flex-end",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    color: "#6B7280",
    fontSize: 15,
    fontWeight: "500",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
    marginTop: 60,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#EFF6FF", // Soft blue background for the icon
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  emptyText: {
    color: "#111827",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
  },
  emptySubText: {
    color: "#6B7280",
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
  },
});
