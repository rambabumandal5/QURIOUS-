import React, { useState, useEffect, useContext } from "react";
import {
  View,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
  Text,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomHeader from "../components/CustomHeader";
import CustomDrawer from "../components/CustomDrawer";
import PostCard from "../components/PostCard";
import CommentModal from "../components/CommentModal";
import { AuthContext } from "../context/AuthContext";
import api from "../services/api";

export default function HomeScreen({ navigation }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [isDrawerVisible, setIsDrawerVisible] = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");

  const [activePostId, setActivePostId] = useState(null);
  const [isCommentModalVisible, setCommentModalVisible] = useState(false);

  const { user: currentUser } = useContext(AuthContext);

  const fetchPosts = async () => {
    try {
      const response = await api.get(
        `/post/allPost?category=${activeCategory}`,
      );
      setPosts(response.data.posts || []);
    } catch (error) {
      console.error("Error fetching posts:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetchPosts();
  }, [activeCategory]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPosts();
  };

  const handleVote = async (postId, isLikeRequested) => {
    const currentUserId = currentUser?._id;
    if (!currentUserId) return;

    let previousPosts = [...posts];

    setPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post._id !== postId) return post;

        let likes = Array.isArray(post.likes) ? [...post.likes] : [];
        let dislikes = Array.isArray(post.dislikes) ? [...post.dislikes] : [];

        const hasLiked = likes.includes(currentUserId);
        const hasDisliked = dislikes.includes(currentUserId);

        if (isLikeRequested) {
          if (hasLiked) {
            likes = likes.filter((id) => id !== currentUserId);
          } else {
            likes.push(currentUserId);
            dislikes = dislikes.filter((id) => id !== currentUserId);
          }
        } else {
          if (hasDisliked) {
            dislikes = dislikes.filter((id) => id !== currentUserId);
          } else {
            dislikes.push(currentUserId);
            likes = likes.filter((id) => id !== currentUserId);
          }
        }

        return { ...post, likes, dislikes };
      }),
    );

    try {
      await api.post(`/vote/toggleVote/Post/${postId}`, {
        isLike: isLikeRequested,
      });
    } catch (error) {
      console.error("Voting submission failed:", error);
      setPosts(previousPosts);
    }
  };

  const handleCommentAdded = (postId) => {
    setPosts((currentPosts) =>
      currentPosts.map((post) => {
        if (post._id === postId) {
          const currentComments = post.comments || [];
          return { ...post, comments: [...currentComments, "new_comment"] };
        }
        return post;
      }),
    );
  };

  const handleReport = async (
    postId,
    reason = "Inappropriate content",
    description = "User reported this post from the mobile app.",
  ) => {
    try {
      await api.post(`/report/submit/Post/${postId}`, {
        reason,
        description,
      });
      Alert.alert(
        "Report Submitted",
        "Thank you for reporting. Our team will review this post.",
      );
    } catch (error) {
      Alert.alert(
        "Submission Error",
        error.response?.data?.message || "Failed to submit the report.",
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <CustomHeader
        onMenuPress={() => setIsDrawerVisible(true)}
        onCreatePress={() => navigation.navigate("CreateScreen")}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0088cc" />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item._id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <PostCard
              post={item}
              onOpenComments={() => {
                setActivePostId(item._id);
                setCommentModalVisible(true);
              }}
              onPostDeleted={(deletedId) => {
                setPosts((prev) => prev.filter((p) => p._id !== deletedId));
              }}
              // 🌟 NEW: Captures edited fields and overwrites them instantly in the UI state
              onPostUpdated={(updatedPost) => {
                setPosts((prev) =>
                  prev.map((p) =>
                    p._id === updatedPost._id ? updatedPost : p,
                  ),
                );
              }}
              onVote={(isLike) => handleVote(item._id, isLike)}
              onReport={() => handleReport(item._id)}
            />
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#0088cc"
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>
                No posts yet. Be the first to share!
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listPadding}
        />
      )}

      <CustomDrawer
        visible={isDrawerVisible}
        activeCategory={activeCategory} // Pass down state highlight context
        onClose={() => setIsDrawerVisible(false)}
        onSelectCategory={(category) => {
          setActiveCategory(category);
          setIsDrawerVisible(false);
        }}
      />

      <CommentModal
        visible={isCommentModalVisible}
        onClose={() => setCommentModalVisible(false)}
        postId={activePostId}
        onCommentAdded={() => handleCommentAdded(activePostId)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8f9fa" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 50,
  },
  emptyText: { fontSize: 16, color: "#888", fontWeight: "500" },
  listPadding: { paddingBottom: 95, paddingTop: 15 },
});
