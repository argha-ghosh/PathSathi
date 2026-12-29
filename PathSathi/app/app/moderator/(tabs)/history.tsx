import {
  EmptyState,
  ErrorState,
  formatActionLabel,
  formatDateTime,
  LoadingState,
} from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useModerationHistory } from '@/hooks/useModerationHistory';
import type { ModerationHistoryItem } from '@/types/moderation';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export default function ModerationHistoryScreen() {
  const {
    items,
    total,
    status,
    error,
    refreshing,
    loadingMore,
    loadMoreError,
    hasMore,
    refresh,
    loadMore,
  } = useModerationHistory();

  if (status === 'loading' && items.length === 0) {
    return <LoadingState message="Loading moderation history..." />;
  }

  if (status === 'error' && items.length === 0) {
    return (
      <ErrorState
        title="Could not load history"
        message={error ?? 'Please check your connection and try again.'}
        onRetry={refresh}
      />
    );
  }

  const renderItem = ({ item }: { item: ModerationHistoryItem }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>
          {formatActionLabel(item.action)}
        </Text>
        <View style={styles.typeBadge}>
          <Text style={styles.typeBadgeText}>{item.targetType}</Text>
        </View>
      </View>

      <Text style={styles.target}>{item.targetName}</Text>
      <Text style={styles.meta}>
        By {item.moderatorName} · {formatDateTime(item.createdAt)}
      </Text>
      {item.note ? <Text style={styles.note}>Note: {item.note}</Text> : null}
    </View>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={Colors.primary}
          colors={[Colors.primary]}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>Moderation History</Text>
          <Text style={styles.subtitle}>
            Recorded tutor and content moderation decisions.
          </Text>

          {error && (
            <View style={styles.bannerError} accessibilityLiveRegion="polite">
              <Text style={styles.bannerErrorText}>{error}</Text>
              <Pressable
                onPress={refresh}
                accessibilityRole="button"
                accessibilityLabel="Retry refreshing history"
              >
                <Text style={styles.bannerRetryText}>Retry</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.count}>
            Showing {items.length} of {total}{' '}
            {total === 1 ? 'record' : 'records'}
          </Text>
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="time-outline"
          title="No actions recorded"
          message="Approved, rejected, dismissed, removed, warned, and escalated actions will appear here."
        />
      }
      ListFooterComponent={
        items.length > 0 ? (
          <View style={styles.footer}>
            {loadMoreError && (
              <Text style={styles.loadMoreError} accessibilityLiveRegion="polite">
                {loadMoreError}
              </Text>
            )}
            {hasMore ? (
              <Pressable
                style={({ pressed }) => [
                  styles.loadMoreButton,
                  loadingMore && styles.disabled,
                  pressed && !loadingMore && styles.pressed,
                ]}
                onPress={loadMore}
                disabled={loadingMore}
                accessibilityRole="button"
                accessibilityLabel="Load more history records"
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={Colors.primary} />
                ) : (
                  <Text style={styles.loadMoreText}>Load More</Text>
                )}
              </Pressable>
            ) : (
              <Text style={styles.endText}>All records loaded.</Text>
            )}
          </View>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing['3xl'],
  },
  header: {
    marginBottom: Spacing.sm,
  },
  title: {
    fontSize: Typography['4xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.md,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  bannerError: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: Colors.errorSurface,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.base,
  },
  bannerErrorText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.error,
  },
  bannerRetryText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.primary,
  },
  count: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    ...Shadow.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardTitle: {
    flex: 1,
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  typeBadge: {
    backgroundColor: Colors.primarySurface,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  typeBadgeText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    color: Colors.primaryDark,
    textTransform: 'capitalize',
  },
  target: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
    marginTop: Spacing.xs,
  },
  meta: {
    fontSize: Typography.sm,
    color: Colors.textTertiary,
    marginTop: Spacing.xs,
  },
  note: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  footer: {
    alignItems: 'center',
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  loadMoreButton: {
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    minHeight: TouchTarget,
    minWidth: 160,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  loadMoreText: {
    color: Colors.primary,
    fontWeight: Typography.bold,
    fontSize: Typography.base,
  },
  loadMoreError: {
    color: Colors.error,
    fontSize: Typography.sm,
    textAlign: 'center',
  },
  endText: {
    color: Colors.textTertiary,
    fontSize: Typography.sm,
    marginTop: Spacing.xs,
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.78 },
});
