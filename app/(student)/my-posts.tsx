// app/(student)/my-posts.tsx — My Tuition Posts with Status Management
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
    Alert, FlatList, RefreshControl, StyleSheet, Text,
    TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { LoadingState } from '../../components/LoadingState';
import { StatusBadge } from '../../components/StatusBadge';
import { Colors, Radius, Shadow, Spacing, Typography } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { deletePost, getMyPosts } from '../../services/studentApi';
import type { TuitionPost } from '../../types';
import { formatDate, formatSalaryRange } from '../../utils/format';

type TabFilter = 'all' | 'open' | 'closed';

const TABS: { label: string; value: TabFilter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'Closed', value: 'closed' },
];

export default function MyPostsScreen() {
  const { user } = useAuth();
  const [posts, setPosts] = useState<TuitionPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [statusUpdating, setStatusUpdating] = useState<string | null>(null);

  const fetchPosts = useCallback(async (silent = false) => {
    if (!user) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const data = await getMyPosts(user.id);
      setPosts(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load posts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPosts(true);
  }, [fetchPosts]);

  // Filter by tab
  const displayedPosts = posts.filter((p) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'open') return p.status === 'open';
    if (activeTab === 'closed') return p.status === 'closed' || p.status === 'filled';
    return true;
  });

  function handleDeletePost(post: TuitionPost) {
    Alert.alert(
      'Delete Post',
      `Delete "${post.title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDelete(post.id),
        },
      ],
      { cancelable: true },
    );
  }

  async function confirmDelete(postId: string) {
    setStatusUpdating(postId);
    try {
      await deletePost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to delete post.');
    } finally {
      setStatusUpdating(null);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>My Tuition Posts</Text>
          <Text style={styles.headerCount}>{posts.length} post{posts.length !== 1 ? 's' : ''}</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(student)/create-post')} style={styles.iconBtn}>
          <Ionicons name="add" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
      </View>

      {/* Status Tabs */}
      <View style={styles.tabs}>
        {TABS.map((tab) => {
          const count = tab.value === 'all'
            ? posts.length
            : posts.filter((p) =>
                tab.value === 'open' ? p.status === 'open'
                : p.status === 'closed' || p.status === 'filled',
              ).length;
          const active = activeTab === tab.value;
          return (
            <TouchableOpacity
              key={tab.value}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setActiveTab(tab.value)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
              <View style={[styles.tabCount, active && styles.tabCountActive]}>
                <Text style={[styles.tabCountText, active && styles.tabCountTextActive]}>
                  {count}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? <LoadingState message="Loading your posts..." />
        : error ? <ErrorState message={error} onRetry={() => fetchPosts()} />
        : (
          <FlatList
            data={displayedPosts}
            keyExtractor={(p) => p.id}
            renderItem={({ item }) => (
              <PostCard
                post={item}
                onViewApplicants={() => router.push(`/(student)/applicants/${item.id}`)}
                onDelete={() => handleDeletePost(item)}
                statusUpdating={statusUpdating === item.id}
              />
            )}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[Colors.primary]}
                tintColor={Colors.primary}
              />
            }
            ListEmptyComponent={
              <EmptyState
                icon="documents-outline"
                title={activeTab === 'all' ? 'No posts yet' : `No ${activeTab} posts`}
                subtitle={
                  activeTab === 'all'
                    ? 'Tap the + button to create your first tuition request.'
                    : `You have no ${activeTab} posts at the moment.`
                }
              />
            }
          />
        )
      }
    </SafeAreaView>
  );
}

function PostCard({
  post, onViewApplicants, onDelete, statusUpdating,
}: {
  post: TuitionPost;
  onViewApplicants: () => void;
  onDelete: () => void;
  statusUpdating: boolean;
}) {
  return (
    <View style={pcStyles.card}>
      <View style={pcStyles.topRow}>
        <View style={pcStyles.subjectBadge}>
          <Text style={pcStyles.subjectText}>{post.subject}</Text>
        </View>
        <StatusBadge status={post.status} />
      </View>

      <Text style={pcStyles.title} numberOfLines={2}>{post.title}</Text>

      <View style={pcStyles.metaRow}>
        <MetaChip icon="school-outline"   label={post.classLevel} />
        <MetaChip icon="location-outline" label={post.area} />
        <MetaChip icon="calendar-outline" label={`${post.daysPerWeek} days/wk`} />
        <MetaChip icon="laptop-outline"   label={post.teachingMethod} />
      </View>

      <Text style={pcStyles.salary}>{formatSalaryRange(post.minSalary, post.maxSalary)}</Text>

      <View style={pcStyles.footer}>
        <View style={pcStyles.dateRow}>
          <Ionicons name="time-outline" size={12} color={Colors.textTertiary} />
          <Text style={pcStyles.date}>Posted {formatDate(post.createdAt)}</Text>
        </View>

        <View style={pcStyles.actions}>
          {/* Delete button */}
          <TouchableOpacity
            style={pcStyles.deleteBtn}
            onPress={onDelete}
            disabled={statusUpdating}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={13} color={Colors.rejected} />
            <Text style={pcStyles.deleteBtnText}>
              {statusUpdating ? '...' : 'Delete'}
            </Text>
          </TouchableOpacity>

          {/* View Applicants */}
          <TouchableOpacity style={pcStyles.applicantsBtn} onPress={onViewApplicants} activeOpacity={0.8}>
            <Text style={pcStyles.applicantsBtnText}>Applicants</Text>
            <View style={pcStyles.countBadge}>
              <Text style={pcStyles.countText}>{post.applicantCount}</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function MetaChip({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={pcStyles.chip}>
      <Ionicons name={icon} size={11} color={Colors.textTertiary} />
      <Text style={pcStyles.chipText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.primary },
  iconBtn: { width: 36, height: 36, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textInverse },
  headerCount: { fontSize: Typography.xs, color: Colors.primaryLight },
  tabs: { flexDirection: 'row', backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.divider, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, gap: Spacing.sm },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 7, borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.border },
  tabActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabText: { fontSize: Typography.sm, fontWeight: Typography.medium, color: Colors.textSecondary },
  tabTextActive: { color: Colors.textInverse, fontWeight: Typography.semiBold },
  tabCount: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  tabCountActive: { backgroundColor: 'rgba(255,255,255,0.25)' },
  tabCountText: { fontSize: 10, fontWeight: Typography.bold, color: Colors.textSecondary },
  tabCountTextActive: { color: Colors.textInverse },
  list: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
});

const pcStyles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.md, gap: Spacing.sm, ...Shadow.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subjectBadge: { backgroundColor: Colors.primarySurface, paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.full },
  subjectText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.primary },
  title: { fontSize: Typography.md, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: Colors.background, paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full },
  chipText: { fontSize: Typography.xs, color: Colors.textSecondary },
  salary: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.primary },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.divider },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  date: { fontSize: Typography.xs, color: Colors.textTertiary },
  actions: { flexDirection: 'row', gap: Spacing.xs },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.rejectedBorder, backgroundColor: Colors.rejectedSurface },
  deleteBtnText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.rejected },
  applicantsBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.lg },
  applicantsBtnText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.textInverse },
  countBadge: { width: 18, height: 18, borderRadius: 9, backgroundColor: Colors.textInverse, alignItems: 'center', justifyContent: 'center' },
  countText: { fontSize: 10, fontWeight: Typography.bold, color: Colors.primary },
});
