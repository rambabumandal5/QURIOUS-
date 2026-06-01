import React, { useState, useEffect, useContext } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  Linking,
  SafeAreaView,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import api from "../services/api";

// Guard navigation context
import { AuthContext } from "../context/AuthContext";

export default function AdminDashboardScreen() {
  const navigation = useNavigation();
  const { isAdmin, loading: authLoading } = useContext(AuthContext);

  const [activeTab, setActiveTab] = useState("reports"); // 'reports', 'verifications', or 'users'
  const [reports, setReports] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [allUsers, setAllUsers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Security Interceptor Rule
  useEffect(() => {
    if (authLoading) return;

    if (!isAdmin) {
      Alert.alert(
        "Access Denied",
        "You do not have administrative privileges.",
      );
      navigation.navigate("MainTabs");
    }
  }, [isAdmin, authLoading, navigation]);

  useEffect(() => {
    if (isAdmin) {
      fetchData();
    }
  }, [activeTab, isAdmin]);

  const fetchData = async () => {
    try {
      setLoading(true);
      if (activeTab === "reports") {
        const response = await api.get("/admin/allReports");
        setReports(response.data.reports || []);
      } else if (activeTab === "verifications") {
        const response = await api.get("/admin/pendingVerifications");
        setVerifications(response.data.users || []);
      } else if (activeTab === "users") {
        const response = await api.get("/admin/getAllUser");
        setAllUsers(response.data.users || response.data || []);
      }
    } catch (err) {
      Alert.alert(
        "Error",
        err.response?.data?.message || "Could not load data.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  // Guard loading layout during authorization cycles
  if (authLoading || !isAdmin) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0284C7" />
      </View>
    );
  }

  // ==============================
  // 1. REPORT LOGIC (FIXED FOR RAW OBJECTIDS)
  // ==============================
  const handleViewTarget = async (item) => {
    const isComment =
      item.type === "Comment" || item.type?.toLowerCase() === "comment";

    // Safely capture target ID whether it is a raw string ObjectId or a populated object
    const targetId =
      typeof item.typeId === "object" && item.typeId !== null
        ? item.typeId._id
        : item.typeId || item.postId;

    if (!targetId) {
      Alert.alert(
        "Not Found",
        "Could not locate a valid database ID for this item.",
      );
      return;
    }

    let finalPostId = null;
    let highlightCommentId = null;

    try {
      setLoading(true);

      if (isComment) {
        highlightCommentId = targetId;

        // If backend populated it, look for parent post
        if (
          item.typeId &&
          typeof item.typeId === "object" &&
          item.typeId.post
        ) {
          finalPostId = item.typeId.post._id || item.typeId.post;
        }

        // Fallback: Fetch comment directly from backend to extract the missing parent post ID link
        if (!finalPostId) {
          const response = await api.get(`/comment/getComment/${targetId}`);
          const commentData = response.data.comment || response.data;
          if (commentData && commentData.post) {
            finalPostId =
              typeof commentData.post === "object"
                ? commentData.post._id
                : commentData.post;
          }
        }
      } else {
        // Direct Post Report: targetId is the exact target post pointer
        finalPostId = targetId;
      }
    } catch (err) {
      console.error("Target lookup engine crashed:", err);
    } finally {
      setLoading(false);
    }

    if (!finalPostId) {
      Alert.alert(
        "Content Unavailable",
        "This item either no longer exists or is not connected to a live post canvas.",
      );
      return;
    }

    // Safely route to the single post display layer
    navigation.navigate("SinglePostScreen", {
      postId: finalPostId,
      highlightCommentId,
    });
  };

  const handleProcessReport = (reportId, action) => {
    Alert.alert(
      "Confirm Decision",
      `Are you sure you want to resolve this violation by executing [${action.toUpperCase()}]?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm Execution",
          style: action === "delete" ? "destructive" : "default",
          onPress: async () => {
            try {
              await api.put(`/admin/update/${reportId}`, { action });
              Alert.alert(
                "Success",
                `Content marked as ${action}d successfully.`,
              );
              fetchData();
            } catch (err) {
              Alert.alert(
                "Action Failed",
                err.response?.data?.message || "Could not resolve log.",
              );
            }
          },
        },
      ],
    );
  };

  // ==============================
  // 2. VERIFICATION LOGIC
  // ==============================
  const handleApproveVerification = (userId, userName) => {
    Alert.alert(
      "Approve User",
      `Are you sure you want to grant the verified badge to @${userName}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Approve",
          style: "default",
          onPress: async () => {
            try {
              await api.put(`/admin/verification/${userId}`);
              Alert.alert(
                "Verified!",
                `@${userName} has been officially verified.`,
              );
              fetchData();
            } catch (err) {
              Alert.alert(
                "Verification Failed",
                err.response?.data?.message || "Could not verify user.",
              );
            }
          },
        },
      ],
    );
  };

  const openDocument = async (url) => {
    if (!url) {
      Alert.alert(
        "Missing Document",
        "This user has no verification document attached.",
      );
      return;
    }

    try {
      let sanitizedUrl = url.trim();

      // Force HTTPS for mobile security policies
      if (sanitizedUrl.startsWith("http://")) {
        sanitizedUrl = sanitizedUrl.replace("http://", "https://");
      }

      // 🌟 THE CLOUDINARY MAGIC TRICK 🌟
      // If it's a PDF hosted on Cloudinary, we ask Cloudinary to convert it into a PNG image on the fly.
      if (
        sanitizedUrl.toLowerCase().endsWith(".pdf") &&
        sanitizedUrl.includes("cloudinary.com")
      ) {
        sanitizedUrl = sanitizedUrl.replace(/\.pdf$/i, ".png");
      } else {
        // It's already an image, just ensure spaces are encoded safely
        sanitizedUrl = encodeURI(sanitizedUrl);
      }

      console.log("Launching Cloudinary Rendered Stream:", sanitizedUrl);

      // Open the image cleanly in the native browser
      await Linking.openURL(sanitizedUrl);
    } catch (err) {
      Alert.alert(
        "Viewer Error",
        "Could not launch the document stream. Ensure a web browser is enabled on this device.",
      );
      console.error("Native system linking error:", err);
    }
  };
  // ==============================
  // 3. USER MANAGEMENT LOGIC
  // ==============================
  const handleDeleteUser = (userId, userName, accountType) => {
    if (accountType === "admin") {
      Alert.alert("Action Denied", "Cannot delete administrative accounts.");
      return;
    }

    Alert.alert(
      "Purge User Profile",
      `WARNING: This will permanently delete @${userName} and ALL their data. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Purge User",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/admin/deleteUserProfile/${userId}`);
              Alert.alert(
                "User Deleted",
                `@${userName} and their data have been wiped.`,
              );
              fetchData();
            } catch (err) {
              Alert.alert(
                "Deletion Failed",
                err.response?.data?.message || "Could not delete user.",
              );
            }
          },
        },
      ],
    );
  };

  // ==============================
  // RENDERERS
  // ==============================
  const renderReportItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <TouchableOpacity
          activeOpacity={0.7}
          style={[
            styles.targetBadge,
            { flexDirection: "row", alignItems: "center", gap: 4 },
          ]}
          onPress={() => handleViewTarget(item)}
        >
          <Text style={styles.badgeText}>Target: {item.type}</Text>
          <Ionicons name="open-outline" size={14} color="#334155" />
        </TouchableOpacity>

        <Text
          style={[
            styles.statusText,
            { color: item.status === "pending" ? "#D97706" : "#059669" },
          ]}
        >
          {item.status.toUpperCase()}
        </Text>
      </View>

      <Text style={styles.metaData}>
        Reason:{" "}
        <Text style={{ color: "#EF4444", fontWeight: "600" }}>
          {item.reason || "Unspecified"}
        </Text>
      </Text>
      {item.description && (
        <Text style={[styles.metaData, { marginTop: 4, fontStyle: "italic" }]}>
          "{item.description}"
        </Text>
      )}

      <Text style={[styles.metaData, { marginTop: 6 }]}>
        Reported by:{" "}
        {item.user?.userName ? (
          <Text
            style={[
              styles.metaDataHighlight,
              { textDecorationLine: "underline" },
            ]}
            onPress={() =>
              navigation.navigate("OtherUserProfile", {
                userName: item.user.userName,
              })
            }
          >
            @{item.user.userName}
          </Text>
        ) : (
          <Text style={styles.metaDataHighlight}>anonymous</Text>
        )}
      </Text>

      {item.status === "pending" && (
        <View style={styles.actionRow}>
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.actionButton, styles.dismissBtn]}
            onPress={() => handleProcessReport(item._id, "dismiss")}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color="#4B5563"
            />
            <Text style={styles.dismissText}>Dismiss</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.actionButton, styles.deleteBtn]}
            onPress={() => handleProcessReport(item._id, "delete")}
          >
            <Ionicons name="trash-outline" size={18} color="#fff" />
            <Text style={styles.deleteText}>Purge Content</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const renderVerificationItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() =>
            navigation.navigate("OtherUserProfile", { userName: item.userName })
          }
          style={styles.profileClickableArea}
        >
          <Text style={styles.userNameText}>@{item.userName}</Text>
          <Text style={styles.nameText}>{item.name}</Text>
        </TouchableOpacity>
        <View style={styles.badgeYellow}>
          <Text style={styles.badgeYellowText}>Pending</Text>
        </View>
      </View>

      {item.profession && (
        <View style={styles.infoRow}>
          <Ionicons name="briefcase-outline" size={14} color="#6B7280" />
          <Text style={styles.metaData}>{item.profession}</Text>
        </View>
      )}

      <View style={styles.actionRow}>
        <TouchableOpacity
          activeOpacity={0.7}
          style={[styles.actionButton, styles.viewDocBtn]}
          onPress={() => openDocument(item.verificationDoc)}
        >
          <Ionicons name="document-text-outline" size={18} color="#0284C7" />
          <Text style={styles.viewDocText}>View Doc</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          style={[styles.actionButton, styles.approveBtn]}
          onPress={() => handleApproveVerification(item._id, item.userName)}
        >
          <Ionicons name="checkmark-circle" size={18} color="#fff" />
          <Text style={styles.approveText}>Verify</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderUserItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() =>
            navigation.navigate("OtherUserProfile", { userName: item.userName })
          }
          style={styles.profileClickableArea}
        >
          <Text style={styles.userNameText}>@{item.userName}</Text>
          <Text style={styles.nameText}>{item.name}</Text>
        </TouchableOpacity>
        <View
          style={[
            styles.badgeGray,
            item.accountType === "admin" && styles.badgePurple,
          ]}
        >
          <Text
            style={[
              styles.badgeGrayText,
              item.accountType === "admin" && styles.badgePurpleText,
            ]}
          >
            {item.accountType.toUpperCase()}
          </Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <Ionicons name="mail-outline" size={14} color="#6B7280" />
        <Text style={styles.metaData}>{item.email}</Text>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          activeOpacity={0.7}
          style={[
            styles.actionButton,
            styles.deleteBtn,
            item.accountType === "admin" && {
              opacity: 0.4,
              backgroundColor: "#9CA3AF",
            },
          ]}
          onPress={() =>
            handleDeleteUser(item._id, item.userName, item.accountType)
          }
          disabled={item.accountType === "admin"}
        >
          <Ionicons name="person-remove-outline" size={18} color="#fff" />
          <Text style={styles.deleteText}>Delete User</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const getListData = () => {
    if (activeTab === "reports") return reports;
    if (activeTab === "verifications") return verifications;
    return allUsers;
  };

  const getRenderItem = () => {
    if (activeTab === "reports") return renderReportItem;
    if (activeTab === "verifications") return renderVerificationItem;
    return renderUserItem;
  };

  const emptyState =
    activeTab === "reports"
      ? {
          icon: "shield-checkmark-outline",
          text: "All clear! System running smoothly.",
        }
      : activeTab === "verifications"
        ? {
            icon: "checkmark-done-outline",
            text: "No pending verification requests.",
          }
        : { icon: "people-outline", text: "No users found in the system." };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* TAB NAVIGATION */}
        <View style={styles.tabContainer}>
          {["reports", "verifications", "users"].map((tab) => (
            <TouchableOpacity
              key={tab}
              activeOpacity={0.6}
              style={[styles.tabBtn, activeTab === tab && styles.activeTabBtn]}
              onPress={() => setActiveTab(tab)}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === tab && styles.activeTabText,
                ]}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* CONTENT LIST */}
        {loading && !refreshing ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#0284C7" />
          </View>
        ) : (
          <FlatList
            data={getListData()}
            keyExtractor={(item) => item._id}
            refreshing={refreshing}
            onRefresh={onRefresh}
            renderItem={getRenderItem()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name={emptyState.icon} size={40} color="#9CA3AF" />
                </View>
                <Text style={styles.emptyText}>{emptyState.text}</Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },

  // Tabs
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    paddingTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 3,
    zIndex: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  activeTabBtn: { borderBottomColor: "#0284C7" },
  tabText: { fontSize: 14, fontWeight: "600", color: "#64748B" },
  activeTabText: { color: "#0284C7", fontWeight: "700" },

  // List
  listContent: { paddingVertical: 16, paddingHorizontal: 16 },

  // Cards
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#F1F5F9",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  profileClickableArea: { flex: 1, marginRight: 8 },

  // Typography & Badges
  targetBadge: {
    backgroundColor: "#E2E8F0",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
  },
  badgeText: { fontSize: 12, fontWeight: "600", color: "#334155" },
  statusText: { fontSize: 12, fontWeight: "800", letterSpacing: 0.5 },
  infoRow: { flexDirection: "row", alignItems: "center", marginTop: 6, gap: 6 },
  metaData: { fontSize: 13, color: "#64748B" },
  metaDataHighlight: { color: "#0F172A", fontWeight: "500" },
  userNameText: { fontSize: 16, fontWeight: "700", color: "#0F172A" },
  nameText: { fontSize: 14, color: "#475569", marginTop: 2 },

  // Status Badges
  badgeYellow: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeYellowText: {
    color: "#D97706",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badgeGray: {
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeGrayText: {
    color: "#475569",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badgePurple: { backgroundColor: "#F3E8FF" },
  badgePurpleText: { color: "#7E22CE" },

  // Actions
  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    gap: 12,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  dismissBtn: { backgroundColor: "#F1F5F9" },
  deleteBtn: { backgroundColor: "#EF4444" },
  viewDocBtn: {
    backgroundColor: "#F0F9FF",
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  approveBtn: { backgroundColor: "#10B981" },

  dismissText: { fontSize: 13, color: "#334155", fontWeight: "700" },
  deleteText: { fontSize: 13, color: "#fff", fontWeight: "700" },
  viewDocText: { fontSize: 13, color: "#0284C7", fontWeight: "700" },
  approveText: { fontSize: 13, color: "#fff", fontWeight: "700" },

  // Empty State
  emptyContainer: { alignItems: "center", marginTop: 100, padding: 20 },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyText: {
    color: "#64748B",
    fontSize: 15,
    fontWeight: "500",
    textAlign: "center",
  },
});
