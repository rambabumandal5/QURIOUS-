import React, { useState, useEffect, useContext, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Image,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRoute, useNavigation } from "@react-navigation/native";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";

const formatSocialDate = (dateInput) => {
  if (!dateInput) return "";
  const now = new Date();
  const posted = new Date(dateInput);
  const diffInSeconds = Math.floor((now - posted) / 1000);

  if (diffInSeconds < 60) return "Just now";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d`;

  return posted.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
};

export default function SinglePostScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { user } = useContext(AuthContext);
  const { postId, highlightCommentId } = route.params || {};

  // Create a ref for the FlatList to enable programmatic scrolling
  const flatListRef = useRef(null);

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);

  const isAdmin = user?.accountType === "admin";

  const isUserInArray = (arr, userId) => {
    if (!arr || !userId) return false;
    return arr.some((item) => (item?._id || item) === userId);
  };

  const buildHierarchicalComments = (flatComments) => {
    if (!flatComments || !Array.isArray(flatComments)) return [];

    const sorted = [...flatComments].sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
    );
    const commentMap = {};
    const roots = [];

    sorted.forEach((c) => {
      if (c && c._id) {
        commentMap[c._id.toString()] = { ...c, replies: [] };
      }
    });

    sorted.forEach((c) => {
      if (!c || !c._id) return;
      const parentObj = c.parentComment || c.parentCommentId || c.parentId;
      const pId = (
        parentObj && typeof parentObj === "object" ? parentObj._id : parentObj
      )?.toString();

      if (pId && commentMap[pId]) {
        commentMap[pId].replies.push(commentMap[c._id.toString()]);
      } else {
        roots.push(commentMap[c._id.toString()]);
      }
    });

    const flatten = (nodes, depth = 0) => {
      let result = [];
      nodes.forEach((node) => {
        if (!node) return;
        result.push({ ...node, depth });
        if (node.replies?.length > 0)
          result.push(...flatten(node.replies, depth + 1));
      });
      return result;
    };

    return flatten(roots.reverse());
  };

  const processedComments = useMemo(
    () => buildHierarchicalComments(comments),
    [comments],
  );

  const fetchCommentsData = async () => {
    if (!postId) return;
    try {
      const res = await api.get(`/comment/getAllComment/${postId}`);
      setComments(res.data.comments || []);
    } catch (e) {
      console.error("Fetch error:", e);
    }
  };

  useEffect(() => {
    if (!postId) return;
    const init = async () => {
      try {
        const pRes = await api.get(`/post/singlePost/${postId}`);
        setPost(pRes.data.singlePost || pRes.data);
        await fetchCommentsData();
      } catch (err) {
        console.error("Initialization error:", err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [postId]);

  // Handle auto-scrolling to the targeted comment for Admins
  useEffect(() => {
    if (isAdmin && highlightCommentId && processedComments.length > 0) {
      const targetIndex = processedComments.findIndex(
        (c) => String(c._id) === String(highlightCommentId),
      );

      if (targetIndex !== -1) {
        // Short timeout allows the thread to finish rendering layout before scrolling
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({
            index: targetIndex,
            animated: true,
            viewPosition: 0.3, // Positions targeted comment comfortably near view-center
          });
        }, 500);
      }
    }
  }, [processedComments, highlightCommentId, isAdmin]);

  const handleProfileNavigation = (targetUser) => {
    if (!targetUser) return;

    if (user?._id === targetUser._id) {
      navigation.navigate("ProfileScreen");
    } else {
      // Correctly route to OtherUserProfileScreen
      navigation.navigate("OtherUserProfileScreen", {
        userName: targetUser.userName,
      });
    }
  };

  const handleVotePost = async (isUpvote) => {
    if (!user)
      return Alert.alert("Hold on", "You need to be logged in to vote.");

    const userId = user._id;
    let newLikes = [...(post.likes || [])];
    let newDislikes = [...(post.dislikes || [])];
    const postVoteState = isUserInArray(newLikes, userId)
      ? "like"
      : isUserInArray(newDislikes, userId)
        ? "dislike"
        : null;

    if (isUpvote) {
      if (postVoteState === "like") {
        newLikes = newLikes.filter((id) => (id?._id || id) !== userId);
      } else {
        newLikes.push(userId);
        newDislikes = newDislikes.filter((id) => (id?._id || id) !== userId);
      }
    } else {
      if (postVoteState === "dislike") {
        newDislikes = newDislikes.filter((id) => (id?._id || id) !== userId);
      } else {
        newDislikes.push(userId);
        newLikes = newLikes.filter((id) => (id?._id || id) !== userId);
      }
    }

    setPost({ ...post, likes: newLikes, dislikes: newDislikes });

    try {
      await api.post(`/vote/toggleVote/Post/${post._id}`, { isLike: isUpvote });
    } catch (e) {
      console.error("Post vote failed:", e);
    }
  };

  const handleVoteComment = async (commentId, isLikeRequested) => {
    if (!user)
      return Alert.alert("Hold on", "You need to be logged in to vote.");

    setComments((prevComments) =>
      prevComments.map((c) => {
        if (c._id !== commentId) return c;

        let newLikes = [...(c.likes || [])];
        let newDislikes = [...(c.dislikes || [])];
        const userId = user._id;

        if (isLikeRequested) {
          if (isUserInArray(newLikes, userId)) {
            newLikes = newLikes.filter((id) => (id?._id || id) !== userId);
          } else {
            newLikes.push(userId);
            newDislikes = newDislikes.filter(
              (id) => (id?._id || id) !== userId,
            );
          }
        } else {
          if (isUserInArray(newDislikes, userId)) {
            newDislikes = newDislikes.filter(
              (id) => (id?._id || id) !== userId,
            );
          } else {
            newDislikes.push(userId);
            newLikes = newLikes.filter((id) => (id?._id || id) !== userId);
          }
        }
        return { ...c, likes: newLikes, dislikes: newDislikes };
      }),
    );

    try {
      await api.post(`/vote/toggleVote/Comment/${commentId}`, {
        isLike: isLikeRequested,
      });
    } catch (e) {
      Alert.alert("Error", "Vote failed");
      await fetchCommentsData();
    }
  };

  const handleDeleteComment = async (commentId) => {
    Alert.alert(
      isAdmin ? "Admin Moderation" : "Delete Comment",
      isAdmin
        ? "Are you sure you want to moderate and delete this comment as an admin?"
        : "Are you sure you want to permanently delete this comment?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const endpoint = isAdmin
                ? `/admin/deleteComment/${commentId}`
                : `/comment/deleteComment/${commentId}`;

              await api.delete(endpoint);
              await fetchCommentsData();
            } catch (e) {
              console.error("Comment delete failure:", e);
              Alert.alert("Error", "Could not delete comment.");
            }
          },
        },
      ],
    );
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim()) return;
    setIsSubmitting(true);
    try {
      if (editingCommentId) {
        await api.put(`/comment/editComment/${postId}/${editingCommentId}`, {
          content: newComment.trim(),
        });
        setEditingCommentId(null);
      } else {
        const url = replyingTo
          ? `/comment/postComment/${postId}/${replyingTo._id}`
          : `/comment/postComment/${postId}`;

        const payload = { content: newComment.trim() };
        if (replyingTo) {
          const parentIdStr = replyingTo._id.toString();
          payload.parentComment = parentIdStr;
          payload.parentCommentId = parentIdStr;
          payload.parentId = parentIdStr;
        }

        await api.post(url, payload);
      }
      await fetchCommentsData();
      setReplyingTo(null);
      setNewComment("");
      Keyboard.dismiss();
    } catch (e) {
      console.error("Comment submission failure:", e);
      Alert.alert("Error", "Could not save comment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderPostHeaderDetail = () => {
    if (!post) return null;

    const authorName = post.anonymous
      ? "Anonymous"
      : post.user?.name || "Unknown User";
    const authorHandle = post.anonymous
      ? "hidden"
      : post.user?.userName || "unknown";
    const anonymousAvatar =
      "https://ui-avatars.com/api/?name=Anonymous&background=9CA3AF&color=fff&size=150";
    const defaultInitialAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.user?.name || "User")}&background=0088cc&color=fff&size=150`;

    let profileImage;
    if (post.anonymous) {
      profileImage = anonymousAvatar;
    } else if (post.user?.profileUrl && post.user.profileUrl.trim() !== "") {
      profileImage = post.user.profileUrl;
    } else {
      profileImage = defaultInitialAvatar;
    }

    const postVoteState = isUserInArray(post.likes, user?._id)
      ? "like"
      : isUserInArray(post.dislikes, user?._id)
        ? "dislike"
        : null;

    const getCategoryStyle = (cat) => {
      switch (cat) {
        case "Health":
          return { bg: "#FEE2E2", text: "#EF4444" };
        case "Education":
          return { bg: "#E0F2FE", text: "#0088cc" };
        case "Social":
          return { bg: "#D1FAE5", text: "#10B981" };
        default:
          return { bg: "#E0F2FE", text: "#0088cc" };
      }
    };
    const badgeColors = getCategoryStyle(post.category);

    return (
      <View style={styles.postDetailContainer}>
        <View style={styles.postHeaderRow}>
          <View style={styles.authorSection}>
            <TouchableOpacity
              onPress={() =>
                !post.anonymous && handleProfileNavigation(post.user)
              }
              activeOpacity={0.7}
              disabled={!!post.anonymous}
            >
              <Image source={{ uri: profileImage }} style={styles.postAvatar} />
            </TouchableOpacity>

            <View>
              <View style={styles.authorMetadataLine}>
                <TouchableOpacity
                  onPress={() =>
                    !post.anonymous && handleProfileNavigation(post.user)
                  }
                  activeOpacity={0.7}
                  disabled={!!post.anonymous}
                >
                  <Text style={styles.postAuthorName}>{authorName}</Text>
                </TouchableOpacity>
                <Text style={styles.dotDivider}>•</Text>
                <Text style={styles.postTimestamp}>
                  {formatSocialDate(post.createdAt)}
                </Text>
              </View>
              <Text style={styles.postAuthorHandle}>@{authorHandle}</Text>
            </View>
          </View>
          <View
            style={[styles.categoryBadge, { backgroundColor: badgeColors.bg }]}
          >
            <Text style={[styles.categoryText, { color: badgeColors.text }]}>
              {post.category || "Social"}
            </Text>
          </View>
        </View>

        <Text style={styles.postDetailTitle}>{post.title}</Text>
        <Text style={styles.postDetailContent}>{post.content}</Text>

        {post.imageUrl ? (
          <Image
            source={{ uri: post.imageUrl }}
            style={styles.postDetailImage}
            resizeMode="cover"
          />
        ) : null}

        <View style={styles.postStatsRow}>
          <TouchableOpacity
            style={[
              styles.statPill,
              postVoteState === "like" && styles.activeLikePill,
            ]}
            onPress={() => handleVotePost(true)}
            activeOpacity={0.4}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={
                postVoteState === "like"
                  ? "arrow-up-circle"
                  : "arrow-up-circle-outline"
              }
              size={20}
              color={postVoteState === "like" ? "#0088cc" : "#4B5563"}
            />
            <Text
              style={[
                styles.statPillText,
                postVoteState === "like" && styles.activeLikeText,
              ]}
            >
              {post.likes?.length || 0}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.statPill,
              postVoteState === "dislike" && styles.activeDislikePill,
            ]}
            onPress={() => handleVotePost(false)}
            activeOpacity={0.4}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={
                postVoteState === "dislike"
                  ? "arrow-down-circle"
                  : "arrow-down-circle-outline"
              }
              size={20}
              color={postVoteState === "dislike" ? "#EF4444" : "#4B5563"}
            />
            <Text
              style={[
                styles.statPillText,
                postVoteState === "dislike" && styles.activeDislikeText,
              ]}
            >
              {post.dislikes?.length || 0}
            </Text>
          </TouchableOpacity>

          <View style={styles.statPill}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={18}
              color="#4B5563"
            />
            <Text style={styles.statPillText}>{comments.length}</Text>
          </View>
        </View>

        <Text style={styles.commentsSeparatorTitle}>
          Comments ({comments.length})
        </Text>
      </View>
    );
  };

  const renderComment = ({ item }) => {
    if (!item) return null;
    const isDeleted = item.content?.includes("[Deleted]");
    const userVote = isUserInArray(item.likes, user?._id)
      ? "like"
      : isUserInArray(item.dislikes, user?._id)
        ? "dislike"
        : null;

    const displayDepth = Math.min(item.depth || 0, 4);
    const isCommentOwner =
      user?._id && item.user?._id && user._id === item.user._id;

    // Strict validation to verify if this specific card should render with admin highlight
    const shouldHighlight =
      isAdmin &&
      highlightCommentId &&
      String(item._id) === String(highlightCommentId);

    const commentAuthorName = item.user?.name || "User";
    const commentDefaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(commentAuthorName)}&background=0088cc&color=fff&size=150`;

    const isUserPurged = !item.user;

    const commentAvatarUri = isUserPurged
      ? "https://ui-avatars.com/api/?name=Deleted+User&background=E5E7EB&color=9CA3AF"
      : item.user?.profileUrl && item.user.profileUrl.trim() !== ""
        ? item.user.profileUrl
        : commentDefaultAvatar;

    const fastButtonProps = {
      activeOpacity: 0.2,
      hitSlop: { top: 12, bottom: 12, left: 12, right: 12 },
    };

    return (
      <View
        style={[
          styles.commentRowContainer,
          { paddingLeft: 16 + displayDepth * 16 },
          shouldHighlight && styles.adminHighlightedComment,
        ]}
      >
        {displayDepth > 0 && !shouldHighlight && (
          <View
            style={[styles.leftLineIndicator, { left: 8 + displayDepth * 16 }]}
          />
        )}

        <View style={styles.commentContentWrapper}>
          <View style={{ flex: 1 }}>
            {/* Professional Grade Admin System Badge */}
            {shouldHighlight && (
              <View style={styles.reportBadge}>
                <Ionicons name="shield-half" size={12} color="#DC2626" />
                <Text style={styles.reportBadgeText}>
                  REPORTED COMMENT TARGET
                </Text>
              </View>
            )}

            <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
              {displayDepth > 0 && <Text style={styles.nestingArrow}>↳ </Text>}

              <TouchableOpacity
                onPress={() => handleProfileNavigation(item.user)}
                activeOpacity={0.7}
                disabled={isUserPurged}
              >
                <Image
                  source={{ uri: commentAvatarUri }}
                  style={[
                    styles.commentAvatar,
                    isUserPurged && { opacity: 0.5 },
                  ]}
                />
              </TouchableOpacity>

              <View style={styles.commentBody}>
                <TouchableOpacity
                  onPress={() => handleProfileNavigation(item.user)}
                  activeOpacity={0.7}
                  disabled={isUserPurged}
                >
                  <Text
                    style={[
                      styles.commentName,
                      isUserPurged
                        ? { color: "#9CA3AF", fontStyle: "italic" }
                        : item.user?.verified
                          ? { color: "#0088cc" }
                          : { color: "#111827" },
                    ]}
                  >
                    {isUserPurged
                      ? "Deactivated Account"
                      : item.user?.userName || "User"}
                  </Text>
                </TouchableOpacity>

                <Text
                  style={[styles.commentText, isDeleted && styles.deletedText]}
                >
                  {isDeleted ? "This comment was deleted." : item.content}
                </Text>

                {!isDeleted && (
                  <View style={styles.commentActionsFooter}>
                    <TouchableOpacity
                      {...fastButtonProps}
                      style={styles.actionGroup}
                      onPress={() => handleVoteComment(item._id, true)}
                    >
                      <Ionicons
                        name={
                          userVote === "like" ? "arrow-up" : "arrow-up-outline"
                        }
                        size={16}
                        color={userVote === "like" ? "#10B981" : "#6B7280"}
                      />
                      <Text style={styles.actionText}>
                        {item.likes?.length || 0}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      {...fastButtonProps}
                      style={styles.actionGroup}
                      onPress={() => handleVoteComment(item._id, false)}
                    >
                      <Ionicons
                        name={
                          userVote === "dislike"
                            ? "arrow-down"
                            : "arrow-down-outline"
                        }
                        size={16}
                        color={userVote === "dislike" ? "#EF4444" : "#6B7280"}
                      />
                      <Text style={styles.actionText}>
                        {item.dislikes?.length || 0}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      {...fastButtonProps}
                      style={styles.actionGroup}
                      onPress={() => {
                        setReplyingTo(item);
                        setNewComment("");
                        setEditingCommentId(null);
                      }}
                    >
                      <Ionicons
                        name="chatbubble-outline"
                        size={14}
                        color="#6B7280"
                      />
                      <Text style={styles.actionText}>Reply</Text>
                    </TouchableOpacity>

                    {isCommentOwner && (
                      <>
                        <TouchableOpacity
                          {...fastButtonProps}
                          style={styles.actionGroup}
                          onPress={() => {
                            setEditingCommentId(item._id);
                            setNewComment(item.content);
                            setReplyingTo(null);
                          }}
                        >
                          <Ionicons
                            name="pencil-outline"
                            size={14}
                            color="#0088cc"
                          />
                          <Text
                            style={[styles.actionText, { color: "#0088cc" }]}
                          >
                            Edit
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          {...fastButtonProps}
                          style={styles.actionGroup}
                          onPress={() => handleDeleteComment(item._id)}
                        >
                          <Ionicons
                            name="trash-outline"
                            size={14}
                            color="#EF4444"
                          />
                          <Text
                            style={[styles.actionText, { color: "#EF4444" }]}
                          >
                            Delete
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  if (loading)
    return <ActivityIndicator style={{ flex: 1 }} size="large" color="#000" />;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <FlatList
          ref={flatListRef}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 20 }}
          data={processedComments}
          keyExtractor={(item) => item._id.toString()}
          renderItem={renderComment}
          ListHeaderComponent={renderPostHeaderDetail}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No comments yet. Start the conversation!
            </Text>
          }
          keyboardShouldPersistTaps="handled"
          // Failsafe layout index handler (prevents crashes if FlatList hasn't fully drawn layouts)
          onScrollToIndexFailed={(info) => {
            const wait = new Promise((resolve) => setTimeout(resolve, 200));
            wait.then(() => {
              flatListRef.current?.scrollToIndex({
                index: info.index,
                animated: true,
                viewPosition: 0.3,
              });
            });
          }}
        />

        {replyingTo && (
          <View style={styles.replyingBanner}>
            <Text style={styles.bannerText}>
              Replying to @{replyingTo.user?.userName}
            </Text>
            <TouchableOpacity
              onPress={() => setReplyingTo(null)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} />
            </TouchableOpacity>
          </View>
        )}

        {editingCommentId && (
          <View style={[styles.replyingBanner, { backgroundColor: "#E0F2FE" }]}>
            <Text
              style={[
                styles.bannerText,
                { color: "#0369A1", fontWeight: "600" },
              ]}
            >
              Editing your comment...
            </Text>
            <TouchableOpacity
              onPress={() => {
                setEditingCommentId(null);
                setNewComment("");
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color="#0369A1" />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.inputWrapper}>
          <TextInput
            style={styles.input}
            placeholder={
              editingCommentId ? "Edit your comment..." : "Add a comment..."
            }
            value={newComment}
            onChangeText={setNewComment}
            multiline
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              (!newComment.trim() || isSubmitting) && { opacity: 0.4 },
            ]}
            onPress={handleSubmitComment}
            disabled={!newComment.trim() || isSubmitting}
            activeOpacity={0.7}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="send" size={16} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  postDetailContainer: {
    backgroundColor: "#fff",
    paddingBottom: 8,
    borderBottomWidth: 6,
    borderColor: "#f3f4f6",
  },
  postHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
  },
  authorSection: { flexDirection: "row", alignItems: "center" },
  postAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: "#f3f4f6",
  },
  authorMetadataLine: { flexDirection: "row", alignItems: "center" },
  postAuthorName: { fontSize: 15, fontWeight: "700", color: "#111827" },
  postAuthorHandle: { fontSize: 13, color: "#6B7280", marginTop: 1 },
  dotDivider: { fontSize: 14, color: "#6B7280", marginHorizontal: 6 },
  postTimestamp: { fontSize: 13, color: "#6B7280" },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoryText: { fontSize: 12, fontWeight: "700" },
  postDetailTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#111827",
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  postDetailContent: {
    fontSize: 15.5,
    color: "#374151",
    paddingHorizontal: 16,
    lineHeight: 23,
    marginBottom: 12,
  },
  postDetailImage: { width: "100%", height: 280, marginBottom: 14 },
  postStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  statPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 10,
  },
  statPillText: {
    marginLeft: 6,
    fontSize: 13,
    color: "#374151",
    fontWeight: "600",
  },
  activeLikePill: { backgroundColor: "#e0f2fe" },
  activeLikeText: { color: "#0088cc" },
  activeDislikePill: { backgroundColor: "#fee2e2" },
  activeDislikeText: { color: "#ef4444" },
  commentsSeparatorTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    paddingHorizontal: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: "#f3f4f6",
  },
  commentRowContainer: {
    flexDirection: "row",
    paddingRight: 16,
    paddingLeft: 16,
    position: "relative",
    paddingVertical: 8,
  },
  leftLineIndicator: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: "#E2E8F0",
  },
  nestingArrow: {
    fontSize: 16,
    color: "#94A3B8",
    fontWeight: "bold",
    marginRight: 4,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  commentContentWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  commentAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 10 },
  commentBody: { flex: 1, justifyContent: "center" },
  commentName: { fontWeight: "700", marginBottom: 2, fontSize: 14 },
  commentText: { fontSize: 15, color: "#333" },
  deletedText: { fontStyle: "italic", color: "#999" },
  commentActionsFooter: {
    flexDirection: "row",
    marginTop: 12,
    alignItems: "center",
    flexWrap: "wrap",
  },
  actionGroup: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 20,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  actionText: { fontSize: 12, color: "#666", marginLeft: 4 },
  emptyText: {
    textAlign: "center",
    marginTop: 30,
    color: "#6B7280",
    fontSize: 14,
    paddingHorizontal: 32,
  },
  replyingBanner: {
    flexDirection: "row",
    padding: 10,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "space-between",
  },
  bannerText: { fontSize: 12 },
  inputWrapper: {
    flexDirection: "row",
    padding: 10,
    borderTopWidth: 1,
    borderColor: "#eee",
    backgroundColor: "#fff",
    alignItems: "center",
  },
  input: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    maxHeight: 100,
    color: "#1a1a1a",
  },
  sendBtn: {
    backgroundColor: "#000",
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  // Professional Graded Administration System Design Styles
  adminHighlightedComment: {
    backgroundColor: "#FFF5F5", // Light premium micro-crimson canvas fill
    borderColor: "#FCA5A5", // Refined light red borders
    borderWidth: 1,
    borderLeftWidth: 5, // Bold asymmetrical left accent indicator line
    borderLeftColor: "#EF4444", // Vivid system alert warning color
    borderRadius: 8,
    marginHorizontal: 12, // Clear spatial insulation from rest of feed
    marginVertical: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    shadowColor: "#EF4444",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  reportBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FEE2E2",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 8,
  },
  reportBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#991B1B",
    letterSpacing: 0.4,
  },
});
