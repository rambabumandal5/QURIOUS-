import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import api from "../services/api";
import PostCard from "../components/PostCard";

export default function SearchScreen({ navigation }) {
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("posts");

  const [posts, setPosts] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);

  // 🔥 FIXED: Real-time search that relies on the backend, not local filtering
  useEffect(() => {
    const fetchSearchResults = async () => {
      if (query.trim().length === 0) {
        setPosts([]);
        setUsers([]);
        return;
      }

      setLoading(true);
      try {
        const postPromise = api.get(`/post/allPost?search=${query}`);
        const userPromise = api.get(`/user/all?search=${query}`);

        // allSettled ensures if one API fails, the other still loads data
        const [postRes, userRes] = await Promise.allSettled([
          postPromise,
          userPromise,
        ]);

        if (postRes.status === "fulfilled") {
          setPosts(postRes.value.data.posts || []);
        } else {
          console.error("Post search error:", postRes.reason);
          setPosts([]);
        }

        if (userRes.status === "fulfilled") {
          setUsers(userRes.value.data.users || []);
        } else {
          console.error("User search error:", userRes.reason);
          setUsers([]);
        }
      } catch (error) {
        console.error("Critical error in search:", error);
      } finally {
        setLoading(false);
      }
    };

    const delayDebounce = setTimeout(() => {
      fetchSearchResults();
    }, 500);

    return () => clearTimeout(delayDebounce);
  }, [query]);

  const handleUserPress = (userName) => {
    navigation.navigate("OtherUserProfileScreen", { userName });
  };

  const handlePostPress = (postId) => {
    navigation.navigate("SinglePostScreen", { postId });
  };

  const renderUserItem = ({ item }) => (
    <TouchableOpacity
      style={styles.userCard}
      activeOpacity={0.7}
      onPress={() => handleUserPress(item.userName)}
    >
      <Image
        source={{
          uri:
            item.profileUrl ||
            "https://ui-avatars.com/api/?name=" +
              item.userName +
              "&background=F2F2F7&color=000",
        }}
        style={styles.userAvatar}
      />
      <View style={styles.userInfo}>
        <Text style={styles.userName}>{item.name}</Text>
        <Text style={styles.userHandle}>@{item.userName}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#C7C7CC" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={28} color="#1C1E21" />
        </TouchableOpacity>

        <View style={styles.searchBar}>
          <Ionicons
            name="search"
            size={20}
            color="#8E8E93"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Qurious..."
            placeholderTextColor="#8E8E93"
            value={query}
            onChangeText={setQuery}
            autoFocus={true}
            returnKeyType="search"
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => setQuery("")}
              style={styles.clearBtn}
            >
              <Ionicons name="close-circle" size={18} color="#8E8E93" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "posts" && styles.activeTab]}
          onPress={() => setActiveTab("posts")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "posts" && styles.activeTabText,
            ]}
          >
            Posts ({query ? posts.length : 0})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === "users" && styles.activeTab]}
          onPress={() => setActiveTab("users")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "users" && styles.activeTabText,
            ]}
          >
            Users ({query ? users.length : 0})
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.contentContainer}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#0084FF" />
          </View>
        ) : query.trim().length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="search-outline" size={60} color="#E5E5EA" />
            <Text style={styles.emptyText}>Find posts and users</Text>
          </View>
        ) : activeTab === "posts" ? (
          <FlatList
            data={posts}
            keyExtractor={(item) => item._id}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => handlePostPress(item._id)}
              >
                <PostCard
                  post={item}
                  disableProfileClick={false}
                  onOpenComments={() => handlePostPress(item._id)}
                />
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View style={styles.center}>
                <Text style={styles.emptyText}>
                  No posts found for "{query}"
                </Text>
              </View>
            }
          />
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item._id}
            showsVerticalScrollIndicator={false}
            renderItem={renderUserItem}
            contentContainerStyle={{ paddingTop: 8 }}
            ListEmptyComponent={
              <View style={styles.center}>
                <Text style={styles.emptyText}>
                  No users found for "{query}"
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5EA",
  },
  backBtn: { marginRight: 10 },
  searchBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F2F2F7",
    borderRadius: 10,
    height: 40,
    paddingHorizontal: 10,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 16, color: "#1C1E21", height: "100%" },
  clearBtn: { padding: 4 },
  tabContainer: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5EA",
  },
  tab: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  activeTab: { borderBottomWidth: 2, borderBottomColor: "#0084FF" },
  tabText: { fontSize: 15, color: "#8E8E93", fontWeight: "600" },
  activeTabText: { color: "#0084FF" },
  contentContainer: { flex: 1, backgroundColor: "#F8F9FA" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 60,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    color: "#8E8E93",
    fontWeight: "500",
  },
  userCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5EA",
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#F2F2F7",
    marginRight: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E5E5EA",
  },
  userInfo: { flex: 1, justifyContent: "center" },
  userName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1C1E21",
    marginBottom: 2,
  },
  userHandle: { fontSize: 14, color: "#8E8E93" },
});
