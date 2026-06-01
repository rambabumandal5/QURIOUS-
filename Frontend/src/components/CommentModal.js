import React, { useState, useEffect, useContext, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Image,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";

export default function CommentModal({
  visible,
  onClose,
  postId,
  onCommentAdded,
}) {
  const { user } = useContext(AuthContext);
  const navigation = useNavigation();

  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editingCommentId, setEditingCommentId] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);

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

  useEffect(() => {
    if (visible && postId) {
      fetchComments();
    } else {
      setNewComment("");
      setEditingCommentId(null);
      setReplyingTo(null);
    }
  }, [visible, postId]);

  const fetchComments = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/comment/getAllComment/${postId}`);
      setComments(response.data.comments || []);
    } catch (error) {
      console.log("Fetch Modal Comments Error:", error);
      setComments([]);
    } finally {
      setLoading(false);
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
    } catch (error) {
      Alert.alert("Error", "Vote failed");
      fetchComments();
    }
  };

  const handlePostComment = async () => {
    if (!newComment.trim()) return;
    setIsSubmitting(true);
    try {
      if (editingCommentId) {
        await api.put(`/comment/editComment/${postId}/${editingCommentId}`, {
          content: newComment.trim(),
        });
        setComments(
          comments.map((c) =>
            c._id === editingCommentId
              ? { ...c, content: newComment.trim() }
              : c,
          ),
        );
        setEditingCommentId(null);
      } else {
        const url = replyingTo
          ? `/comment/postComment/${postId}/${replyingTo._id}`
          : `/comment/postComment/${postId}`;

        const payload = { content: newComment.trim() };
        if (replyingTo) {
          const parentIdStr = replyingTo._id.toString();
          payload.parentComment = parentIdStr;
          payload.ParentcommentId = parentIdStr;
          payload.commentId = parentIdStr;
          payload.parentCommentId = parentIdStr;
          payload.ParentCommentId = parentIdStr;
          payload.parentId = parentIdStr;
        }

        await api.post(url, payload);
        if (onCommentAdded) onCommentAdded();
        await fetchComments();
        setReplyingTo(null);
      }
      setNewComment("");
    } catch (error) {
      Alert.alert("Error", "Failed to save comment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    Alert.alert("Delete Comment", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            const response = await api.delete(
              `/comment/deleteComment/${commentId}`,
            );
            const deletedContent =
              response.data?.comment?.content || "[Deleted]";
            setComments(
              comments.map((c) =>
                c._id === commentId ? { ...c, content: deletedContent } : c,
              ),
            );
          } catch (error) {
            Alert.alert("Error", "Failed to delete comment.");
          }
        },
      },
    ]);
  };

  const initiateEdit = (comment) => {
    setEditingCommentId(comment._id);
    setReplyingTo(null);
    setNewComment(comment.content);
  };

  const handleReportComment = async (commentId) => {
    Alert.alert(
      "Report Comment",
      "Are you sure you want to report this comment for inappropriate content?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Report",
          style: "destructive",
          onPress: async () => {
            try {
              await api.post(`/report/submit/Comment/${commentId}`, {
                reason: "Inappropriate content",
                description: "User reported this comment from the mobile app.",
              });
              Alert.alert(
                "Report Submitted",
                "Thank you for reporting. Our team will review this comment.",
              );
            } catch (error) {
              Alert.alert(
                "Submission Error",
                error.response?.data?.message || "Failed to submit the report.",
              );
            }
          },
        },
      ],
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.dimmer}
          onPress={onClose}
          activeOpacity={1}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.sheet}
        >
          <View style={styles.dragIndicator} />

          <View style={styles.header}>
            <Text style={styles.title}>
              {editingCommentId ? "Edit Comment" : "Comments"}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              {editingCommentId && (
                <TouchableOpacity
                  onPress={() => {
                    setEditingCommentId(null);
                    setNewComment("");
                  }}
                  style={styles.cancelEditTouch}
                >
                  <Text style={styles.cancelEdit}>Cancel</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
                <Ionicons name="close" size={24} color="#4B5563" />
              </TouchableOpacity>
            </View>
          </View>

          {loading ? (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator color="#0084FF" size="large" />
            </View>
          ) : (
            <FlatList
              style={{ flex: 1 }}
              data={processedComments}
              keyExtractor={(item) => item._id}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => {
                const isReply = item.depth > 0;
                const isOwner =
                  user?._id === item.user?._id || user?.accountType === "admin";
                const isUserPurged = !item.user;
                const isDeleted =
                  item.content === "Message revoked by admin" ||
                  item.content?.includes("[Deleted]");
                const userVote = isUserInArray(item.likes, user?._id)
                  ? "like"
                  : isUserInArray(item.dislikes, user?._id)
                    ? "dislike"
                    : null;
                const displayDepth = Math.min(item.depth || 0, 4);
                const displayUserName = isUserPurged
                  ? "Deactivated Account"
                  : `@${item.user?.userName || "user"}`;
                const displayAvatar = isUserPurged
                  ? "https://ui-avatars.com/api/?name=Deleted+User&background=E5E7EB&color=9CA3AF"
                  : item.user?.profileUrl || "https://via.placeholder.com/150";

                const isVerified =
                  item.user?.verified === true ||
                  item.user?.verified === "true";

                const handleProfileClick = () => {
                  if (isUserPurged) return;

                  // Close the modal before navigating
                  onClose();

                  setTimeout(() => {
                    if (user?._id === item.user?._id) {
                      navigation.navigate("YouTab");
                    } else {
                      navigation.navigate("OtherUserProfile", {
                        userName: item.user.userName,
                      });
                    }
                  }, 150); // The slight delay ensures the modal closing animation starts smoothly
                };

                return (
                  <View
                    style={[
                      styles.commentRowContainer,
                      { marginLeft: displayDepth * 20 },
                    ]}
                  >
                    {displayDepth > 0 && (
                      <View style={[styles.leftLineIndicator, { left: -12 }]} />
                    )}

                    <View style={styles.commentContentWrapper}>
                      <TouchableOpacity
                        onPress={handleProfileClick}
                        activeOpacity={0.7}
                        disabled={isUserPurged}
                        style={styles.avatarContainer}
                      >
                        <Image
                          source={{ uri: displayAvatar }}
                          style={[
                            styles.avatar,
                            isReply && styles.replyAvatar,
                            isUserPurged && { opacity: 0.5 },
                          ]}
                        />
                      </TouchableOpacity>

                      <View
                        style={[
                          styles.commentBubble,
                          isReply && styles.commentBubbleReply,
                          isDeleted && styles.commentBubbleDeleted,
                        ]}
                      >
                        <View style={styles.commentHeaderRow}>
                          <TouchableOpacity
                            style={styles.userNameRow}
                            onPress={handleProfileClick}
                            activeOpacity={0.7}
                            disabled={isUserPurged}
                          >
                            <Text
                              style={[
                                styles.commentUser,
                                isReply && { fontSize: 13 },
                                isUserPurged
                                  ? { color: "#9CA3AF", fontStyle: "italic" }
                                  : {
                                      color: isVerified ? "#0084FF" : "#1F2937",
                                    },
                              ]}
                              numberOfLines={1}
                            >
                              {displayUserName}
                            </Text>

                            {/* 🔥 Admin Badge */}
                            {!isUserPurged &&
                              item.user?.accountType === "admin" && (
                                <View style={styles.adminBadgeComment}>
                                  <Ionicons
                                    name="hammer"
                                    size={isReply ? 8 : 9}
                                    color="#fff"
                                  />
                                  <Text
                                    style={[
                                      styles.adminTextComment,
                                      isReply && { fontSize: 7 },
                                    ]}
                                  >
                                    Admin
                                  </Text>
                                </View>
                              )}

                            {/* 🔥 Verified Tick (Only shows if verified AND not an admin) */}
                            {isVerified &&
                              !isUserPurged &&
                              item.user?.accountType !== "admin" && (
                                <Ionicons
                                  name="checkmark-circle"
                                  size={isReply ? 12 : 14}
                                  color="#0084FF"
                                  style={{ marginLeft: 3 }}
                                />
                              )}
                          </TouchableOpacity>

                          {/* Top Right Header Action Row */}
                          <View style={styles.commentActions}>
                            {isOwner && !isDeleted && (
                              <>
                                <TouchableOpacity
                                  onPress={() => initiateEdit(item)}
                                  style={{ marginRight: 12 }}
                                >
                                  <Ionicons
                                    name="pencil-outline"
                                    size={15}
                                    color="#6B7280"
                                  />
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() => handleDeleteComment(item._id)}
                                >
                                  <Ionicons
                                    name="trash-outline"
                                    size={15}
                                    color="#EF4444"
                                  />
                                </TouchableOpacity>
                              </>
                            )}

                            {!isOwner && !isDeleted && !isUserPurged && (
                              <TouchableOpacity
                                onPress={() => handleReportComment(item._id)}
                              >
                                <Ionicons
                                  name="flag-outline"
                                  size={15}
                                  color="#EF4444"
                                />
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>

                        <Text
                          style={[
                            styles.commentText,
                            isReply && { fontSize: 14, lineHeight: 19 },
                            isDeleted && styles.commentTextDeleted,
                          ]}
                        >
                          {item.content}
                        </Text>

                        {!isDeleted && (
                          <View style={styles.commentActionsFooter}>
                            <TouchableOpacity
                              style={styles.actionButton}
                              onPress={() => handleVoteComment(item._id, true)}
                            >
                              <Ionicons
                                name={
                                  userVote === "like"
                                    ? "chevron-up"
                                    : "chevron-up-outline"
                                }
                                size={17}
                                color={
                                  userVote === "like" ? "#0084FF" : "#6B7280"
                                }
                              />
                              <Text
                                style={[
                                  styles.actionText,
                                  userVote === "like" && styles.activeLikeText,
                                ]}
                              >
                                {item.likes?.length || 0}
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.actionButton}
                              onPress={() => handleVoteComment(item._id, false)}
                            >
                              <Ionicons
                                name={
                                  userVote === "dislike"
                                    ? "chevron-down"
                                    : "chevron-down-outline"
                                }
                                size={17}
                                color={
                                  userVote === "dislike" ? "#EF4444" : "#6B7280"
                                }
                              />
                              <Text
                                style={[
                                  styles.actionText,
                                  userVote === "dislike" &&
                                    styles.activeDislikeText,
                                ]}
                              >
                                {item.dislikes?.length || 0}
                              </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.actionButton}
                              onPress={() => {
                                setReplyingTo(item);
                                setEditingCommentId(null);
                                setNewComment("");
                              }}
                            >
                              <Ionicons
                                name="chatbubble-outline"
                                size={14}
                                color="#6B7280"
                              />
                              <Text style={styles.actionText}>Reply</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="chatbubbles-outline"
                    size={48}
                    color="#D1D5DB"
                  />
                  <Text style={styles.emptyText}>
                    No comments yet. Be the first to share your thoughts!
                  </Text>
                </View>
              }
            />
          )}

          {replyingTo && (
            <View style={styles.replyingBanner}>
              <Text style={styles.replyingBannerText}>
                Replying to{" "}
                <Text style={{ fontWeight: "700" }}>
                  @{replyingTo.user?.userName || "user"}
                </Text>
              </Text>
              <TouchableOpacity onPress={() => setReplyingTo(null)}>
                <Ionicons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.inputContainer}>
            <Image
              source={{
                uri: user?.profileUrl || "https://via.placeholder.com/150",
              }}
              style={styles.inputAvatar}
            />
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.input}
                placeholder={
                  editingCommentId
                    ? "Update your comment..."
                    : "Add a comment..."
                }
                placeholderTextColor="#9CA3AF"
                value={newComment}
                onChangeText={setNewComment}
                multiline
              />
              <TouchableOpacity
                style={[
                  styles.postBtn,
                  !newComment.trim() && styles.postBtnDisabled,
                ]}
                onPress={handlePostComment}
                disabled={!newComment.trim() || isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Ionicons
                    name={editingCommentId ? "checkmark" : "send"}
                    size={18}
                    color="#fff"
                  />
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  dimmer: { flex: 1, backgroundColor: "rgba(15, 23, 42, 0.4)" },
  sheet: {
    backgroundColor: "#fff",
    height: "85%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#0f172a",
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 24,
  },
  dragIndicator: {
    width: 38,
    height: 4,
    backgroundColor: "#E5E7EB",
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 10,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  title: { fontSize: 17, fontWeight: "700", color: "#111827" },
  cancelEditTouch: { paddingVertical: 4, paddingHorizontal: 8, marginRight: 8 },
  cancelEdit: { color: "#EF4444", fontWeight: "600", fontSize: 14 },
  loadingWrapper: { flex: 1, justifyContent: "center", alignItems: "center" },
  listContent: { paddingVertical: 16 },
  commentRowContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 12,
    position: "relative",
  },
  leftLineIndicator: {
    position: "absolute",
    top: 34,
    bottom: -16,
    width: 1.5,
    backgroundColor: "#E2E8F0",
  },
  commentContentWrapper: { flex: 1, flexDirection: "row" },
  avatarContainer: { marginRight: 10 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F3F4F6",
  },
  replyAvatar: { width: 26, height: 26, borderRadius: 13 },
  commentBubble: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderTopLeftRadius: 2,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  commentBubbleReply: {
    backgroundColor: "#F1F5F9",
    borderColor: "#E2E8F0",
  },
  commentBubbleDeleted: {
    backgroundColor: "#F9FAFB",
    borderStyle: "dashed",
    borderColor: "#D1D5DB",
  },
  commentHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 3,
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
  },
  commentUser: { fontSize: 14, fontWeight: "600" },

  adminBadgeComment: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#7C3AED", // Distinct deep purple
    paddingHorizontal: 4,
    paddingVertical: 1.5,
    borderRadius: 4,
    marginLeft: 5,
  },
  adminTextComment: {
    color: "#fff",
    fontSize: 8,
    fontWeight: "700",
    marginLeft: 2,
  },

  commentActions: { flexDirection: "row", alignItems: "center" },
  commentText: { fontSize: 15, color: "#374151", lineHeight: 21 },
  commentTextDeleted: { color: "#9CA3AF", fontStyle: "italic" },
  commentActionsFooter: {
    flexDirection: "row",
    marginTop: 8,
    alignItems: "center",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 18,
    paddingVertical: 2,
  },
  actionText: {
    fontSize: 12,
    color: "#6B7280",
    marginLeft: 4,
    fontWeight: "500",
  },
  activeLikeText: { color: "#0084FF", fontWeight: "600" },
  activeDislikeText: { color: "#EF4444", fontWeight: "600" },
  replyingBanner: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },
  replyingBannerText: { fontSize: 13, color: "#4B5563" },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 60,
    paddingHorizontal: 40,
  },
  emptyText: {
    textAlign: "center",
    color: "#6B7280",
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 24 : 12,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
  },
  inputAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 10,
    marginBottom: 4,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: "#F3F4F6",
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#111827",
    maxHeight: 90,
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: 6,
  },
  postBtn: {
    backgroundColor: "#0084FF",
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 8,
    marginBottom: 2,
  },
  postBtnDisabled: {
    backgroundColor: "#E5E7EB",
  },
});
