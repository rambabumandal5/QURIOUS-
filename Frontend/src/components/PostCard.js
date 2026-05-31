import React, { useContext, useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api'; 

const formatSocialDate = (dateInput) => {
  if (!dateInput) return '';
  const now = new Date();
  const posted = new Date(dateInput);
  const diffInSeconds = Math.floor((now - posted) / 1000);

  if (diffInSeconds < 60) return 'Just now';
  
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes}m`;
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h`;
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d`;

  return posted.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export default function PostCard({ post, disableProfileClick = false, onOpenComments, onPostDeleted, onVote }) {
  const navigation = useNavigation();
  const { user: currentUser } = useContext(AuthContext);

  const [likes, setLikes] = useState(post.likes || []);
  const [dislikes, setDislikes] = useState(post.dislikes || []);

  useEffect(() => {
    setLikes(post.likes || []);
    setDislikes(post.dislikes || []);
  }, [post]);
  
  const isUserInArray = (arr, userId) => {
    return arr.some(item => item === userId || item?._id === userId);
  };

  const voteState = isUserInArray(likes, currentUser?._id) 
    ? 'like' 
    : (isUserInArray(dislikes, currentUser?._id) ? 'dislike' : null);
  
  const likesCount = likes.length;
  const dislikesCount = dislikes.length;

  // --------------------------------------------------------
  // 🔥 UPDATED LOGIC: Author Name, Handle, and Profile Picture
  // --------------------------------------------------------
  const authorName = post.anonymous ? 'Anonymous' : (post.user?.name || 'Unknown User');
  const authorHandle = post.anonymous ? 'hidden' : (post.user?.userName || 'unknown');

  // Avatar Options
  const anonymousAvatar = 'https://ui-avatars.com/api/?name=Anonymous&background=9CA3AF&color=fff&size=150';
  const defaultInitialAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(post.user?.name || 'User')}&background=0088cc&color=fff&size=150`;

  // Determine which image to show
  let profileImage;
  if (post.anonymous) {
    profileImage = anonymousAvatar;
  } else if (post.user?.profileUrl && post.user.profileUrl.trim() !== '') {
    profileImage = post.user.profileUrl;
  } else {
    profileImage = defaultInitialAvatar;
  }
  // --------------------------------------------------------

  const isOwner = currentUser?._id === post.user?._id;
  const isAdmin = currentUser?.accountType === 'admin';
  const totalComments = post.comments ? post.comments.length : 0;

  const getCategoryBadgeStyle = (cat) => {
    switch(cat) {
      case 'Health': return { bg: '#FEE2E2', text: '#EF4444' }; 
      case 'Education': return { bg: '#E0F2FE', text: '#0088cc' }; 
      case 'Social': return { bg: '#D1FAE5', text: '#10B981' }; 
      default: return { bg: '#E0F2FE', text: '#0088cc' }; 
    }
  };

  const badgeColors = getCategoryBadgeStyle(post.category);

  const handleProfileClick = () => {
    if (disableProfileClick || post.anonymous || !post.user) return;
    if (isOwner) {
      navigation.navigate('YouTab');
    } else {
      navigation.navigate('OtherUserProfile', { userName: post.user.userName });
    }
  };

  // 🛠️ REDIRECT ROUTE TO SINGLEPOSTSCREEN WITH TARGET POST ID
  const handleBodyClick = () => {
    navigation.navigate('SinglePostScreen', { postId: post._id });
  };

  const handleOptions = () => {
    if (isOwner || isAdmin) {
      Alert.alert("Post Options", "What would you like to do?", [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Delete Post", 
          style: "destructive", 
          onPress: async () => {
            try {
              await api.delete(`/post/deletePost/${post._id}`);
              if(onPostDeleted) onPostDeleted(post._id); 
              Alert.alert("Deleted", "Your post has been removed.");
            } catch (error) {
              Alert.alert("Error", "Could not delete post.");
            }
          } 
        }
      ]);
    } else {
      Alert.alert("Report Post", "Do you want to report this post to admins?", [
        { text: "Cancel", style: "cancel" },
        { text: "Spam", onPress: () => sendReport("Spam") },
        { text: "Inappropriate Content", onPress: () => sendReport("Inappropriate Content"), style: "destructive" }
      ]);
    }
  };

  const sendReport = async (reason) => {
    try {
      await api.post(`/post/report/${post._id}`, { reason });
      Alert.alert("Reported", "Thank you. Our admins will review this post.");
    } catch (error) {
      Alert.alert("Error", "Could not submit report.");
    }
  };

  const handleVote = async (isUpvote) => {
    if (!currentUser) return;
    if (onVote) {
      onVote(isUpvote);
      return;
    }

    const userId = currentUser._id;
    let newLikes = [...likes];
    let newDislikes = [...dislikes];

    if (isUpvote) {
      if (voteState === 'like') {
        newLikes = newLikes.filter(item => (item?._id || item) !== userId); 
      } else {
        newLikes.push(userId); 
        newDislikes = newDislikes.filter(item => (item?._id || item) !== userId);
      }
    } else {
      if (voteState === 'dislike') {
        newDislikes = newDislikes.filter(item => (item?._id || item) !== userId);
      } else {
        newDislikes.push(userId); 
        newLikes = newLikes.filter(item => (item?._id || item) !== userId); 
      }
    }

    setLikes(newLikes);
    setDislikes(newDislikes);

    try {
      await api.post(`/vote/toggleVote/Post/${post._id}`, { 
        isLike: isUpvote 
      });
    } catch (error) {
      console.error("Vote failed:", error);
      setLikes(post.likes || []);
      setDislikes(post.dislikes || []);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.authorInfo} 
          onPress={handleProfileClick}
          activeOpacity={disableProfileClick ? 1 : 0.6}
        >
          <Image source={{ uri: profileImage }} style={styles.avatar} />
          <View>
            <View style={styles.titleInfoRow}>
              <Text style={styles.name} numberOfLines={1}>{authorName}</Text>
              
              {/* 🔥 UPDATED: Safer badge logic */}
              {!post.anonymous && post.user && (
                post.user.verified === true ? (
                  <View style={styles.verifiedBadgeFeed}>
                    <Ionicons name="checkmark-circle" size={10} color="#fff" />
                    <Text style={styles.verifiedTextFeed}>Verified</Text>
                  </View>
                ) : (
                  <View style={styles.unverifiedBadgeFeed}>
                    <Ionicons name="alert-circle-outline" size={10} color="#7f8c8d" />
                    <Text style={styles.unverifiedTextFeed}>Unverified</Text>
                  </View>
                )
              )}
              
              <Text style={styles.dotDivider}>•</Text>
              <Text style={styles.timestamp}>{formatSocialDate(post.createdAt)}</Text>
            </View>
            <Text style={styles.handle}>@{authorHandle}</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.rightHeader}>
          <View style={[styles.categoryBadge, { backgroundColor: badgeColors.bg }]}>
            <Text style={[styles.categoryText, { color: badgeColors.text }]}>
              {post.category || 'Social'}
            </Text>
          </View>
          <TouchableOpacity onPress={handleOptions} style={styles.optionsBtn}>
            <Ionicons name="ellipsis-vertical" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 🛠️ FIXED: Content body & post image are now wrapped in a high-response touch container */}
      <TouchableOpacity 
        onPress={handleBodyClick} 
        activeOpacity={0.8}
        style={styles.bodyTouchable}
      >
        <View style={styles.contentContainer}>
          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.content}>{post.content}</Text>
        </View>
        {post.imageUrl ? (
          <Image source={{ uri: post.imageUrl }} style={styles.postImage} resizeMode="cover" />
        ) : null}
      </TouchableOpacity>

      <View style={styles.actionRow}>
        <TouchableOpacity 
          style={[styles.pillButton, voteState === 'like' && styles.activeLikePill]} 
          onPress={() => handleVote(true)} 
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          activeOpacity={0.6}
        >
          <Ionicons 
            name={voteState === 'like' ? "arrow-up-circle" : "arrow-up-circle-outline"} 
            size={20} 
            color={voteState === 'like' ? "#0088cc" : "#4B5563"} 
          />
          <Text style={[styles.pillText, voteState === 'like' && styles.activeLikeText]}>
            {likesCount}
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.pillButton, voteState === 'dislike' && styles.activeDislikePill]} 
          onPress={() => handleVote(false)} 
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          activeOpacity={0.6}
        >
          <Ionicons 
            name={voteState === 'dislike' ? "arrow-down-circle" : "arrow-down-circle-outline"} 
            size={20} 
            color={voteState === 'dislike' ? "#EF4444" : "#4B5563"} 
          />
          <Text style={[styles.pillText, voteState === 'dislike' && styles.activeDislikeText]}>
            {dislikesCount}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.pillButton} 
          onPress={onOpenComments}
          hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
          activeOpacity={0.6}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={18} color="#4B5563" />
          <Text style={styles.pillText}>{totalComments}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', marginBottom: 10, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 },
  rightHeader: { flexDirection: 'row', alignItems: 'center' },
  optionsBtn: { paddingLeft: 12 },
  authorInfo: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 42, height: 42, borderRadius: 21, marginRight: 12, backgroundColor: '#f3f4f6' },
  titleInfoRow: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 15, fontWeight: '700', color: '#111827', maxWidth: 100 }, 
  verifiedBadgeFeed: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#0088cc', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 6, marginLeft: 6 },
  verifiedTextFeed: { color: '#fff', fontSize: 9, fontWeight: '700', marginLeft: 2 },
  unverifiedBadgeFeed: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0f0f0', borderWidth: 1, borderColor: '#e0e0e0', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 6, marginLeft: 6 },
  unverifiedTextFeed: { color: '#7f8c8d', fontSize: 9, fontWeight: '600', marginLeft: 2 },
  dotDivider: { fontSize: 14, color: '#6B7280', marginHorizontal: 6 },
  timestamp: { fontSize: 13, color: '#6B7280', fontWeight: '400' },
  handle: { fontSize: 13, color: '#6B7280', marginTop: 1 },
  categoryBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  categoryText: { fontSize: 12, fontWeight: '700' },
  bodyTouchable: { width: '100%' },
  contentContainer: { paddingHorizontal: 16, marginBottom: 12 },
  title: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 4 },
  content: { fontSize: 14.5, color: '#374151', lineHeight: 21 },
  postImage: { width: '100%', height: 260, marginBottom: 12 },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 4 },
  pillButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f4f6', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginRight: 10 },
  pillText: { marginLeft: 6, fontSize: 13, color: '#374151', fontWeight: '600' },
  activeLikePill: { backgroundColor: '#e0f2fe' },
  activeLikeText: { color: '#0088cc' },
  activeDislikePill: { backgroundColor: '#fee2e2' },
  activeDislikeText: { color: '#ef4444' }
});