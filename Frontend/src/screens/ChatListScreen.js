import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  FlatList, 
  TouchableOpacity, 
  StyleSheet, 
  Image, 
  SafeAreaView, 
  ActivityIndicator,
  RefreshControl,
  Platform,
  StatusBar
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import api from '../services/api'; 

export default function ChatListScreen() {
  const navigation = useNavigation();
  const isFocused = useIsFocused(); 
  
  const [followedUsers, setFollowedUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Track which chat is currently opening so we can show a loading spinner
  const [chatLoadingId, setChatLoadingId] = useState(null);

  const fetchFollowedUsers = async (showLoadingIndicator = true) => {
    if (showLoadingIndicator) setIsLoading(true);
    try {
      const response = await api.get('/user/following'); 
      const usersList = response.data.following || [];
      setFollowedUsers(usersList);
    } catch (error) {
      console.error("Error fetching followed users on frontend:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isFocused) {
      fetchFollowedUsers(true);
    }
  }, [isFocused]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchFollowedUsers(false);
  };

  // 🎯 THE FIX: Properly initialize the chat room before navigating
  const handleOpenChat = async (targetUser) => {
    setChatLoadingId(targetUser._id);
    try {
      // Create or fetch the conversation document in the database first
      const response = await api.post('/message/getOrCreate', {
        targetUserId: targetUser._id
      });

      // Navigate passing the FULL user object and the new conversation ID
      navigation.navigate('ChatScreen', {
        conversationId: response.data._id,
        targetUser: targetUser,
        targetUserId: targetUser._id
      });
    } catch (error) {
      console.error("Error starting conversation from feed:", error);
      alert("Could not open conversation. Please try again.");
    } finally {
      setChatLoadingId(null);
    }
  };

  const renderItem = ({ item }) => {
    const targetUser = item;
    const defaultPfp = `https://ui-avatars.com/api/?name=${encodeURIComponent(targetUser.name)}&background=0088cc&color=fff&size=150`;
    const isOpeningThisChat = chatLoadingId === targetUser._id;

    return (
      <TouchableOpacity 
        style={styles.chatRow} 
        onPress={() => handleOpenChat(targetUser)}
        disabled={chatLoadingId !== null} // Prevent multi-tapping
      >
        <Image 
          source={{ uri: targetUser.profileUrl || defaultPfp }} 
          style={styles.avatar} 
        />
        <View style={styles.textContainer}>
          <Text style={styles.name}>{targetUser.name}</Text>
          <Text style={styles.username} numberOfLines={1}>@{targetUser.userName}</Text>
        </View>
        
        {/* Show a loader if this specific chat is currently being initialized */}
        {isOpeningThisChat ? (
          <ActivityIndicator size="small" color="#0088cc" />
        ) : (
          <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Messages</Text>
      </View>
      
      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0088cc" />
        </View>
      ) : (
        <FlatList
          data={followedUsers}
          keyExtractor={(item) => item._id} 
          renderItem={renderItem}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} colors={["#0088cc"]} />
          }
          ListEmptyComponent={
            <View style={styles.centerContainer}>
              <Ionicons name="people-outline" size={48} color="#9CA3AF" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyText}>You aren't following anyone yet.</Text>
              <Text style={styles.emptySubText}>Follow users to start a conversation.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 },
  header: { paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  headerTitle: { fontSize: 24, fontWeight: '700', color: '#111827', letterSpacing: -0.5 },
  listContainer: { paddingVertical: 4 },
  chatRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#F9FAFB' },
  avatar: { width: 52, height: 52, borderRadius: 26, marginRight: 16, backgroundColor: '#E5E7EB' },
  textContainer: { flex: 1, justifyContent: 'center' },
  name: { fontSize: 16, fontWeight: '600', color: '#111827', marginBottom: 2 },
  username: { fontSize: 14, color: '#6B7280' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 100, paddingHorizontal: 40 },
  emptyText: { color: '#111827', fontSize: 16, fontWeight: '600', textAlign: 'center', marginBottom: 4 },
  emptySubText: { color: '#6B7280', fontSize: 14, textAlign: 'center' }
});