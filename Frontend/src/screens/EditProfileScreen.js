import React, { useState, useContext } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { useNavigation } from "@react-navigation/native";
import { AuthContext } from "../context/AuthContext";
import api from "../services/api";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function EditProfileScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useContext(AuthContext);

  const [name, setName] = useState(user?.name || "");
  const [userName, setUserName] = useState(user?.userName || "");
  const [profession, setProfession] = useState(user?.profession || "");
  const [image, setImage] = useState(user?.profileUrl || null);

  // 🛠️ FIX: Separate independent visibility states for passwords
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Document State
  const [proofDocument, setProofDocument] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Google Standard Strong Password Validation Helper
  const validatePasswordStrength = (password) => {
    // Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character
    const strongPasswordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#\$%\^&\*])(?=.{8,})/;
    return strongPasswordRegex.test(password);
  };

  const handleImagePicker = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (permissionResult.granted === false) {
      Alert.alert("Permission Required", "Please allow access to your photos.");
      return;
    }

    try {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length > 0) {
        setImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert("Error", "Could not open the photo gallery.");
    }
  };

  const handleDocumentPicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      if (result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        let mimeType = file.mimeType || "application/pdf";
        let extension = mimeType.split("/")[1] || "pdf";

        if (extension === "jpeg") extension = "jpg";
        if (
          extension ===
          "vnd.openxmlformats-officedocument.wordprocessingml.document"
        ) {
          extension = "docx";
        }

        setProofDocument({
          uri: file.uri,
          name:
            file.name && file.name.includes(".")
              ? file.name
              : `verification_${Date.now()}.${extension}`,
          mimeType: mimeType,
        });
      }
    } catch (err) {
      Alert.alert("Error", "Failed to pick document.");
    }
  };

  const handleSave = async () => {
    const trimmedOld = oldPassword.trim();
    const trimmedNew = newPassword.trim();

    // 1. Password Presence Verification
    if ((trimmedOld && !trimmedNew) || (!trimmedOld && trimmedNew)) {
      Alert.alert(
        "Validation Error",
        "Please enter both your old password and a new password to change it.",
      );
      return;
    }

    // 2. Google Standard Password Security Check
    if (trimmedOld && trimmedNew) {
      if (!validatePasswordStrength(trimmedNew)) {
        Alert.alert(
          "Weak Password",
          "Your new password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character (!@#$%).",
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      if (name) formData.append("name", name);
      if (userName) formData.append("userName", userName);
      if (profession) formData.append("profession", profession);

      // Strict Check: Only append if inputs are non-empty strings
      if (trimmedOld && trimmedNew) {
        formData.append("oldPassword", trimmedOld);
        formData.append("newPassword", trimmedNew);
      }

      if (image && image !== user?.profileUrl) {
        let filename = image.split("/").pop();
        let match = /\.(\w+)$/.exec(filename);
        let type = match ? `image/${match[1]}` : `image/jpeg`;
        if (!match) filename = `${filename}.jpg`;
        if (type === "image/jpg") type = "image/jpeg";

        formData.append("profileImage", { uri: image, name: filename, type });
      }

      const profileResponse = await api.post("/user/profile", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      let updatedUser = profileResponse.data.user;

      if (proofDocument) {
        const docFormData = new FormData();
        docFormData.append("document", {
          uri:
            Platform.OS === "android"
              ? proofDocument.uri
              : proofDocument.uri.replace("file://", ""),
          name: proofDocument.name,
          type: proofDocument.mimeType,
        });

        const docResponse = await api.post(
          "/user/request-verification",
          docFormData,
          {
            headers: { "Content-Type": "multipart/form-data" },
          },
        );

        updatedUser.verificationDoc = docResponse.data.documentUrl;
        updatedUser.verified = false;
      }

      setUser(updatedUser);
      await AsyncStorage.setItem("userData", JSON.stringify(updatedUser));

      Alert.alert("Success", "Profile updated successfully!");
      navigation.goBack();
    } catch (error) {
      // 🛠️ FIX: Replaced console.error with console.log to stop the development popup banner
      console.log(
        "Update Error Debug Log:",
        error.response?.data || error.message,
      );
      Alert.alert(
        "Update Failed",
        error.response?.data?.message || "Could not save changes",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          disabled={isSubmitting}
        >
          <Ionicons name="close-outline" size={32} color="#1a1a1a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Edit Profile</Text>
        <TouchableOpacity onPress={handleSave} disabled={isSubmitting}>
          {isSubmitting ? (
            <ActivityIndicator color="#0088cc" />
          ) : (
            <Ionicons name="checkmark" size={32} color="#0088cc" />
          )}
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.avatarContainer}>
            <TouchableOpacity
              onPress={handleImagePicker}
              style={styles.avatarBox}
            >
              <Image
                source={{ uri: image || "https://via.placeholder.com/150" }}
                style={styles.avatar}
              />
              <View style={styles.cameraIcon}>
                <Ionicons name="camera" size={18} color="#fff" />
              </View>
            </TouchableOpacity>
            <Text style={styles.changePhotoText}>Edit picture</Text>
          </View>

          <View style={styles.form}>
            <Text style={styles.sectionTitle}>Basic Info</Text>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="Your full name"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Username</Text>
              <TextInput
                style={styles.input}
                value={userName}
                onChangeText={setUserName}
                placeholder="username"
                autoCapitalize="none"
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Profession</Text>
              <TextInput
                style={styles.input}
                value={profession}
                onChangeText={setProfession}
                placeholder="What do you do?"
              />
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 20 }]}>
              Change Password (Optional)
            </Text>

            {/* 🛠️ FIX: Added independent toggle button inside Old Password input block */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Old Password</Text>
              <View style={styles.passwordWrapper}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={oldPassword}
                  onChangeText={setOldPassword}
                  secureTextEntry={!showOldPassword}
                  placeholder="Enter current password"
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowOldPassword(!showOldPassword)}
                >
                  <Ionicons
                    name={showOldPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#888"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* 🛠️ FIX: Added independent toggle button inside New Password input block */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>New Password</Text>
              <View style={styles.passwordWrapper}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showNewPassword}
                  placeholder="Enter new password"
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowNewPassword(!showNewPassword)}
                >
                  <Ionicons
                    name={showNewPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#888"
                  />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={[styles.sectionTitle, { marginTop: 20 }]}>
              Verification
            </Text>
            <View style={styles.uploadContainer}>
              <Text style={styles.label}>Update Profession Proof</Text>
              <Text style={styles.warningText}>
                Note: Uploading a new document will temporarily remove your
                verified badge until reviewed.
              </Text>

              {proofDocument ? (
                <TouchableOpacity
                  style={styles.previewBox}
                  onPress={handleDocumentPicker}
                >
                  <Ionicons name="document-text" size={32} color="#0088cc" />
                  <Text style={styles.previewText} numberOfLines={1}>
                    {proofDocument.name}
                  </Text>
                  <Text style={styles.changeFileText}>Tap to change file</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.uploadBox}
                  onPress={handleDocumentPicker}
                >
                  <Ionicons
                    name="cloud-upload-outline"
                    size={28}
                    color="#0088cc"
                  />
                  <Text style={styles.uploadText}>
                    Tap to upload new document
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  headerTitle: { fontSize: 18, fontWeight: "800", color: "#1a1a1a" },
  scrollContent: { flexGrow: 1, paddingBottom: 140 },
  avatarContainer: { alignItems: "center", marginTop: 30, marginBottom: 20 },
  avatarBox: { position: "relative" },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "#eee",
    borderWidth: 1,
    borderColor: "#ddd",
  },
  cameraIcon: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#0088cc",
    borderRadius: 16,
    padding: 6,
    borderWidth: 3,
    borderColor: "#fff",
  },
  changePhotoText: {
    color: "#0088cc",
    marginTop: 12,
    fontSize: 16,
    fontWeight: "700",
  },
  form: { paddingHorizontal: 25 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1a1a1a",
    marginBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
    paddingBottom: 5,
  },
  inputGroup: {
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    paddingBottom: 8,
  },
  label: { color: "#888", fontSize: 12, fontWeight: "600", marginBottom: 5 },
  input: { fontSize: 16, color: "#1a1a1a", paddingVertical: 0 },
  passwordWrapper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  uploadContainer: { marginBottom: 24 },
  warningText: {
    fontSize: 11,
    color: "#d97706",
    marginBottom: 10,
    fontStyle: "italic",
  },
  uploadBox: {
    borderWidth: 2,
    borderColor: "#E0F2FE",
    borderStyle: "dashed",
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    paddingVertical: 20,
    alignItems: "center",
  },
  uploadText: {
    marginTop: 8,
    fontSize: 13,
    color: "#0284C7",
    fontWeight: "600",
  },
  previewBox: {
    borderWidth: 1,
    borderColor: "#0088cc",
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    padding: 15,
    alignItems: "center",
  },
  previewText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1a1a1a",
    marginTop: 8,
  },
  changeFileText: {
    fontSize: 12,
    color: "#0088cc",
    marginTop: 4,
    fontWeight: "600",
  },
});
