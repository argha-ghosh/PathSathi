// components/tutor/RecommendedList.tsx
// The "Recommended" side of the Tuition Board.
//
// States:
//   loading            → spinner
//   error              → message + Retry
//   no preferences     → "Set your preferences" button
//   nothing matches    → "No matching tuitions yet" + Edit Preferences
//   success            → PostCards with a match badge, Load more, pull to refresh
//
// Data comes from useRecommendations (useReducer); it refreshes every time
// the Board screen comes back into focus, e.g. after saving preferences or
// applying to a post.

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import {
    Colors,
    Radius,
    Spacing,
    TouchTarget,
    Typography,
} from '../../constants/theme';
import { useRecommendations } from '../../hooks/useRecommendations';
import type { RecommendedPost } from '../../types/tutor';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { MatchBadge, matchSummary } from './MatchBadge';
import { PostCard } from './PostCard';

function openPreferences() {
  router.push('/(tutor)/board/preferences');
}

export function RecommendedList() {
  const rec = useRecommendations();

  if (rec.status === 'loading') {
    return <LoadingState message="Finding tuitions for you…" />;
  }
  if (rec.status === 'error') {
    return <ErrorState message={rec.error ?? 'Failed to load recommendations.'} onRetry={rec.refetch} />;
  }
  if (!rec.hasPreferences) {
    return (
      <EmptyState
        icon="options-outline"
        title="Set your preferences"
        description="Tell us which subjects, classes, areas and salary you want, and we'll show the best-matching tuitions here."
        actionLabel="Set your preferences"
        onAction={openPreferences}
      />
    );
  }

  function renderItem({ item }: { item: RecommendedPost }) {
    return (
      <PostCard
        post={item}
        onPress={() => router.push(`/(tutor)/board/${item.id}` as never)}
        accessibilityExtra={matchSummary(item.matchScore, rec.maxScore)}
      >
        <MatchBadge score={item.matchScore} maxScore={rec.maxScore} matched={item.matched} />
      </PostCard>
    );
  }

  function renderFooter() {
    if (rec.loadMoreError) {
      return (
        <View style={styles.footerError}>
          <Text style={styles.footerErrorText}>{rec.loadMoreError}</Text>
          <TouchableOpacity
            onPress={rec.loadMore}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Retry loading more recommendations"
          >
            <Text style={styles.footerRetry}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (rec.loadingMore) {
      return (
        <View style={styles.footerLoading}>
          <ActivityIndicator size="small" color={Colors.primary} />
          <Text style={styles.footerLoadingText}>Loading more…</Text>
        </View>
      );
    }
    if (rec.allLoaded || rec.items.length === 0) return null;
    return (
      <TouchableOpacity
        style={styles.loadMoreButton}
        onPress={rec.loadMore}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Load more recommended tuitions"
      >
        <Text style={styles.loadMoreText}>Load more</Text>
        <Ionicons name="chevron-down" size={16} color={Colors.primary} />
      </TouchableOpacity>
    );
  }

  return (
    <FlatList
      data={rec.items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      contentContainerStyle={[
        styles.listContent,
        rec.items.length === 0 && styles.listContentEmpty,
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={rec.refreshing}
          onRefresh={rec.refetch}
          tintColor={Colors.primary}
          colors={[Colors.primary]}
        />
      }
      ListHeaderComponent={
        <View style={styles.headerRow}>
          <Text style={styles.headerText}>
            {rec.total > 0
              ? rec.total === 1
                ? '1 tuition matches your preferences'
                : `${rec.total} tuitions match your preferences`
              : 'Based on your preferences'}
          </Text>
          <TouchableOpacity
            style={styles.editButton}
            onPress={openPreferences}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Edit preferences"
          >
            <Ionicons name="options-outline" size={14} color={Colors.primary} />
            <Text style={styles.editButtonText}>Edit</Text>
          </TouchableOpacity>
        </View>
      }
      ListFooterComponent={renderFooter}
      ListEmptyComponent={
        <EmptyState
          icon="search-outline"
          title="No matching tuitions yet"
          description="No open tuition matches your subjects right now. Try adding more subjects, or check back later."
          actionLabel="Edit Preferences"
          onAction={openPreferences}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing['2xl'],
  },
  listContentEmpty: { flexGrow: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  headerText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.primarySurface,
  },
  editButtonText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
  loadMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
    minHeight: TouchTarget,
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
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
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
