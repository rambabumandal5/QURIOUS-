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
    if (authLoading) return; // Wait for initialization to complete if applicable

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
        <ActivityIndicator size="large" color="#0088cc" />
      </View>
    );
  }

  // ==============================
  // 1. REPORT LOGIC
  // ==============================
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
                `Content context marked as ${action}d successfully.`,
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
    if (!url) return;
    const supported = await Linking.canOpenURL(url);
    if (supported) {
      await Linking.openURL(url);
    } else {
      Alert.alert("Error", "Cannot open this document link.");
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
      `WARNING: This will permanently delete @${userName} and ALL their posts and comments. This action cannot be undone.`,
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
        <Text style={styles.badgeText}>Target: {item.type}</Text>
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
        Reported by: @{item.user?.userName || "anonymous"}
      </Text>

      {item.status === "pending" && (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionButton, styles.dismissBtn]}
            onPress={() => handleProcessReport(item._id, "dismiss")}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={16}
              color="#4B5563"
            />
            <Text style={styles.dismissText}>Dismiss</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, styles.deleteBtn]}
            onPress={() => handleProcessReport(item._id, "delete")}
          >
            <Ionicons name="trash-outline" size={16} color="#fff" />
            <Text style={styles.deleteText}>Purge Content</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const renderVerificationItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.userNameText}>@{item.userName}</Text>
          <Text style={styles.nameText}>{item.name}</Text>
        </View>
        <View style={styles.badgeYellow}>
          <Text style={styles.badgeYellowText}>Pending</Text>
        </View>
      </View>

      {item.profession && (
        <Text style={styles.metaData}>Profession: {item.profession}</Text>
      )}

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionButton, styles.viewDocBtn]}
          onPress={() => openDocument(item.verificationDoc)}
        >
          <Ionicons name="document-text-outline" size={16} color="#0088cc" />
          <Text style={styles.viewDocText}>View Doc</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.approveBtn]}
          onPress={() => handleApproveVerification(item._id, item.userName)}
        >
          <Ionicons name="checkmark-circle" size={16} color="#fff" />
          <Text style={styles.approveText}>Verify</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderUserItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.userNameText}>@{item.userName}</Text>
          <Text style={styles.nameText}>{item.name}</Text>
        </View>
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

      <Text style={styles.metaData}>{item.email}</Text>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[
            styles.actionButton,
            styles.deleteBtn,
            item.accountType === "admin" && { opacity: 0.4 },
          ]}
          onPress={() =>
            handleDeleteUser(item._id, item.userName, item.accountType)
          }
          disabled={item.accountType === "admin"}
        >
          <Ionicons name="person-remove-outline" size={16} color="#fff" />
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

  const getEmptyStateParams = () => {
    if (activeTab === "reports")
      return {
        icon: "shield-checkmark-outline",
        text: "All logs cleared! System running smoothly.",
      };
    if (activeTab === "verifications")
      return {
        icon: "checkmark-done-outline",
        text: "No pending verification requests.",
      };
    return { icon: "people-outline", text: "No users found in the system." };
  };

  const emptyState = getEmptyStateParams();

  return (
    <View style={styles.container}>
      {/* TAB NAVIGATION */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === "reports" && styles.activeTabBtn,
          ]}
          onPress={() => setActiveTab("reports")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "reports" && styles.activeTabText,
            ]}
          >
            Reports
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabBtn,
            activeTab === "verifications" && styles.activeTabBtn,
          ]}
          onPress={() => setActiveTab("verifications")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "verifications" && styles.activeTabText,
            ]}
          >
            Verifies
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === "users" && styles.activeTabBtn]}
          onPress={() => setActiveTab("users")}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === "users" && styles.activeTabText,
            ]}
          >
            Users
          </Text>
        </TouchableOpacity>
      </View>

      {/* CONTENT LIST */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0088cc" />
        </View>
      ) : (
        <FlatList
          data={getListData()}
          keyExtractor={(item) => item._id}
          refreshing={refreshing}
          onRefresh={onRefresh}
          renderItem={getRenderItem()}
          contentContainerStyle={{ paddingBottom: 20 }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name={emptyState.icon} size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>{emptyState.text}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    marginBottom: 16,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 15,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  activeTabBtn: { borderBottomColor: "#0088cc" },
  tabText: { fontSize: 14, fontWeight: "600", color: "#6B7280" },
  activeTabText: { color: "#0088cc" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  badgeText: { fontSize: 13, fontWeight: "600", color: "#374151" },
  statusText: { fontSize: 11, fontWeight: "700" },
  metaData: { fontSize: 13, color: "#6B7280", marginTop: 4 },
  userNameText: { fontSize: 16, fontWeight: "700", color: "#111827" },
  nameText: { fontSize: 14, color: "#4B5563", marginTop: 2 },
  badgeYellow: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeYellowText: {
    color: "#D97706",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badgeGray: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeGrayText: {
    color: "#4B5563",
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  badgePurple: { backgroundColor: "#EDE9FE" },
  badgePurpleText: { color: "#6D28D9" },
  actionRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 16,
    gap: 8,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 6,
    gap: 6,
  },
  dismissBtn: { backgroundColor: "#E5E7EB" },
  deleteBtn: { backgroundColor: "#EF4444" },
  viewDocBtn: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  approveBtn: { backgroundColor: "#059669" },
  dismissText: { fontSize: 13, color: "#4B5563", fontWeight: "600" },
  deleteText: { fontSize: 13, color: "#fff", fontWeight: "600" },
  viewDocText: { fontSize: 13, color: "#0088cc", fontWeight: "600" },
  approveText: { fontSize: 13, color: "#fff", fontWeight: "600" },
  emptyContainer: { alignItems: "center", marginTop: 80, gap: 8 },
  emptyText: { color: "#6B7280", fontSize: 14 },
});
