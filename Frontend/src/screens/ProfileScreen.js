import React, { useState, useCallback, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import api from "../services/api";
import { AuthContext } from "../context/AuthContext";
import PostCard from "../components/PostCard";
import AdminOnly from "../components/AdminOnly";

export default function ProfileScreen({ navigation }) {
  const { user, logout, updateUserContext } = useContext(AuthContext);

  // Data State
  const [localProfile, setLocalProfile] = useState(user);
  const [myPosts, setMyPosts] = useState([]);
  const [myComments, setMyComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("posts");

  useFocusEffect(
    useCallback(() => {
      fetchUserData();
    }, [user?.userName]),
  );

  const fetchUserData = async () => {
    try {
      const [postsRes, commentsRes, profileRes] = await Promise.all([
        api.get("/user/myPosts"),
        api.get("/comment/myComments"),
        api.get(`/user/profile/${user?.userName}`),
      ]);

      setMyPosts(postsRes.data.posts || []);
      setMyComments(commentsRes.data.comments || []);

      const fetchedProfile = profileRes.data?.profile;
      if (fetchedProfile) {
        setLocalProfile(fetchedProfile);

        if (updateUserContext) {
          updateUserContext(fetchedProfile);
        }
      }
    } catch (error) {
      console.log("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchUserData();
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to log out of Qurious?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: () => logout() },
    ]);
  };

  const handleNavigateToPost = (postId) => {
    if (!postId) {
      Alert.alert(
        "Unavailable",
        "This post could not be found or has been deleted.",
      );
      return;
    }
    navigation.navigate("SinglePostScreen", { postId });
  };

  const renderPostItem = ({ item }) => (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => handleNavigateToPost(item._id)}
    >
      <PostCard
        post={item}
        disableProfileClick={true}
        onOpenComments={() => handleNavigateToPost(item._id)}
      />
    </TouchableOpacity>
  );

  const renderCommentItem = ({ item }) => {
    const dateText = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "";

    return (
      <TouchableOpacity
        style={styles.commentCard}
        activeOpacity={0.7}
        onPress={() => handleNavigateToPost(item.post?._id)}
      >
        <View style={styles.commentHeader}>
          <Ionicons
            name="chatbubble-outline"
            size={14}
            color="#6B7280"
            style={styles.commentIcon}
          />
          <Text style={styles.commentMetaText}>You replied to a post</Text>
          {dateText ? (
            <Text style={styles.commentDate}> • {dateText}</Text>
          ) : null}
        </View>

        <View style={styles.referencedPostBox}>
          <Text style={styles.commentPostTitle} numberOfLines={1}>
            {item.post?.title || "This post has been deleted"}
          </Text>
        </View>

        <View style={styles.commentBody}>
          <Text style={styles.commentText}>{item.content}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const displayAvatar =
    localProfile?.profileUrl || "https://via.placeholder.com/150";

  // 🔥 MOVED HEADER & TABS INTO A FUNCTION FOR ListHeaderComponent
  const renderListHeader = () => (
    <View>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerTitle}>My Dashboard</Text>

          <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={20} color="#E0245E" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.profileInfoContainer}>
          <Image source={{ uri: displayAvatar }} style={styles.profileAvatar} />
          <View style={styles.profileTextContainer}>
            <View style={styles.nameRow}>
              <Text style={styles.profileName}>
                {localProfile?.name || "User"}
              </Text>
              {localProfile?.verified ? (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={14} color="#fff" />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              ) : (
                <View style={styles.unverifiedBadge}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={12}
                    color="#7f8c8d"
                  />
                  <Text style={styles.unverifiedText}>Unverified</Text>
                </View>
              )}
            </View>

            <Text style={styles.profileHandle}>
              @{localProfile?.userName || "username"}
            </Text>
            {localProfile?.profession ? (
              <View style={styles.professionBadge}>
                <Text style={styles.professionText}>
                  {localProfile.profession}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* FOLLOWERS & FOLLOWING STATS ROW */}
        <View style={styles.socialStatsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statCount}>
              {localProfile?.followers?.length || 0}
            </Text>
            <Text style={styles.statLabel}>Followers</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statCount}>
              {localProfile?.following?.length || 0}
            </Text>
            <Text style={styles.statLabel}>Following</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.editProfileBtn}
          onPress={() => navigation.navigate("EditProfile")}
        >
          <Text style={styles.editProfileBtnText}>Edit Profile</Text>
        </TouchableOpacity>

        <AdminOnly>
          <TouchableOpacity
            style={styles.adminPanelBtn}
            onPress={() => navigation.navigate("AdminDashboardScreen")}
          >
            <Ionicons name="shield-checkmark" size={18} color="#fff" />
            <Text style={styles.adminPanelBtnText}>Admin Dashboard</Text>
          </TouchableOpacity>
        </AdminOnly>

        {/* 🔥 NEW: Professional Warning for Unverified Users */}
        {!localProfile?.verified && (
          <View style={styles.warningContainer}>
            <Ionicons
              name="warning"
              size={24}
              color="#B45309"
              style={styles.warningIcon}
            />
            <Text style={styles.warningText}>
              <Text style={{ fontWeight: "bold" }}>
                Verification Notice:{"\n"}
              </Text>
              Please ensure uploaded documents are relevant to your profession.
              Uploading inappropriate or irrelevant files will result in account
              revocation. You may update your document via 'Edit Profile'. If
              you have already uploaded the correct document, please await admin
              review.
            </Text>
          </View>
        )}
      </View>

      {/* TAB NAVIGATOR */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === "posts" && styles.activeTabBtn]}
          onPress={() => setActiveTab("posts")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "posts" && styles.activeTabText,
            ]}
          >
            My Posts ({myPosts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === "comments" && styles.activeTabBtn,
          ]}
          onPress={() => setActiveTab("comments")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "comments" && styles.activeTabText,
            ]}
          >
            My Comments ({myComments.length})
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {/* 3. CONTENT FEED */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0088cc" />
        </View>
      ) : (
        <FlatList
          ListHeaderComponent={renderListHeader} // 🔥 Attached the header to the list so they scroll together
          data={activeTab === "posts" ? myPosts : myComments}
          keyExtractor={(item) => item._id}
          renderItem={
            activeTab === "posts" ? renderPostItem : renderCommentItem
          }
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.feedScrollPadding}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#0088cc"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name={
                  activeTab === "posts"
                    ? "document-text-outline"
                    : "chatbubbles-outline"
                }
                size={48}
                color="#D1D5DB"
              />
              <Text style={styles.emptyText}>
                {activeTab === "posts"
                  ? "You haven't created any posts yet."
                  : "You haven't made any comments yet."}
              </Text>
            </View>
          }
        />
      )}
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
  header: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 18,
  }, // Removed bottom border since it's on tabs now
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  headerTitle: { fontSize: 24, fontWeight: "800", color: "#111827" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#FEF2F2",
    borderRadius: 20,
  },
  logoutText: {
    color: "#E0245E",
    fontWeight: "700",
    fontSize: 14,
    marginLeft: 6,
  },
  profileInfoContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  profileAvatar: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: "#E5E7EB",
    marginRight: 15,
  },
  profileTextContainer: { flex: 1 },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 2,
  },
  profileName: { fontSize: 20, fontWeight: "700", color: "#111827" },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0088cc",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 2,
  },
  verifiedText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  unverifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f0f0f0",
    borderWidth: 1,
    borderColor: "#e0e0e0",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    gap: 2,
  },
  unverifiedText: { color: "#7f8c8d", fontSize: 10, fontWeight: "600" },
  profileHandle: { fontSize: 15, color: "#6B7280", marginBottom: 6 },
  professionBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#E0F2FE",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  professionText: { color: "#0284C7", fontSize: 12, fontWeight: "700" },
  socialStatsRow: {
    flexDirection: "row",
    backgroundColor: "#F9FAFB",
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    marginBottom: 14,
    justifyContent: "space-around",
    alignItems: "center",
  },
  statBox: { flex: 1, alignItems: "center" },
  statCount: { fontSize: 18, fontWeight: "800", color: "#111827" },
  statLabel: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
    marginTop: 2,
  },
  statDivider: { width: 1, height: 24, backgroundColor: "#E5E7EB" },
  editProfileBtn: {
    width: "100%",
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  editProfileBtnText: { color: "#374151", fontSize: 15, fontWeight: "700" },
  adminPanelBtn: {
    flexDirection: "row",
    width: "100%",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#111827",
    marginTop: 10,
    gap: 8,
  },
  adminPanelBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },

  // 🔥 Warning Box Styles
  warningContainer: {
    flexDirection: "row",
    backgroundColor: "#FFFBEB",
    borderColor: "#FCD34D",
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    marginTop: 16,
    alignItems: "flex-start",
  },
  warningIcon: { marginRight: 10, marginTop: 2 },
  warningText: { flex: 1, fontSize: 13, color: "#92400E", lineHeight: 20 },

  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 15,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  activeTabBtn: { borderBottomColor: "#0088cc" },
  tabText: { fontSize: 15, fontWeight: "600", color: "#6B7280" },
  activeTabText: { color: "#0088cc" },
  feedScrollPadding: { paddingBottom: 110 },
  emptyContainer: {
    alignItems: "center",
    marginTop: 60,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 16,
    color: "#9CA3AF",
    marginTop: 15,
    textAlign: "center",
    fontWeight: "500",
  },
  commentCard: {
    backgroundColor: "#fff",
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#F3F4F6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  commentIcon: { marginRight: 6, marginTop: 1 },
  commentMetaText: { fontSize: 13, color: "#6B7280", fontWeight: "500" },
  commentDate: { fontSize: 12, color: "#9CA3AF" },
  referencedPostBox: {
    borderLeftWidth: 3,
    borderLeftColor: "#0088cc",
    paddingLeft: 12,
    marginBottom: 12,
    paddingVertical: 2,
  },
  commentPostTitle: {
    fontSize: 14,
    color: "#4B5563",
    fontWeight: "600",
    fontStyle: "italic",
  },
  commentBody: { marginTop: 2 },
  commentText: { fontSize: 15, color: "#111827", lineHeight: 22 },
});
