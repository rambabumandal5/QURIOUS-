import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
  LayoutAnimation,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import api from "../services/api";

export default function SignupScreen({ navigation }) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profession, setProfession] = useState("");
  const [proofDocument, setProofDocument] = useState(null);

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Helper to validate email formatting
  const isValidEmail = (emailText) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(emailText);
  };

  // Helper to validate password complexity
  const isStrongPassword = (pass) => {
    // Requires at least 8 characters, an uppercase letter, a lowercase letter, a number, and a special character
    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    return passwordRegex.test(pass);
  };

  const handleProfessionChange = (text) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setProfession(text);
  };

  const pickDocument = async () => {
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

        // Clean up file extensions based on mime type
        if (extension === "jpeg") extension = "jpg";
        if (
          extension ===
          "vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
          extension = "docx";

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
      console.log("Document Picker Error:", err);
      Alert.alert("Error", "Failed to pick document.");
    }
  };

  const handleSignup = async () => {
    // Validate that mandatory fields are filled
    if (
      !name.trim() ||
      !username.trim() ||
      !email.trim() ||
      !password.trim() ||
      !profession.trim()
    ) {
      Alert.alert(
        "Missing Fields",
        "Please fill in all mandatory fields, including your profession.",
      );
      return;
    }

    // Validate email format
    if (!isValidEmail(email.trim())) {
      Alert.alert(
        "Invalid Email",
        "Please enter a valid email address (e.g., name@example.com).",
      );
      return;
    }

    // Validate password strength
    if (!isStrongPassword(password)) {
      Alert.alert(
        "Weak Password",
        "Password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.",
      );
      return;
    }

    // Ensure professional verification document is uploaded
    if (!proofDocument) {
      Alert.alert(
        "Verification Required",
        "Please upload a proof document for your profession.",
      );
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("userName", username.trim());
      formData.append("email", email.trim());
      formData.append("password", password);
      formData.append("profession", profession.trim());

      formData.append("document", {
        uri:
          Platform.OS === "android"
            ? proofDocument.uri
            : proofDocument.uri.replace("file://", ""),
        name: proofDocument.name,
        type: proofDocument.mimeType,
      });

      await api.post("/user/signup", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      Alert.alert("Success", "Account created successfully! Please log in.");
      navigation.navigate("Login");
    } catch (error) {
      console.log("Signup Error Full:", error);

      if (!error.response) {
        Alert.alert(
          "Connection Failed",
          "Network Error. Please verify your backend server is currently running and your IP address is correct.",
        );
      } else {
        const backendMessage =
          error.response?.data?.message ||
          error.response?.data?.error ||
          "Registration failed. Please try again.";
        Alert.alert("Signup Failed", backendMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* HEADER */}
          <View style={styles.headerContainer}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color="#111827" />
            </TouchableOpacity>

            <Text style={styles.brandLogoText}>QURIOUS</Text>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>
              Join the Qurious community today
            </Text>
          </View>

          {/* FORM */}
          <View style={styles.formContainer}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Full Name *</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="person-outline"
                  size={20}
                  color="#6B7280"
                  style={styles.icon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="John Doe"
                  placeholderTextColor="#9CA3AF"
                  value={name}
                  onChangeText={setName}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Username *</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="at-outline"
                  size={20}
                  color="#6B7280"
                  style={styles.icon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="johndoe123"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="none"
                  value={username}
                  onChangeText={setUsername}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address *</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="mail-outline"
                  size={20}
                  color="#6B7280"
                  style={styles.icon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="name@example.com"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password *</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color="#6B7280"
                  style={styles.icon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Strong password"
                  placeholderTextColor="#9CA3AF"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#6B7280"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* DIVIDER: Professional Details */}
            <View style={styles.divider}>
              <View style={styles.line} />
              <Text style={styles.dividerText}>Professional Details *</Text>
              <View style={styles.line} />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Profession *</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="briefcase-outline"
                  size={20}
                  color="#6B7280"
                  style={styles.icon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Doctor, Software Engineer"
                  placeholderTextColor="#9CA3AF"
                  value={profession}
                  onChangeText={handleProfessionChange}
                />
              </View>
            </View>

            <View style={styles.uploadContainer}>
              <Text style={styles.label}>
                Profession Proof (JPG, PNG, PDF, DOC) *
              </Text>

              {proofDocument ? (
                <TouchableOpacity
                  style={styles.previewBox}
                  onPress={pickDocument}
                >
                  {proofDocument.mimeType &&
                  proofDocument.mimeType.startsWith("image/") ? (
                    <Image
                      source={{ uri: proofDocument.uri }}
                      style={styles.imagePreview}
                    />
                  ) : (
                    <Ionicons name="document-text" size={40} color="#0088cc" />
                  )}
                  <Text
                    style={styles.previewText}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {proofDocument.name}
                  </Text>
                  <Text style={styles.changeFileText}>Tap to change file</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.uploadBox}
                  onPress={pickDocument}
                >
                  <Ionicons
                    name="cloud-upload-outline"
                    size={32}
                    color="#0088cc"
                  />
                  <Text style={styles.uploadText}>
                    Tap to select verification document
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* SUBMIT BUTTON */}
            <TouchableOpacity
              style={styles.signupButton}
              onPress={handleSignup}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.signupButtonText}>Create Account</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 20 },
  headerContainer: { marginBottom: 30 },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    marginBottom: 5,
  },
  brandLogoText: {
    fontSize: 28,
    fontWeight: "900",
    color: "#0088cc",
    letterSpacing: 3,
    marginBottom: 16,
    textShadowColor: "rgba(0, 136, 204, 0.2)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  title: { fontSize: 32, fontWeight: "800", color: "#111827", marginBottom: 8 },
  subtitle: { fontSize: 16, color: "#6B7280" },
  formContainer: { marginBottom: 30 },
  inputGroup: { marginBottom: 18 },
  label: { fontSize: 14, fontWeight: "600", color: "#374151", marginBottom: 8 },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, paddingVertical: 14, fontSize: 16, color: "#111827" },
  eyeIcon: { padding: 4 },
  divider: { flexDirection: "row", alignItems: "center", marginVertical: 24 },
  line: { flex: 1, height: 1, backgroundColor: "#E5E7EB" },
  dividerText: {
    marginHorizontal: 12,
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  uploadContainer: { marginBottom: 24 },
  uploadBox: {
    borderWidth: 2,
    borderColor: "#E0F2FE",
    borderStyle: "dashed",
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    paddingVertical: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadText: {
    marginTop: 12,
    fontSize: 14,
    color: "#0284C7",
    fontWeight: "600",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  previewBox: {
    borderWidth: 1,
    borderColor: "#0088cc",
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  imagePreview: { width: 80, height: 80, borderRadius: 8, marginBottom: 10 },
  previewText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginTop: 8,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  changeFileText: {
    fontSize: 13,
    color: "#0088cc",
    marginTop: 8,
    fontWeight: "600",
  },
  signupButton: {
    backgroundColor: "#0088cc",
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 10,
    shadowColor: "#0088cc",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  signupButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
});
