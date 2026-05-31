import React, { useState, useEffect, useContext } from 'react';
import { 
  View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, 
  FlatList, TextInput, KeyboardAvoidingView, Platform, Alert, Image, Keyboard
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import api from '../services/api';
import PostCard from '../components/PostCard'; 
import { AuthContext } from '../context/AuthContext'; 

export default function SinglePostScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { user } = useContext(AuthContext);
  
  const { postId } = route.params || {};

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // 🔥 NEW: State to track which comment is currently being edited
  const [editingCommentId, setEditingCommentId] = useState(null);

  useEffect(() => {
    if (!postId) {
      setLoading(false);
      return;
    }

    const fetchPostAndComments = async () => {
      try {
        const [postRes, commentsRes] = await Promise.all([
          api.get(`/post/singlePost/${postId}`),
          api.get(`/comment/getAllComment/${postId}`).catch(() => ({ data: { comments: [] } })) 
        ]);
        
        setPost(postRes.data.singlePost || postRes.data.post || postRes.data);
        setComments(commentsRes.data.comments || commentsRes.data.allComments || []);

      } catch(error) {
        console.error("Failed to load post data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPostAndComments();
  }, [postId]);

  // 🔥 NEW: Handle submitting a new comment OR updating an existing one
  const handleSubmitComment = async () => {
    if (!newComment.trim()) return;

    setIsSubmitting(true);
    try {
      if (editingCommentId) {
        // --- EDIT MODE ---
        await api.put(`/comment/editComment/${postId}/${editingCommentId}`, {
          content: newComment.trim()
        });

        // Update the local state instantly
        setComments(prev => prev.map(c => 
          c._id === editingCommentId ? { ...c, content: newComment.trim() } : c
        ));
        setEditingCommentId(null);
      } else {
        // --- CREATE MODE ---
        const response = await api.post(`/comment/postComment/${postId}`, {
          content: newComment.trim()
        });

        const addedComment = response.data.comment || {
          _id: Math.random().toString(), 
          content: newComment.trim(),
          user: user, 
          createdAt: new Date().toISOString()
        };
        setComments(prev => [addedComment, ...prev]);
      }

      setNewComment(""); 
      Keyboard.dismiss(); 

    } catch (error) {
      console.error("Failed to submit comment:", error.response?.data || error.message);
      Alert.alert("Error", "Could not save your comment. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 🔥 NEW: Delete Comment Logic
  const executeDelete = async (commentId) => {
    try {
      await api.delete(`/comment/deleteComment/${commentId}`);
      // Remove from local state instantly
      setComments(prev => prev.filter(c => c._id !== commentId));
    } catch (error) {
      console.error("Delete failed:", error);
      Alert.alert("Error", "Could not delete comment.");
    }
  };

  // 🔥 NEW: Comment Options Menu
  const handleCommentOptions = (comment) => {
    Alert.alert(
      "Comment Options",
      "What would you like to do?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Edit", 
          onPress: () => {
            setEditingCommentId(comment._id);
            setNewComment(comment.content);
          } 
        },
        { 
          text: "Delete", 
          style: "destructive", 
          onPress: () => {
            Alert.alert("Delete Comment", "Are you sure you want to delete this?", [
              { text: "Cancel", style: "cancel" },
              { text: "Delete", style: "destructive", onPress: () => executeDelete(comment._id) }
            ]);
          } 
        }
      ]
    );
  };

  // Render individual comment UI
  const renderComment = ({ item }) => {
    const avatar = item.user?.profileUrl || 'https://via.placeholder.com/150';
    const dateText = item.createdAt 
      ? new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) 
      : 'Just now';
      
    const isOwner = item.user?._id === user?._id;

    return (
      <View style={styles.commentRow}>
        <Image source={{ uri: avatar }} style={styles.commentAvatar} />
        <View style={styles.commentBubble}>
          
          <View style={styles.commentHeader}>
            <Text style={styles.commentName}>{item.user?.name || item.user?.userName || 'User'}</Text>
            
            <View style={styles.commentHeaderRight}>
              <Text style={styles.commentDate}>{dateText}</Text>
              {/* 🔥 NEW: Show 3-dots menu only if the user owns the comment */}
              {isOwner && (
                <TouchableOpacity onPress={() => handleCommentOptions(item)} style={styles.optionsBtn}>
                  <Ionicons name="ellipsis-horizontal" size={16} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.commentText}>{item.content}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        
        {/* Top Navigation Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={28} color="#1a1a1a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Post</Text>
          <View style={{ width: 28 }} />
        </View>

        {/* Main Content */}
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#0088cc" />
          </View>
        ) : post ? (
          <>
            <FlatList
              data={comments}
              keyExtractor={(item) => item._id?.toString()}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled" 
              ListHeaderComponent={
                <View style={styles.postWrapper}>
                  <PostCard post={post} disableProfileClick={false} />
                  
                  <View style={styles.commentsDivider}>
                    <Text style={styles.commentsCountTitle}>
                      Comments ({comments.length})
                    </Text>
                  </View>
                </View>
              }
              renderItem={renderComment}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyComments}>
                  <Text style={styles.emptyCommentsText}>No comments yet. Be the first to reply!</Text>
                </View>
              }
            />

            {/* 🔥 NEW: Edit Mode Banner */}
            {editingCommentId && (
              <View style={styles.editBanner}>
                <Text style={styles.editBannerText}>Editing Comment...</Text>
                <TouchableOpacity onPress={() => {
                  setEditingCommentId(null);
                  setNewComment("");
                }}>
                  <Ionicons name="close-circle" size={20} color="#6B7280" />
                </TouchableOpacity>
              </View>
            )}

            {/* Comment Input Bar */}
            <View style={styles.inputContainer}>
              <Image 
                source={{ uri: user?.profileUrl || 'https://via.placeholder.com/150' }} 
                style={styles.inputAvatar} 
              />
              <TextInput
                style={styles.textInput}
                placeholder={editingCommentId ? "Update your comment..." : "Add a comment..."}
                placeholderTextColor="#9CA3AF"
                value={newComment}
                onChangeText={setNewComment}
                multiline
                maxLength={300}
                // Automatically focus the keyboard when they hit "Edit"
                autoFocus={!!editingCommentId} 
              />
              <TouchableOpacity 
                style={[
                  styles.sendBtn, 
                  !newComment.trim() && styles.sendBtnDisabled,
                  editingCommentId && { backgroundColor: '#10B981' } // Make button green when editing
                ]} 
                onPress={handleSubmitComment}
                disabled={!newComment.trim() || isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons 
                    name={editingCommentId ? "checkmark" : "send"} 
                    size={18} 
                    color={newComment.trim() ? "#fff" : "#9CA3AF"} 
                  />
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={styles.center}>
            <Ionicons name="alert-circle-outline" size={50} color="#ccc" />
            <Text style={styles.errorText}>Post not found or deleted.</Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 15, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E7EB', zIndex: 10 },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1a1a1a' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorText: { marginTop: 10, fontSize: 16, color: '#888' },
  
  listContent: { paddingBottom: 20 },
  postWrapper: { backgroundColor: '#fff', borderBottomWidth: 8, borderBottomColor: '#F3F4F6' },
  commentsDivider: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  commentsCountTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },

  commentRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F9FAFB' },
  commentAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E5E7EB', marginRight: 12 },
  commentBubble: { flex: 1, backgroundColor: '#F9FAFB', padding: 12, borderRadius: 12, borderTopLeftRadius: 2 },
  commentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  commentHeaderRight: { flexDirection: 'row', alignItems: 'center' },
  optionsBtn: { marginLeft: 8, paddingHorizontal: 4, paddingVertical: 2 },
  commentName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  commentDate: { fontSize: 12, color: '#9CA3AF' },
  commentText: { fontSize: 14, color: '#374151', lineHeight: 20 },
  emptyComments: { padding: 30, alignItems: 'center' },
  emptyCommentsText: { color: '#9CA3AF', fontSize: 14 },

  editBanner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F3F4F6', paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  editBannerText: { fontSize: 13, color: '#4B5563', fontWeight: '600' },

  inputContainer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  inputAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 10, backgroundColor: '#E5E7EB' },
  textInput: { flex: 1, backgroundColor: '#F3F4F6', borderRadius: 20, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, maxHeight: 100, minHeight: 40, fontSize: 15, color: '#111827' },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#0088cc', justifyContent: 'center', alignItems: 'center', marginLeft: 10 },
  sendBtnDisabled: { backgroundColor: '#E5E7EB' }
});