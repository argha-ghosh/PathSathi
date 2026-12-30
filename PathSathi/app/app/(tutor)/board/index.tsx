import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AnnouncementBanner from '../../../components/AnnouncementBanner';
import { EmptyState } from '../../../components/tutor/EmptyState';
import { ErrorState } from '../../../components/tutor/ErrorState';
import { FilterChips } from '../../../components/tutor/FilterChips';
import { FilterSheet } from '../../../components/tutor/FilterSheet';
import { LoadingState } from '../../../components/tutor/LoadingState';
import { PostCard } from '../../../components/tutor/PostCard';
import { RecommendedList } from '../../../components/tutor/RecommendedList';
import { SegmentedTabs } from '../../../components/tutor/SegmentedTabs';
import type { Tab } from '../../../components/tutor/SegmentedTabs';
import { useTuitionPosts } from '../../../hooks/useTuitionPosts';

import {
    Colors,
    Radius,
    Spacing,
    TouchTarget,
    Typography,
} from '../../../constants/theme';
import type { PostFilters, TuitionPost } from '../../../types/tutor';

// Board / Recommended switch at the top of this screen (not a new bottom tab).
type BoardView = 'board' | 'recommended';
const VIEW_TABS: Tab<BoardView>[] = [
  { key: 'board',       label: 'Board' },
  { key: 'recommended', label: 'Recommended' },
];

export default function BoardScreen() {
  const [view, setView] = useState<BoardView>('board');

  const {
    data,
    loading,
    error,
    loadingMore,
    loadMoreError,
    allLoaded,
    filters,
    searchText,
    setSearch,
    setFilter,
    clearFilters,
    refetch,
    loadMore,
    hasActiveFilters,
  } = useTuitionPosts();

  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  function handleApplyFilters(sheetFilters: Omit<PostFilters, 'search'>) {
    if (sheetFilters.subject    !== filters.subject)    setFilter('subject',    sheetFilters.subject);
    if (sheetFilters.classLevel !== filters.classLevel) setFilter('classLevel', sheetFilters.classLevel);
    if (sheetFilters.area       !== filters.area)       setFilter('area',       sheetFilters.area);
    if (sheetFilters.minSalary  !== filters.minSalary)  setFilter('minSalary',  sheetFilters.minSalary);
    if (sheetFilters.maxSalary  !== filters.maxSalary)  setFilter('maxSalary',  sheetFilters.maxSalary);
  }

  function handleRemoveChip(key: keyof PostFilters) {
    if (key === 'search') setSearch('');
    else setFilter(key, undefined);
  }

  const filterBadgeCount = [
    filters.subject,
    filters.classLevel,
    filters.area,
    filters.minSalary,
    filters.maxSalary,
  ].filter((v) => v !== undefined).length;

  function renderPost({ item }: { item: TuitionPost }) {
    return (
      <PostCard
        post={item}
        onPress={() => router.push(`/(tutor)/board/${item.id}` as never)}
      />
    );
  }

  // Load More footer — rendered inside the FlatList so it scrolls with the list
  function renderFooter() {
    if (loading) return null;

    // Load-more error: show inline error with a Retry link
    if (loadMoreError) {
      return (
        <View style={styles.footerError}>
          <Text style={styles.footerErrorText}>{loadMoreError}</Text>
          <TouchableOpacity
            onPress={loadMore}
            accessibilityLabel="Retry loading more posts"
            accessibilityRole="button"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.footerRetry}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // Still loading more — spinner
    if (loadingMore) {
      return (
        <View style={styles.footerLoading}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.footerLoadingText}>Loading more…</Text>
        </View>
      );
    }

    // All loaded — nothing to show
    if (allLoaded) return null;

    // Load More button — only shown when there are more posts to fetch
    if (data.length > 0) {
      return (
        <TouchableOpacity
          style={styles.loadMoreButton}
          onPress={loadMore}
          activeOpacity={0.8}
          accessibilityLabel="Load more tuition posts"
          accessibilityRole="button"
        >
          <Text style={styles.loadMoreText}>Load more</Text>
          <Ionicons name="chevron-down" size={16} color={Colors.primary} />
        </TouchableOpacity>
      );
    }

    return null;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Tuition Board</Text>
        <Text style={styles.headerSub}>Find your next student</Text>
        <View style={styles.viewSwitch}>
          <SegmentedTabs tabs={VIEW_TABS} activeTab={view} onTabChange={setView} />
        </View>
      </View>

      <AnnouncementBanner />

      {view === 'recommended' ? (
        // Recommended keeps its own state; the Board list below keeps its
        // search and filters while hidden.
        <RecommendedList />
      ) : (
      <>
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={Colors.textTertiary} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchText}
            onChangeText={setSearch}
            placeholder="Search by title, subject, area…"
            placeholderTextColor={Colors.textTertiary}
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
            accessibilityLabel="Search tuition posts"
          />
          {searchText.length > 0 ? (
            <TouchableOpacity
              onPress={() => setSearch('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear search"
              accessibilityRole="button"
            >
              <Ionicons name="close-circle" size={16} color={Colors.textTertiary} />
            </TouchableOpacity>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.filterButton, filterBadgeCount > 0 && styles.filterButtonActive]}
          onPress={() => setFilterSheetVisible(true)}
          activeOpacity={0.8}
          accessibilityLabel={`Open filters${filterBadgeCount > 0 ? `, ${filterBadgeCount} active` : ''}`}
          accessibilityRole="button"
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={filterBadgeCount > 0 ? Colors.primary : Colors.textSecondary}
          />
          {filterBadgeCount > 0 ? (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{filterBadgeCount}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      {hasActiveFilters ? (
        <View style={styles.chipsRow}>
          <FilterChips filters={filters} onRemove={handleRemoveChip} onClearAll={clearFilters} />
        </View>
      ) : null}

      {loading && !refreshing ? (
        <LoadingState message="Loading tuition posts…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          renderItem={renderPost}
          contentContainerStyle={[
            styles.listContent,
            data.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          ListFooterComponent={renderFooter}
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title="No tuition posts found"
              description={
                hasActiveFilters
                  ? 'No tuition matches your filters. Try adjusting or clearing them.'
                  : 'There are no open tuition posts right now. Check back later.'
              }
              actionLabel={hasActiveFilters ? 'Clear filters' : undefined}
              onAction={hasActiveFilters ? clearFilters : undefined}
            />
          }
        />
      )}
      </>
      )}

      <FilterSheet
        visible={filterSheetVisible}
        filters={filters}
        onApply={handleApplyFilters}
        onClose={() => setFilterSheetVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerTitle: {
    fontSize: Typography['3xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  viewSwitch: {
    marginTop: Spacing.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.sm,
    height: TouchTarget - 4,
    gap: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchIcon: { marginLeft: 2 },
  searchInput: {
    flex: 1,
    fontSize: Typography.base,
    color: Colors.textPrimary,
    height: '100%',
  },
  filterButton: {
    width: TouchTarget,
    height: TouchTarget - 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterButtonActive: {
    backgroundColor: Colors.primarySurface,
    borderColor: Colors.primaryLight,
  },
  filterBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadgeText: {
    fontSize: 9,
    fontWeight: Typography.bold,
    color: Colors.textInverse,
  },
  chipsRow: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  listContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    paddingBottom: Spacing['2xl'],
  },
  listContentEmpty: { flex: 1 },
  // Load More footer styles
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.primarySurface,
  },
  loadMoreText: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
  footerLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.lg,
  },
  footerLoadingText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  footerError: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.xl,
    borderRadius: Radius.lg,
    backgroundColor: Colors.errorSurface,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
  },
  footerErrorText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.error,
  },
  footerRetry: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
});
