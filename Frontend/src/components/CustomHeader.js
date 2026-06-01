import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function CustomHeader({
  onMenuPress,
  onCreatePress,
  onSearchPress,
}) {
  return (
    <View style={styles.headerContainer}>
      {/* LEFT: Menu/Hamburger Button */}
      <View style={styles.sideContainer}>
        <TouchableOpacity onPress={onMenuPress} style={styles.iconBtn}>
          <Ionicons name="menu" size={28} color="#111827" />
        </TouchableOpacity>
      </View>

      {/* CENTER: App Title */}
      <Text style={styles.headerTitle}>Qurious</Text>

      {/* RIGHT: Action Icons Container */}
      <View style={[styles.sideContainer, styles.rightActions]}>
        {/* Search Icon */}
        <TouchableOpacity style={styles.iconBtn} onPress={onSearchPress}>
          <Ionicons name="search-outline" size={26} color="#111827" />
        </TouchableOpacity>

        {/* Create Post Icon */}
        <TouchableOpacity
          style={[styles.iconBtn, { marginLeft: 12 }]}
          onPress={onCreatePress}
        >
          <Ionicons name="add-circle-outline" size={28} color="#111827" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  sideContainer: {
    // Giving both sides a fixed width ensures the title stays exactly in the center
    minWidth: 70,
  },
  rightActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0088cc",
    letterSpacing: -0.5,
    textAlign: "center",
  },
  iconBtn: {
    padding: 4,
  },
});
