import React, { useContext, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { AuthContext } from "../context/AuthContext";
import api from "../services/api";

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

export default function PostCard({
  post,
  disableProfileClick = false,
  onOpenComments,
  onPostDeleted,
  onPostUpdated,
  onVote,
}) {
  const navigation = useNavigation();
  const { user: currentUser } = useContext(AuthContext);

  const [likes, setLikes] = useState(post.likes || []);
  const [dislikes, setDislikes] = useState(post.dislikes || []);

  const [isReportModalVisible, setIsReportModalVisible] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);

  const [typedReason, setTypedReason] = useState("");
  const [typedDescription, setTypedDescription] = useState("");

  const [editTitle, setEditTitle] = useState(post.title || "");
  const [editContent, setEditContent] = useState(post.content || "");
  const [editCategory, setEditCategory] = useState(post.category || "Social");
  const [editAnonymous, setEditAnonymous] = useState(post.anonymous || false);
  const [isUpdatingPost, setIsUpdatingPost] = useState(false);

  useEffect(() => {
    setLikes(post.likes || []);
    setDislikes(post.dislikes || []);
    setEditTitle(post.title || "");
    setEditContent(post.content || "");
    setEditCategory(post.category || "Social");
    setEditAnonymous(post.anonymous || false);
  }, [post]);

  const isUserInArray = (arr, userId) => {
    return arr.some((item) => item === userId || item?._id === userId);
  };

  const voteState = isUserInArray(likes, currentUser?._id)
    ? "like"
    : isUserInArray(dislikes, currentUser?._id)
      ? "dislike"
      : null;

  const likesCount = likes.length;
  const dislikesCount = dislikes.length;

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

  const isOwner = currentUser?._id === post.user?._id;
  const isAdmin = currentUser?.accountType === "admin";
  const totalComments = post.comments ? post.comments.length : 0;

  const getCategoryBadgeStyle = (cat) => {
    switch (cat) {
      case "Health":
        return { bg: "#FEF2F2", text: "#EF4444", border: "#FEE2E2" };
      case "Education":
        return { bg: "#F0F9FF", text: "#0088cc", border: "#E0F2FE" };
      case "Social":
        return { bg: "#ECFDF5", text: "#10B981", border: "#D1FAE5" };
      default:
        return { bg: "#F0F9FF", text: "#0088cc", border: "#E0F2FE" };
    }
  };

  const badgeColors = getCategoryBadgeStyle(post.category);

  const handleProfileClick = () => {
    if (disableProfileClick || post.anonymous || !post.user) return;
    if (isOwner) {
      navigation.navigate("YouTab");
    } else {
      navigation.navigate("OtherUserProfile", {
        userName: post.user?.userName,
      });
    }
  };

  const handleBodyClick = () => {
    navigation.navigate("SinglePostScreen", { postId: post._id });
  };

  const handleOptions = () => {
    if (isOwner || isAdmin) {
      Alert.alert("Post Options", "What would you like to do?", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Edit Post",
          onPress: () => setIsEditModalVisible(true),
        },
        {
          text: "Delete Post",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/post/deletePost/${post._id}`);
              if (onPostDeleted) onPostDeleted(post._id);
              Alert.alert("Deleted", "Your post has been removed.");
            } catch (error) {
              Alert.alert("Error", "Could not delete post.");
            }
          },
        },
      ]);
    } else {
      setIsReportModalVisible(true);
    }
  };

  const sendReport = async () => {
    if (!typedReason.trim() || !typedDescription.trim()) {
      Alert.alert(
        "Required Fields",
        "Please enter both a reason and a description.",
      );
      return;
    }

    try {
      await api.post(`/report/submit/Post/${post._id}`, {
        reason: typedReason,
        description: typedDescription,
      });

      Alert.alert("Reported", "Thank you. Our admins will review this post.");
      setIsReportModalVisible(false);
      setTypedReason("");
      setTypedDescription("");
    } catch (error) {
      console.error(
        "Report System Error:",
        error.response?.data || error.message,
      );
      Alert.alert(
        "Error",
        error.response?.data?.message || "Could not submit report.",
      );
    }
  };

  const handleSaveChanges = async () => {
    if (!editTitle.trim() || !editContent.trim()) {
      Alert.alert("Required Fields", "Title and content cannot be blank.");
      return;
    }

    setIsUpdatingPost(true);
    try {
      const response = await api.put(`/post/editPost/${post._id}`, {
        title: editTitle.trim(),
        content: editContent.trim(),
        category: editCategory,
        anonymous: editAnonymous,
      });

      Alert.alert("Success", "Post updated successfully!");
      setIsEditModalVisible(false);

      if (onPostUpdated) {
        onPostUpdated(
          response.data.updatedPost || {
            ...post,
            title: editTitle.trim(),
            content: editContent.trim(),
            category: editCategory,
            anonymous: editAnonymous,
          },
        );
      }
    } catch (error) {
      console.error("Post Edit Error:", error.response?.data || error.message);
      Alert.alert("Error", "Could not save updates to the post.");
    } finally {
      setIsUpdatingPost(false);
    }
  };

  const handleVote = async (isUpvote) => {
    if (!currentUser) return;
    if (onVote) {
      onVote(isUpvote);
      return;
    }

    const userId = currentUser._id;
    let newLikes = [...likes];
    let newDislikes = [...dislikes];

    if (isUpvote) {
      if (voteState === "like") {
        newLikes = newLikes.filter((item) => (item?._id || item) !== userId);
      } else {
        newLikes.push(userId);
        newDislikes = newDislikes.filter(
          (item) => (item?._id || item) !== userId,
        );
      }
    } else {
      if (voteState === "dislike") {
        newDislikes = newDislikes.filter(
          (item) => (item?._id || item) !== userId,
        );
      } else {
        newDislikes.push(userId);
        newLikes = newLikes.filter((item) => (item?._id || item) !== userId);
      }
    }

    setLikes(newLikes);
    setDislikes(newDislikes);

    try {
      await api.post(`/vote/toggleVote/Post/${post._id}`, {
        isLike: isUpvote,
      });
    } catch (error) {
      console.error("Vote failed:", error);
      setLikes(post.likes || []);
      setDislikes(post.dislikes || []);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.authorInfo}
          onPress={handleProfileClick}
          activeOpacity={disableProfileClick ? 1 : 0.7}
        >
          <Image source={{ uri: profileImage }} style={styles.avatar} />
          <View style={styles.metaColumn}>
            <View style={styles.titleInfoRow}>
              <Text style={styles.name} numberOfLines={1}>
                {authorName}
              </Text>

              {/* 🔥 NEW: Admin Badge Logic */}
              {!post.anonymous && post.user?.accountType === "admin" && (
                <View style={styles.adminBadgeFeed}>
                  <Ionicons name="hammer" size={10} color="#fff" />
                  <Text style={styles.adminTextFeed}>Admin</Text>
                </View>
              )}

              {/* Existing Verified Badge */}
              {!post.anonymous &&
                post.user &&
                post.user.accountType !== "admin" && // Optional: hide normal verified badge if they are admin
                (post.user.verified === true ? (
                  <View style={styles.verifiedBadgeFeed}>
                    <Ionicons name="checkmark-circle" size={11} color="#fff" />
                    <Text style={styles.verifiedTextFeed}>Verified</Text>
                  </View>
                ) : (
                  <View style={styles.unverifiedBadgeFeed}>
                    <Ionicons
                      name="alert-circle-outline"
                      size={11}
                      color="#6B7280"
                    />
                    <Text style={styles.unverifiedTextFeed}>Unverified</Text>
                  </View>
                ))}

              <Text style={styles.dotDivider}>•</Text>
              <Text style={styles.timestamp}>
                {formatSocialDate(post.createdAt)}
              </Text>
            </View>
            <Text style={styles.handle}>@{authorHandle}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.rightHeader}>
          <View
            style={[
              styles.categoryBadge,
              {
                backgroundColor: badgeColors.bg,
                borderColor: badgeColors.border,
              },
            ]}
          >
            <Text style={[styles.categoryText, { color: badgeColors.text }]}>
              {post.category || "Social"}
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleOptions}
            style={styles.optionsBtn}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.6}
          >
            <Ionicons name="ellipsis-vertical" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        onPress={handleBodyClick}
        activeOpacity={0.93}
        style={styles.bodyTouchable}
      >
        <View style={styles.contentContainer}>
          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.content}>{post.content}</Text>
        </View>
        {post.imageUrl ? (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: post.imageUrl }}
              style={styles.postImage}
              resizeMode="cover"
            />
          </View>
        ) : null}
      </TouchableOpacity>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[
            styles.pillButton,
            voteState === "like" && styles.activeLikePill,
          ]}
          onPress={() => handleVote(true)}
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          activeOpacity={0.7}
        >
          <Ionicons
            name={
              voteState === "like"
                ? "arrow-up-circle"
                : "arrow-up-circle-outline"
            }
            size={20}
            color={voteState === "like" ? "#0088cc" : "#4B5563"}
          />
          <Text
            style={[
              styles.pillText,
              voteState === "like" && styles.activeLikeText,
            ]}
          >
            {likesCount}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.pillButton,
            voteState === "dislike" && styles.activeDislikePill,
          ]}
          onPress={() => handleVote(false)}
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          activeOpacity={0.7}
        >
          <Ionicons
            name={
              voteState === "dislike"
                ? "arrow-down-circle"
                : "arrow-down-circle-outline"
            }
            size={20}
            color={voteState === "dislike" ? "#EF4444" : "#4B5563"}
          />
          <Text
            style={[
              styles.pillText,
              voteState === "dislike" && styles.activeDislikeText,
            ]}
          >
            {dislikesCount}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.pillButton}
          onPress={onOpenComments}
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          activeOpacity={0.7}
        >
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={18}
            color="#4B5563"
          />
          <Text style={styles.pillText}>{totalComments}</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={isReportModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsReportModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContainer}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              scrollEnabled={false}
              contentContainerStyle={{ width: "100%" }}
            >
              <View style={styles.modalDragBar} />
              <Text style={styles.modalTitle}>Report Post</Text>

              <Text style={styles.inputLabel}>Reason for report</Text>
              <TextInput
                style={styles.singleLineInput}
                placeholder="e.g., Harassment, Spam, Scam"
                placeholderTextColor="#9CA3AF"
                value={typedReason}
                onChangeText={setTypedReason}
              />

              <Text style={styles.inputLabel}>Detailed Description</Text>
              <TextInput
                style={styles.multiLineInput}
                placeholder="Brief description..."
                placeholderTextColor="#9CA3AF"
                multiline={true}
                value={typedDescription}
                onChangeText={setTypedDescription}
                textAlignVertical="top"
              />

              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.cancelBtn]}
                  onPress={() => {
                    setIsReportModalVisible(false);
                    setTypedReason("");
                    setTypedDescription("");
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, styles.submitBtn]}
                  onPress={sendReport}
                  activeOpacity={0.8}
                >
                  <Text style={styles.submitBtnText}>Submit</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={isEditModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContainer}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ width: "100%" }}
            >
              <View style={styles.modalDragBar} />
              <Text style={styles.modalTitle}>Edit Post</Text>

              <Text style={styles.inputLabel}>Post Title</Text>
              <TextInput
                style={styles.singleLineInput}
                placeholder="Enter post title"
                placeholderTextColor="#9CA3AF"
                value={editTitle}
                onChangeText={setEditTitle}
              />

              <Text style={styles.inputLabel}>Post content</Text>
              <TextInput
                style={[
                  styles.multiLineInput,
                  { minHeight: 65, maxHeight: 110 },
                ]}
                placeholder="What's on your mind?..."
                placeholderTextColor="#9CA3AF"
                multiline={true}
                value={editContent}
                onChangeText={setEditContent}
                textAlignVertical="top"
              />

              <Text style={styles.inputLabel}>Category</Text>
              <View style={styles.categorySelectorRow}>
                {["Social", "Health", "Education"].map((cat) => {
                  const isSelected = editCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setEditCategory(cat)}
                      style={[
                        styles.selectorBadge,
                        isSelected && styles.selectorBadgeActive,
                      ]}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.selectorText,
                          isSelected && styles.selectorTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.toggleRow}>
                <View>
                  <Text style={styles.toggleLabel}>Post Anonymously</Text>
                  <Text style={styles.toggleSubLabel}>
                    Hide your identity from others
                  </Text>
                </View>
                <Switch
                  value={editAnonymous}
                  onValueChange={setEditAnonymous}
                  trackColor={{ false: "#D1D5DB", true: "#93C5FD" }}
                  thumbColor={editAnonymous ? "#0088cc" : "#F3F4F6"}
                />
              </View>

              <View style={styles.modalButtonsRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.cancelBtn]}
                  onPress={() => setIsEditModalVisible(false)}
                  disabled={isUpdatingPost}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.modalBtn,
                    styles.submitBtn,
                    { backgroundColor: "#0088cc" },
                  ]}
                  onPress={handleSaveChanges}
                  disabled={isUpdatingPost}
                  activeOpacity={0.8}
                >
                  <Text style={styles.submitBtnText}>
                    {isUpdatingPost ? "Saving..." : "Save"}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    marginBottom: 8,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  rightHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  optionsBtn: {
    paddingLeft: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  authorInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  metaColumn: {
    flexDirection: "column",
    justifyContent: "center",
    flex: 1,
  },
  titleInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  name: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#1F2937",
    maxHeight: 22,
    maxWidth: 120,
  },

  // 🔥 NEW: Admin Badge Styles
  adminBadgeFeed: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#7C3AED", // Distinct deep purple
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  adminTextFeed: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "700",
    marginLeft: 2,
  },

  verifiedBadgeFeed: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0088cc",
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  verifiedTextFeed: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "700",
    marginLeft: 2,
  },
  unverifiedBadgeFeed: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 6,
    marginLeft: 6,
  },
  unverifiedTextFeed: {
    color: "#6B7280",
    fontSize: 9,
    fontWeight: "600",
    marginLeft: 2,
  },
  dotDivider: {
    fontSize: 12,
    color: "#9CA3AF",
    marginHorizontal: 5,
  },
  timestamp: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "400",
  },
  handle: {
    fontSize: 12.5,
    color: "#6B7280",
    marginTop: 0.5,
    fontWeight: "500",
  },
  categoryBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 10,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: "700",
  },
  bodyTouchable: {
    width: "100%",
  },
  contentContainer: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  title: {
    fontSize: 16.5,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
    lineHeight: 22,
  },
  content: {
    fontSize: 14.5,
    color: "#374151",
    lineHeight: 21,
  },
  imageContainer: {
    width: "100%",
    maxHeight: 280,
    overflow: "hidden",
    backgroundColor: "#F9FAFB",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#F3F4F6",
    marginBottom: 10,
  },
  postImage: {
    width: "100%",
    height: 260,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  pillButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "transparent",
  },
  pillText: {
    marginLeft: 5,
    fontSize: 12.5,
    color: "#374151",
    fontWeight: "600",
  },
  activeLikePill: {
    backgroundColor: "#E0F2FE",
    borderColor: "#BAE6FD",
  },
  activeLikeText: {
    color: "#0088cc",
  },
  activeDislikePill: {
    backgroundColor: "#FEE2E2",
    borderColor: "#FCA5A5",
  },
  activeDislikeText: {
    color: "#EF4444",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    width: "100%",
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalDragBar: {
    width: 36,
    height: 4,
    backgroundColor: "#E5E7EB",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
    textAlign: "center",
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#4B5563",
    marginBottom: 4,
    marginTop: 10,
  },
  singleLineInput: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: "#111827",
    backgroundColor: "#F9FAFB",
  },
  multiLineInput: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: "#111827",
    backgroundColor: "#F9FAFB",
    minHeight: 50,
    maxHeight: 80,
  },
  categorySelectorRow: {
    flexDirection: "row",
    marginTop: 4,
  },
  selectorBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  selectorBadgeActive: {
    backgroundColor: "#E0F2FE",
    borderColor: "#0088cc",
  },
  selectorText: {
    fontSize: 13,
    color: "#4B5563",
    fontWeight: "500",
  },
  selectorTextActive: {
    color: "#0088cc",
    fontWeight: "700",
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    paddingVertical: 4,
  },
  toggleLabel: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#374151",
  },
  toggleSubLabel: {
    fontSize: 11.5,
    color: "#6B7280",
    marginTop: 1,
  },
  modalButtonsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtn: {
    marginRight: 6,
    backgroundColor: "#F3F4F6",
  },
  submitBtn: {
    marginLeft: 6,
    backgroundColor: "#EF4444",
  },
  cancelBtnText: {
    color: "#4B5563",
    fontWeight: "600",
    fontSize: 14,
  },
  submitBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
});
