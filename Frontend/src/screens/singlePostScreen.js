import React, { useState, useEffect, useContext, useMemo } from 'react';
import { 
  View, Text, StyleSheet, ActivityIndicator, TouchableOpacity, 
  FlatList, TextInput, KeyboardAvoidingView, Platform, Alert, Image, Keyboard
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRoute, useNavigation } from '@react-navigation/native';
import api from '../services/api';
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
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);

  const isUserInArray = (arr, userId) => {
    if (!arr || !userId) return false;
    return arr.some(item => (item?._id || item) === userId);
  };

  // 🔥 COMPLETELY REDESIGNED BULLETPROOF HIERARCHY TREE BUILDER
  const buildHierarchicalComments = (flatComments) => {
    if (!flatComments || !Array.isArray(flatComments)) return [];
    
    // 1. Sort chronologically so parents are always processed before children
    const sorted = [...flatComments].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    const commentMap = {};
    const roots = [];
    
    // 2. Map everything securely by stringified keys
    sorted.forEach(c => { 
      if (c && c._id) {
        commentMap[c._id.toString()] = { ...c, replies: [] }; 
      }
    });
    
    // 3. Assemble nested structures supporting all id formats
    sorted.forEach(c => {
      if (!c || !c._id) return;
      const parentObj = c.parentComment || c.parentCommentId || c.parentId;
      const pId = (parentObj && typeof parentObj === 'object' ? parentObj._id : parentObj)?.toString();
      
      if (pId && commentMap[pId]) {
        commentMap[pId].replies.push(commentMap[c._id.toString()]);
      } else {
        roots.push(commentMap[c._id.toString()]);
      }
    });
    
    // 4. Flatten tree into a single array containing clear depth numbers
    const flatten = (nodes, depth = 0) => {
      let result = [];
      nodes.forEach(node => {
        if (!node) return;
        result.push({ ...node, depth });
        if (node.replies?.length > 0) result.push(...flatten(node.replies, depth + 1));
      });
      return result;
    };
    
    // Newest top-level comments first
    return flatten(roots.reverse());
  };

  const processedComments = useMemo(() => buildHierarchicalComments(comments), [comments]);

  const fetchCommentsData = async () => {
    try {
      const res = await api.get(`/comment/getAllComment/${postId}`);
      setComments(res.data.comments || []);
    } catch (e) { 
      console.error("Fetch error:", e); 
    }
  };

  useEffect(() => {
    if (!postId) return;
    const init = async () => {
      try {
        const pRes = await api.get(`/post/singlePost/${postId}`);
        setPost(pRes.data.singlePost || pRes.data);
        await fetchCommentsData();
      } finally { 
        setLoading(false); 
      }
    };
    init();
  }, [postId]);

  const handleVoteComment = async (commentId, isLikeRequested) => {
    if (!user) return Alert.alert("Hold on", "You need to be logged in to vote.");
    
    setComments(prevComments => prevComments.map(c => {
      if (c._id !== commentId) return c;
      
      let newLikes = [...(c.likes || [])];
      let newDislikes = [...(c.dislikes || [])];
      const userId = user._id;

      if (isLikeRequested) {
        if (isUserInArray(newLikes, userId)) {
          newLikes = newLikes.filter(id => (id?._id || id) !== userId);
        } else {
          newLikes.push(userId);
          newDislikes = newDislikes.filter(id => (id?._id || id) !== userId);
        }
      } else {
        if (isUserInArray(newDislikes, userId)) {
          newDislikes = newDislikes.filter(id => (id?._id || id) !== userId);
        } else {
          newDislikes.push(userId);
          newLikes = newLikes.filter(id => (id?._id || id) !== userId);
        }
      }
      return { ...c, likes: newLikes, dislikes: newDislikes };
    }));

    try {
      await api.post(`/vote/toggleVote/Comment/${commentId}`, { isLike: isLikeRequested });
    } catch (e) { 
      Alert.alert("Error", "Vote failed");
      await fetchCommentsData();
    }
  };

const handleSubmitComment = async () => {
    if (!newComment.trim()) return;
    setIsSubmitting(true);
    try {
      if (editingCommentId) {
        await api.put(`/comment/editComment/${postId}/${editingCommentId}`, { content: newComment.trim() });
        setEditingCommentId(null);
      } else {
        // 1. URL Path: passes parent ID matching your exact router parameter name
        const url = replyingTo 
          ? `/comment/postComment/${postId}/${replyingTo._id}` 
          : `/comment/postComment/${postId}`;
        
        // 2. Comprehensive Payload: covers all case-sensitivity & naming variations
        const payload = { content: newComment.trim() };
        if (replyingTo) {
          const parentIdStr = replyingTo._id.toString();
          payload.parentComment = parentIdStr;    // Matches your Mongoose Schema field
          payload.ParentcommentId = parentIdStr;  // Matches your exact router parameter casing
          payload.commentId = parentIdStr;        // Matches common body field
          payload.parentCommentId = parentIdStr;  // Standard camelCase fallback
          payload.ParentCommentId = parentIdStr;  // Pascal-camel hybrid fallback
          payload.parentId = parentIdStr;         // Short-form fallback
        }

        await api.post(url, payload);
      }
      await fetchCommentsData();
      setReplyingTo(null);
      setNewComment(""); 
      Keyboard.dismiss(); 
    } catch (e) { 
      Alert.alert("Error", "Could not save comment."); 
    } finally { 
      setIsSubmitting(false); 
    }
  };

  const renderComment = ({ item }) => {
    if (!item) return null;
    const isDeleted = item.content?.includes("[Deleted]");
    const userVote = isUserInArray(item.likes, user?._id) ? 'like' : 
                     isUserInArray(item.dislikes, user?._id) ? 'dislike' : null;

    // Limit visible tree indentation to a clean maximum of 4 levels
    const displayDepth = Math.min(item.depth || 0, 4);

    return (
      <View style={[styles.commentRowContainer, { marginLeft: displayDepth * 24 }]}>
        {/* Absolute visual structural thread-line for child components */}
        {displayDepth > 0 && <View style={styles.leftLineIndicator} />}
        
        <View style={styles.commentContentWrapper}>
          {displayDepth > 0 && (
            <Text style={styles.nestingArrow}>↳ </Text>
          )}
          <Image source={{ uri: item.user?.profileUrl || 'https://via.placeholder.com/150' }} style={styles.commentAvatar} />
          <View style={styles.commentBody}>
            <Text style={styles.commentName}>{item.user?.userName || 'User'}</Text>
            <Text style={[styles.commentText, isDeleted && styles.deletedText]}>
              {isDeleted ? 'This comment was deleted.' : item.content}
            </Text>
            {!isDeleted && (
              <View style={styles.commentActionsFooter}>
                <TouchableOpacity style={styles.actionGroup} onPress={() => handleVoteComment(item._id, true)}>
                  <Ionicons name={userVote === 'like' ? "arrow-up" : "arrow-up-outline"} size={16} color={userVote === 'like' ? "#10B981" : "#6B7280"} />
                  <Text style={styles.actionText}>{item.likes?.length || 0}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionGroup} onPress={() => handleVoteComment(item._id, false)}>
                  <Ionicons name={userVote === 'dislike' ? "arrow-down" : "arrow-down-outline"} size={16} color={userVote === 'dislike' ? "#EF4444" : "#6B7280"} />
                  <Text style={styles.actionText}>{item.dislikes?.length || 0}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionGroup} onPress={() => { setReplyingTo(item); setNewComment(""); setEditingCommentId(null); }}>
                  <Ionicons name="chatbubble-outline" size={14} color="#6B7280" />
                  <Text style={styles.actionText}>Reply</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  if (loading) return <ActivityIndicator style={{ flex: 1 }} size="large" color="#000" />;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 100 }}
          data={processedComments}
          keyExtractor={(item) => item._id.toString()}
          renderItem={renderComment}
          ListHeaderComponent={<Text style={styles.title}>Comments</Text>}
          ListEmptyComponent={<Text style={{ textAlign: 'center', marginTop: 20 }}>No comments yet.</Text>}
        />
        {replyingTo && (
          <View style={styles.replyingBanner}>
            <Text style={styles.bannerText}>Replying to @{replyingTo.user?.userName}</Text>
            <TouchableOpacity onPress={() => setReplyingTo(null)}>
              <Ionicons name="close" size={20}/>
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.inputWrapper}>
          <TextInput 
            style={styles.input} 
            placeholder="Add a comment..." 
            value={newComment} 
            onChangeText={setNewComment} 
            multiline
          />
          <TouchableOpacity 
            style={[styles.sendBtn, !newComment.trim() && { opacity: 0.5 }]} 
            onPress={handleSubmitComment}
            disabled={!newComment.trim() || isSubmitting}
          >
            {isSubmitting ? <ActivityIndicator color="#fff" /> : <Ionicons name="send" size={16} color="#fff" />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: 'bold', padding: 16 },
  commentRowContainer: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 16, position: 'relative' },
  leftLineIndicator: { position: 'absolute', left: -10, top: 0, bottom: 0, width: 2, backgroundColor: '#E2E8F0' },
  nestingArrow: { fontSize: 16, color: '#94A3B8', fontWeight: 'bold', marginRight: 4, alignSelf: 'flex-start', marginTop: 4 },
  commentContentWrapper: { flex: 1, flexDirection: 'row', alignItems: 'flex-start' },
  commentAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 10 },
  commentBody: { flex: 1 },
  commentName: { fontWeight: '700', marginBottom: 2 },
  commentText: { fontSize: 15, color: '#333' },
  deletedText: { fontStyle: 'italic', color: '#999' },
  commentActionsFooter: { flexDirection: 'row', marginTop: 8 },
  actionGroup: { flexDirection: 'row', alignItems: 'center', marginRight: 20 },
  actionText: { fontSize: 12, color: '#666', marginLeft: 4 },
  replyingBanner: { flexDirection: 'row', padding: 10, backgroundColor: '#f0f0f0', alignItems: 'center', justifyContent: 'space-between' },
  bannerText: { fontSize: 12 },
  inputWrapper: { flexDirection: 'row', padding: 10, borderTopWidth: 1, borderColor: '#eee', backgroundColor: '#fff', alignItems: 'center' },
  input: { flex: 1, backgroundColor: '#f9f9f9', borderRadius: 20, paddingHorizontal: 15, paddingVertical: 10, maxHeight: 100 },
  sendBtn: { backgroundColor: '#000', width: 40, height: 40, borderRadius: 20, marginLeft: 10, justifyContent: 'center', alignItems: 'center' }
});