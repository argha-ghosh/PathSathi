// app/(student)/index.tsx — Dashboard + Tutor List + Pagination + Bookmarks
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { TutorCard } from '../../components/TutorCard';
import { TutorFilterSheet } from '../../components/TutorFilterSheet';
import { LoadingState } from '../../components/LoadingState';
import { ErrorState } from '../../components/ErrorState';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useBookmarks } from '../../hooks/useBookmarks';
import { getTutors } from '../../services/studentApi';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '../../constants/theme';
import type { TutorFilters, TutorProfile } from '../../types';
import { SUBJECTS } from '../../mocks/options';

const PAGE_SIZE = 4; // tutors per page

const SUBJECT_ICONS: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  'Math': 'calculator-outline',
  'Physics': 'planet-outline',
  'Chemistry': 'flask-outline',
  'Biology': 'leaf-outline',
  'English': 'book-outline',
  'ICT': 'laptop-outline',
  'Accounting': 'bar-chart-outline',
  'Bangla': 'language-outline',
  'Higher Math': 'trending-up-outline',
};

type SortOption = 'default' | 'salary_asc' | 'salary_desc' | 'rating_desc';

const SORT_LABELS: Record<SortOption, string> = {
  default: 'Default',
  salary_asc: 'Salary ↑',
  salary_desc: 'Salary ↓',
  rating_desc: 'Top Rated',
};

export default function StudentDashboard() {
  const { user, logout } = useAuth();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  // All tutors from API
  const [allTutors, setAllTutors] = useState<TutorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search / filter / sort
  const [search, setSearch] = useState('');
  const [filterVisible, setFilterVisible] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Omit<TutorFilters, 'search'>>({});
  const [subjectShortcut, setSubjectShortcut] = useState<string | undefined>(undefined);
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [sortMenuVisible, setSortMenuVisible] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const listRef = useRef<FlatList<TutorProfile>>(null);

  // ── Fetch all tutors from API ────────────────────────────────
  const fetchTutors = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    setPage(1); // reset page on refetch
    try {
      const data = await getTutors({ search: '', ...activeFilters });
      setAllTutors(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load tutors.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeFilters]);

  useEffect(() => { fetchTutors(); }, [fetchTutors]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTutors(true);
  }, [fetchTutors]);

  // ── Derived: search + shortcut + sort (client-side) ─────────
  const filteredAndSorted = useMemo(() => {
    let results = allTutors;

    // Search filter
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      results = results.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.subjects.some((s) => s.toLowerCase().includes(q)) ||
          t.university.toLowerCase().includes(q),
      );
    }

    // Subject shortcut
    if (subjectShortcut) {
      results = results.filter((t) => t.subjects.includes(subjectShortcut));
    }

    // Sort
    const sorted = [...results];
    switch (sortBy) {
      case 'salary_asc':  sorted.sort((a, b) => a.expectedSalary - b.expectedSalary); break;
      case 'salary_desc': sorted.sort((a, b) => b.expectedSalary - a.expectedSalary); break;
      case 'rating_desc': sorted.sort((a, b) => b.rating - a.rating); break;
    }
    return sorted;
  }, [allTutors, search, subjectShortcut, sortBy]);

  // ── Pagination: slice filteredAndSorted into pages ───────────
  const paginatedTutors = useMemo(
    () => filteredAndSorted.slice(0, page * PAGE_SIZE),
    [filteredAndSorted, page],
  );

  const hasMore = paginatedTutors.length < filteredAndSorted.length;

  function loadNextPage() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    // Simulate async page load
    setTimeout(() => {
      setPage((p) => p + 1);
      setLoadingMore(false);
    }, 500);
  }

  // Reset page when filters/search/sort change
  useEffect(() => { setPage(1); }, [search, subjectShortcut, sortBy, activeFilters]);

  const activeFilterCount = Object.values(activeFilters).filter(Boolean).length;

  async function handleLogout() {
    await logout();
    router.replace('/(auth)/login');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>

      {/* ── Top bar ── */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0]} 👋</Text>
          <Text style={styles.subtitle}>Find the right tutor for your journey</Text>
        </View>
        <TouchableOpacity onPress={handleLogout} style={styles.iconBtn}>
          <Ionicons name="log-out-outline" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
      </View>

      {/* ── Action cards ── */}
      <View style={styles.actionRow}>
        <Pressable style={styles.actionCard} onPress={() => router.push('/(student)/create-post')}>
          <Ionicons name="add-circle-outline" size={24} color={Colors.textInverse} />
          <Text style={styles.actionText}>Post Tuition{'\n'}Request</Text>
        </Pressable>
        <Pressable style={styles.actionCard} onPress={() => router.push('/(student)/my-posts')}>
          <Ionicons name="documents-outline" size={24} color={Colors.textInverse} />
          <Text style={styles.actionText}>My Tuition{'\n'}Posts</Text>
        </Pressable>
        <Pressable style={styles.actionCard} onPress={() => router.push('/(student)/bookmarks')}>
          <Ionicons name="bookmark-outline" size={24} color={Colors.textInverse} />
          <Text style={styles.actionText}>Saved{'\n'}Tutors</Text>
        </Pressable>
        <Pressable style={styles.actionCard} onPress={() => router.push('/(student)/profile')}>
          <Ionicons name="person-circle-outline" size={24} color={Colors.textInverse} />
          <Text style={styles.actionText}>My{'\n'}Profile</Text>
        </Pressable>
      </View>

      {/* ── Search + Filter + Sort ── */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={Colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search tutors, subjects..."
            placeholderTextColor={Colors.textTertiary}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
        </View>

        {/* Sort button */}
        <TouchableOpacity
          style={[styles.iconCircle, sortBy !== 'default' && styles.iconCircleActive]}
          onPress={() => setSortMenuVisible((v) => !v)}
          activeOpacity={0.8}
        >
          <Ionicons name="swap-vertical-outline" size={18} color={sortBy !== 'default' ? Colors.textInverse : Colors.textPrimary} />
        </TouchableOpacity>

        {/* Filter button */}
        <TouchableOpacity
          style={[styles.iconCircle, activeFilterCount > 0 && styles.iconCircleActive]}
          onPress={() => setFilterVisible(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="options-outline" size={18} color={activeFilterCount > 0 ? Colors.textInverse : Colors.textPrimary} />
          {activeFilterCount > 0 && <Text style={styles.filterBadge}>{activeFilterCount}</Text>}
        </TouchableOpacity>
      </View>

      {/* ── Sort dropdown ── */}
      {sortMenuVisible && (
        <View style={styles.sortMenu}>
          {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[styles.sortItem, sortBy === opt && styles.sortItemActive]}
              onPress={() => { setSortBy(opt); setSortMenuVisible(false); }}
              activeOpacity={0.8}
            >
              <Text style={[styles.sortItemText, sortBy === opt && styles.sortItemTextActive]}>
                {SORT_LABELS[opt]}
              </Text>
              {sortBy === opt && <Ionicons name="checkmark" size={16} color={Colors.primary} />}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ── Subject shortcuts ── */}
      <View style={styles.shortcutWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shortcuts}>
          <TouchableOpacity
            style={[styles.shortcut, !subjectShortcut && styles.shortcutActive]}
            onPress={() => setSubjectShortcut(undefined)}
          >
            <Text style={[styles.shortcutText, !subjectShortcut && styles.shortcutTextActive]}>All</Text>
          </TouchableOpacity>
          {SUBJECTS.map((s) => {
            const active = subjectShortcut === s;
            return (
              <TouchableOpacity
                key={s}
                style={[styles.shortcut, active && styles.shortcutActive]}
                onPress={() => setSubjectShortcut(active ? undefined : s)}
              >
                <Ionicons name={SUBJECT_ICONS[s] ?? 'book-outline'} size={14} color={active ? Colors.textInverse : Colors.primary} />
                <Text style={[styles.shortcutText, active && styles.shortcutTextActive]}>{s}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── List header ── */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          {subjectShortcut ? `${subjectShortcut} Tutors` : 'Available Tutors'}
        </Text>
        <Text style={styles.listCount}>
          {paginatedTutors.length}/{filteredAndSorted.length}
        </Text>
      </View>

      {/* ── Tutor FlatList ── */}
      {loading ? (
        <LoadingState message="Finding tutors..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => fetchTutors()} />
      ) : (
        <FlatList
          ref={listRef}
          data={paginatedTutors}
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
          // ── Pull-to-refresh ──
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[Colors.primary]}
              tintColor={Colors.primary}
            />
          }
          // ── Infinite scroll ──
          onEndReached={loadNextPage}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.loadingMore}>
                <ActivityIndicator color={Colors.primary} size="small" />
                <Text style={styles.loadingMoreText}>Loading more tutors...</Text>
              </View>
            ) : hasMore ? (
              <TouchableOpacity style={styles.loadMoreBtn} onPress={loadNextPage} activeOpacity={0.8}>
                <Text style={styles.loadMoreBtnText}>Load More</Text>
                <Ionicons name="chevron-down" size={16} color={Colors.primary} />
              </TouchableOpacity>
            ) : paginatedTutors.length > 0 ? (
              <Text style={styles.endText}>— All {filteredAndSorted.length} tutors shown —</Text>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              icon="person-outline"
              title="No tutors found"
              subtitle="Try adjusting your search or clearing filters."
            />
          }
        />
      )}

      {/* ── Filter sheet ── */}
      <TutorFilterSheet
        visible={filterVisible}
        filters={{ search, ...activeFilters }}
        onApply={(f) => setActiveFilters(f)}
        onClose={() => setFilterVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, paddingBottom: Spacing.md, backgroundColor: Colors.primary },
  greeting: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textInverse },
  subtitle: { fontSize: Typography.sm, color: Colors.primaryLight, marginTop: 2 },
  iconBtn: { width: 36, height: 36, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: Spacing.xs, padding: Spacing.sm, backgroundColor: Colors.primary, paddingTop: 0 },
  actionCard: { flex: 1, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: Radius.lg, padding: Spacing.sm, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  actionText: { fontSize: 10, fontWeight: Typography.semiBold, color: Colors.textInverse, textAlign: 'center', lineHeight: 14 },
  searchRow: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.background },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.background, borderRadius: Radius.lg, paddingHorizontal: Spacing.md, height: TouchTarget, borderWidth: 1, borderColor: Colors.border },
  searchInput: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary },
  iconCircle: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg, backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border },
  iconCircleActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterBadge: { position: 'absolute', top: 6, right: 6, width: 14, height: 14, borderRadius: 7, backgroundColor: Colors.error, fontSize: 9, color: Colors.textInverse, textAlign: 'center', fontWeight: Typography.bold },
  // Sort menu
  sortMenu: { position: 'absolute', top: 240, right: Spacing.base, backgroundColor: Colors.surface, borderRadius: Radius.xl, borderWidth: 1, borderColor: Colors.border, zIndex: 999, minWidth: 160, overflow: 'hidden', elevation: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 },
  sortItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  sortItemActive: { backgroundColor: Colors.primarySurface },
  sortItemText: { fontSize: Typography.base, color: Colors.textSecondary },
  sortItemTextActive: { color: Colors.primary, fontWeight: Typography.semiBold },
  // Shortcuts
  shortcutWrapper: { backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  shortcuts: { paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, gap: Spacing.xs },
  shortcut: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface },
  shortcutActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  shortcutText: { fontSize: Typography.xs, fontWeight: Typography.medium, color: Colors.textSecondary },
  shortcutTextActive: { color: Colors.textInverse, fontWeight: Typography.semiBold },
  // List
  listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, paddingTop: Spacing.md, paddingBottom: Spacing.sm },
  listTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  listCount: { fontSize: Typography.sm, color: Colors.textTertiary },
  list: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['3xl'] },
  // Pagination
  loadingMore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: Spacing.base },
  loadingMoreText: { fontSize: Typography.sm, color: Colors.textTertiary },
  loadMoreBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.divider, marginTop: Spacing.sm },
  loadMoreBtnText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.primary },
  endText: { textAlign: 'center', paddingVertical: Spacing.md, fontSize: Typography.sm, color: Colors.textTertiary },
});
