import React, { useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Modal,
  Image,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native"; // 🌟 Import navigation hook
import { AuthContext } from "../context/AuthContext";

const { width } = Dimensions.get("window");

export default function CustomDrawer({
  visible,
  activeCategory,
  onClose,
  onSelectCategory,
}) {
  const { user } = useContext(AuthContext);
  const navigation = useNavigation(); // 🌟 Initialize navigation

  // Trending option has been removed from this list
  const categories = [
    { name: "All", icon: "grid-outline" },
    { name: "Social", icon: "people-outline" },
    { name: "Health", icon: "heart-outline" },
    { name: "Education", icon: "school-outline" },
  ];

  // Secure dynamic fallback avatar images
  const initialAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    user?.name || "User",
  )}&background=0088cc&color=fff&size=150`;
  const userProfileUri =
    user?.profileUrl && user.profileUrl.trim() !== ""
      ? user.profileUrl
      : initialAvatar;

  // 🌟 Handles closing the drawer panel and routing to Profile
  const handleProfilePress = () => {
    onClose(); // Seamlessly close the modal layout overlay

    // Adjust target string to match your exact Tab/Stack screen naming (e.g. "ProfileScreen", "Profile", or "YouTab")
    navigation.navigate("YouTab");
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Clickable Backdrop Dimmer */}
        <TouchableOpacity
          style={styles.dimmer}
          onPress={onClose}
          activeOpacity={1}
        />

        {/* Sliding Menu Panel */}
        <View style={styles.drawer}>
          {/* USER PROFILE CARD HEADER (NOW CLICKABLE 🌟) */}
          <TouchableOpacity
            style={styles.profileHeaderCard}
            onPress={handleProfilePress}
            activeOpacity={0.7}
          >
            <View style={styles.profileMetaRow}>
              <Image
                source={{ uri: userProfileUri }}
                style={styles.drawerAvatar}
              />
              <View style={styles.userTextMetaColumn}>
                <Text style={styles.userNameText} numberOfLines={1}>
                  {user?.name || "Welcome!"}
                </Text>
                <Text style={styles.userHandleText} numberOfLines={1}>
                  @{user?.userName || "anonymous"}
                </Text>
              </View>
            </View>

            {user?.accountType === "admin" && (
              <View style={styles.adminBadgeRow}>
                <Ionicons name="shield-checkmark" size={12} color="#0088cc" />
                <Text style={styles.adminBadgeText}>System Admin</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* TOPICS SCROLL MENU */}
          <Text style={styles.sectionTitle}>Explore Topics</Text>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollList}
          >
            {categories.map((cat) => {
              const isActive = activeCategory === cat.name;
              return (
                <TouchableOpacity
                  key={cat.name}
                  style={[styles.menuItem, isActive && styles.activeMenuItem]}
                  onPress={() => onSelectCategory(cat.name)}
                  activeOpacity={0.7}
                >
                  <View style={styles.menuLeftSection}>
                    <Ionicons
                      name={cat.icon}
                      size={20}
                      color={isActive ? "#0088cc" : "#4B5563"}
                      style={styles.icon}
                    />
                    <Text
                      style={[
                        styles.menuText,
                        isActive && styles.activeMenuText,
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </View>
                  {isActive && <View style={styles.activeIndicatorPoint} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* LOWER FOOTER ELEMENT CONTROLS */}
          <View style={styles.drawerFooterRow}>
            <View style={styles.brandContainer}>
              <Text style={styles.brandTitleText}>Qurious</Text>
              <Text style={styles.versionText}>v2.0.1</Text>
            </View>
            <TouchableOpacity style={styles.dismissCircleBtn} onPress={onClose}>
              <Ionicons name="arrow-back-outline" size={20} color="#4B5563" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    flexDirection: "row",
  },
  dimmer: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
  },
  drawer: {
    position: "absolute",
    left: 0,
    top: 0,
    width: width * 0.78,
    height: "100%",
    backgroundColor: "#ffffff",
    paddingTop: 55,
    paddingHorizontal: 18,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#0F172A",
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 24,
  },
  profileHeaderCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: 18,
    padding: 14,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  profileMetaRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  drawerAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#E2E8F0",
    borderWidth: 1.5,
    borderColor: "#0088cc",
  },
  userTextMetaColumn: {
    marginLeft: 12,
    flex: 1,
  },
  userNameText: {
    fontSize: 15.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  userHandleText: {
    fontSize: 12.5,
    color: "#64748B",
    marginTop: 1,
    fontWeight: "500",
  },
  adminBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#E0F2FE",
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 10,
  },
  adminBadgeText: {
    fontSize: 10,
    color: "#0088cc",
    fontWeight: "700",
    marginLeft: 4,
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
    marginBottom: 12,
    paddingLeft: 6,
    letterSpacing: 1.2,
  },
  scrollList: {
    flexGrow: 1,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12.5,
    paddingHorizontal: 14,
    borderRadius: 14,
    marginBottom: 6,
    backgroundColor: "transparent",
  },
  activeMenuItem: {
    backgroundColor: "#F0F9FF",
  },
  menuLeftSection: {
    flexDirection: "row",
    alignItems: "center",
  },
  icon: {
    marginRight: 14,
  },
  menuText: {
    fontSize: 15,
    color: "#475569",
    fontWeight: "600",
  },
  activeMenuText: {
    color: "#0088cc",
    fontWeight: "700",
  },
  activeIndicatorPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#0088cc",
  },
  drawerFooterRow: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 16,
    paddingBottom: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: "auto",
  },
  brandContainer: {
    flexDirection: "column",
  },
  brandTitleText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0088cc",
    letterSpacing: 0.5,
  },
  versionText: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 1,
    fontWeight: "500",
  },
  dismissCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
});
