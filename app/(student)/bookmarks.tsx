// app/(student)/bookmarks.tsx — Saved / Bookmarked Tutors
import { router } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { TutorCard } from '../../components/TutorCard';
import { EmptyState } from '../../components/EmptyState';
import { useBookmarks } from '../../hooks/useBookmarks';
import { TUTORS_STORE } from '../../mocks/tutors';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';

export default function BookmarksScreen() {
  const { isBookmarked, toggleBookmark, bookmarkedIds } = useBookmarks();

  // Get full tutor objects for bookmarked IDs
  const savedTutors = useMemo(() => {
    const ids = bookmarkedIds();
    return TUTORS_STORE.filter((t) => ids.includes(t.id));
  }, [bookmarkedIds]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Saved Tutors</Text>
          <Text style={styles.headerCount}>{savedTutors.length} saved</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <FlatList
        data={savedTutors}
        keyExtractor={(t) => t.id}
        renderItem={({ item }) => (
          <TutorCard
            tutor={item}
            onPress={() => router.push(`/(student)/tutor/${item.id}`)}
            isBookmarked={isBookmarked(item.id)}
            onBookmark={() => toggleBookmark(item.id)}
          />
        )}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon="bookmark-outline"
            title="No saved tutors yet"
            subtitle="Tap the bookmark icon on any tutor card to save them here for quick access."
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.primary },
  backBtn: { width: 36, height: 36, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textInverse },
  headerCount: { fontSize: Typography.xs, color: Colors.primaryLight },
  list: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
});
