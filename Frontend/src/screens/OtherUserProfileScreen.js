import React, { useState, useEffect, useCallback, useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import api from "../services/api";
import PostCard from "../components/PostCard";

import { AuthContext } from "../context/AuthContext";

export default function OtherUserProfileScreen() {
  const navigation = useNavigation();
  const route = useRoute();

  const { userName } = route.params || {};
  const { user: currentUser } = useContext(AuthContext);

  const [profileUser, setProfileUser] = useState(null);
  const [userPosts, setUserPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);

  const [isStartingChat, setIsStartingChat] = useState(false);

  useEffect(() => {
    if (!userName) {
      Alert.alert("Error", "User name is missing.");
      navigation.goBack();
      return;
    }

    const fetchUserAndPosts = async () => {
      try {
        const [profileRes, postRes] = await Promise.all([
          api.get(`/user/profile/${userName}`),
          api.get("/post/allPost"),
        ]);

        const fetchedUser = profileRes.data.profile;
        const allPosts = postRes.data.posts || [];

        setProfileUser(fetchedUser);

        const publicPosts = allPosts.filter((p) => {
          const isOurs = p.user?._id === fetchedUser._id;
          const isAnonymous = p.anonymous === true;
          return isOurs && !isAnonymous;
        });

        setUserPosts(publicPosts);
        setFollowerCount(fetchedUser.followers?.length || 0);

        if (currentUser && currentUser._id && fetchedUser.followers) {
          const alreadyFollowing = fetchedUser.followers.includes(
            currentUser._id,
          );
          setIsFollowing(alreadyFollowing);
        }
      } catch (error) {
        console.error("Error fetching other user profile:", error);
        Alert.alert("Error", "Could not load user profile.");
        navigation.goBack();
      } finally {
        setLoading(false);
      }
    };

    fetchUserAndPosts();
  }, [userName, currentUser, navigation]);

  const handleFollowToggle = async () => {
    if (!profileUser?._id) return;

    const originalFollowState = isFollowing;
    const originalFollowerCount = followerCount;

    setIsFollowing(!originalFollowState);
    setFollowerCount((prevCount) =>
      !originalFollowState ? prevCount + 1 : Math.max(0, prevCount - 1),
    );
    setFollowLoading(true);

    try {
      const endpoint = `/follow/followRequest/${profileUser._id}`;
      const response = await api.post(endpoint);

      setIsFollowing(response.data.isFollowing);
    } catch (error) {
      console.error(
        "Follow action failed:",
        error.response?.data || error.message,
      );

      setIsFollowing(originalFollowState);
      setFollowerCount(originalFollowerCount);

      Alert.alert(
        "Error",
        error.response?.data?.message ||
          "Could not complete the follow action. Please try again.",
      );
    } finally {
      setFollowLoading(false);
    }
  };

  const handleStartChat = async () => {
    if (!currentUser || !profileUser) return;

    setIsStartingChat(true);
    try {
      const response = await api.post("/message/getOrCreate", {
        targetUserId: profileUser._id,
      });

      const conversationId = response.data._id;

      navigation.navigate("ChatScreen", {
        conversationId: conversationId,
        targetUser: profileUser,
      });
    } catch (error) {
      console.error("Error starting conversation:", error);
      Alert.alert("Error", "Could not start conversation. Please try again.");
    } finally {
      setIsStartingChat(false);
    }
  };

  const handleNavigateToPost = (postId) => {
    if (!postId) return;
    navigation.navigate("SinglePostScreen", { postId });
  };

  const renderHeader = useCallback(() => {
    if (!profileUser) return null;

    return (
      <View style={styles.headerContainer}>
        {/* Profile Info Row */}
        <View style={styles.profileMainRow}>
          <View style={styles.avatarContainer}>
            <Image
              source={{
                uri:
                  profileUser.profileUrl ||
                  "https://ui-avatars.com/api/?name=" +
                    profileUser.userName +
                    "&background=F2F2F7&color=000",
              }}
              style={styles.avatar}
            />
          </View>

          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{userPosts.length}</Text>
              <Text style={styles.statLabel}>Posts</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNumber}>{followerCount}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
          </View>
        </View>

        {/* Bio Section */}
        <View style={styles.bioSection}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{profileUser.name || "Unknown"}</Text>
            {profileUser?.verified && (
              <Ionicons
                name="checkmark-circle"
                size={16}
                color="#0084FF"
                style={styles.verifiedIcon}
              />
            )}
          </View>

          {profileUser.profession ? (
            <Text style={styles.professionText}>{profileUser.profession}</Text>
          ) : null}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtonsRow}>
          <TouchableOpacity
            style={[
              styles.primaryBtn,
              isFollowing ? styles.btnFollowing : styles.btnFollow,
            ]}
            onPress={handleFollowToggle}
            disabled={followLoading}
            activeOpacity={0.8}
          >
            {followLoading ? (
              <ActivityIndicator
                size="small"
                color={isFollowing ? "#1C1E21" : "#ffffff"}
              />
            ) : (
              <Text
                style={[
                  styles.primaryBtnText,
                  isFollowing ? styles.textFollowing : styles.textFollow,
                ]}
              >
                {isFollowing ? "Following" : "Follow"}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleStartChat}
            disabled={isStartingChat}
            activeOpacity={0.8}
          >
            {isStartingChat ? (
              <ActivityIndicator size="small" color="#1C1E21" />
            ) : (
              <Text style={styles.secondaryBtnText}>Message</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Tabs */}
        <View style={styles.tabBar}>
          <View style={styles.tabItemActive}>
            <Ionicons name="grid-outline" size={24} color="#1C1E21" />
          </View>
        </View>
      </View>
    );
  }, [
    profileUser,
    userPosts.length,
    isFollowing,
    followLoading,
    followerCount,
    isStartingChat,
  ]);

  if (loading) {
    return (
      <View style={styles.centerScreen}>
        <ActivityIndicator size="large" color="#0084FF" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      {/* Custom Navigation Bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          style={styles.navIcon}
        >
          <Ionicons name="chevron-back" size={28} color="#1C1E21" />
        </TouchableOpacity>

        <View style={styles.navTitleContainer}>
          <Text style={styles.navTitle} numberOfLines={1}>
            {profileUser?.userName}
          </Text>
        </View>

        <TouchableOpacity
          hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
          style={styles.navIcon}
        >
          <Ionicons name="ellipsis-horizontal" size={24} color="#1C1E21" />
        </TouchableOpacity>
      </View>

      {/* Main Content */}
      <FlatList
        data={userPosts}
        keyExtractor={(item) => item._id}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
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
        )}
        ListEmptyComponent={
          <View style={styles.emptyStateContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="camera-outline" size={36} color="#8E8E93" />
            </View>
            <Text style={styles.emptyStateTitle}>No Posts Yet</Text>
            <Text style={styles.emptyStateSub}>
              When {profileUser?.name?.split(" ")[0] || "this user"} posts, it
              will show up here.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  centerScreen: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  // Navigation Bar
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    height: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5EA",
  },
  navIcon: {
    width: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  navTitleContainer: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1C1E21",
    letterSpacing: -0.4,
  },

  // Header Section
  headerContainer: {
    paddingTop: 16,
    backgroundColor: "#FFFFFF",
  },
  profileMainRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  avatarContainer: {
    marginRight: 24,
  },
  avatar: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: "#F2F2F7",
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  statsContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
    paddingRight: 10,
  },
  statBox: {
    alignItems: "center",
  },
  statNumber: {
    fontSize: 19,
    fontWeight: "700",
    color: "#1C1E21",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 13,
    color: "#65676B",
    fontWeight: "500",
  },

  // Bio Section
  bioSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1C1E21",
  },
  verifiedIcon: {
    marginLeft: 4,
    marginTop: 2,
  },
  professionText: {
    fontSize: 14,
    color: "#4A4A4C",
    lineHeight: 20,
  },

  // Action Buttons
  actionButtonsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 20,
  },
  primaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  btnFollow: {
    backgroundColor: "#0084FF",
  },
  btnFollowing: {
    backgroundColor: "#F2F2F7",
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  textFollow: {
    color: "#FFFFFF",
  },
  textFollowing: {
    color: "#1C1E21",
  },
  secondaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#F2F2F7",
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1C1E21",
  },

  // Tab Bar
  tabBar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E5E5EA",
  },
  tabItemActive: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: "#1C1E21",
  },

  // List & Empty State
  listContent: {
    paddingBottom: 40,
  },
  emptyStateContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 60,
    paddingHorizontal: 30,
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    borderColor: "#1C1E21",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1C1E21",
    marginBottom: 8,
  },
  emptyStateSub: {
    fontSize: 14,
    color: "#8E8E93",
    textAlign: "center",
    lineHeight: 20,
  },
});
