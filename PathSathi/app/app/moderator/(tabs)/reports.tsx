import {
  EmptyState,
  ErrorState,
  formatDateTime,
  formatStatusLabel,
  LoadingState,
} from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useReports } from '@/context/reports';
import type { ModerationReport, ReportTargetType } from '@/types/moderation';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Filter = 'Open' | 'Processed' | 'Escalated' | 'All';
type TargetFilter = 'all' | ReportTargetType;

const FILTERS: Filter[] = ['Open', 'Processed', 'Escalated', 'All'];
const TARGET_FILTERS: { key: TargetFilter; label: string }[] = [
  { key: 'all', label: 'All Targets' },
  { key: 'post', label: 'Posts' },
  { key: 'user', label: 'Users' },
];

function getStatusColors(status: ModerationReport['status']) {
  switch (status) {
    case 'open':
      return {
        bg: Colors.pendingSurface,
        border: Colors.pendingBorder,
        text: Colors.pending,
      };
    case 'actioned':
      return {
        bg: Colors.acceptedSurface,
        border: Colors.acceptedBorder,
        text: Colors.accepted,
      };
    case 'escalated':
      return {
        bg: Colors.errorSurface,
        border: Colors.rejectedBorder,
        text: Colors.error,
      };
    default:
      return {
        bg: Colors.withdrawnSurface,
        border: Colors.withdrawnBorder,
        text: Colors.withdrawn,
      };
  }
}

export default function ReportsScreen() {
  const { reports, status, error, refreshing, refreshReports } = useReports();
  const router = useRouter();
  const { filter: requestedFilter } =
    useLocalSearchParams<{ filter?: string }>();

  const [filter, setFilter] = useState<Filter>('Open');
  const [targetFilter, setTargetFilter] = useState<TargetFilter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (requestedFilter && FILTERS.includes(requestedFilter as Filter)) {
      setFilter(requestedFilter as Filter);
    }
  }, [requestedFilter]);

  useFocusEffect(
    useCallback(() => {
      void refreshReports(
        targetFilter === 'all' ? undefined : { targetType: targetFilter },
      );
    }, [refreshReports, targetFilter]),
  );

  const visibleReports = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reports.filter((report) => {
      const matchesStatus =
        filter === 'All' ||
        (filter === 'Open' && report.status === 'open') ||
        (filter === 'Processed' && report.status !== 'open') ||
        (filter === 'Escalated' && report.status === 'escalated');

      const matchesTarget =
        targetFilter === 'all' || report.targetType === targetFilter;

      const haystack = [
        report.reason,
        report.details,
        report.reporterName,
        report.postTitle ?? '',
        report.targetUserName ?? '',
      ]
        .join(' ')
        .toLowerCase();

      const matchesSearch = !term || haystack.includes(term);
      return matchesStatus && matchesTarget && matchesSearch;
    });
  }, [reports, filter, targetFilter, search]);

  if (status === 'loading' && reports.length === 0) {
    return <LoadingState message="Loading reports..." />;
  }

  if (status === 'error' && reports.length === 0) {
    return (
      <ErrorState
        title="Could not load reports"
        message={error ?? 'Please check your connection and try again.'}
        onRetry={() =>
          void refreshReports(
            targetFilter === 'all' ? undefined : { targetType: targetFilter },
          )
        }
      />
    );
  }

  const renderReport = ({ item }: { item: ModerationReport }) => {
    const badge = getStatusColors(item.status);
    const subjectLabel =
      item.targetType === 'post'
        ? item.targetMissing
          ? 'Deleted post'
          : item.postTitle ?? 'Untitled post'
        : item.targetMissing
          ? 'Deleted user'
          : item.targetUserName ?? 'Unknown user';

    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        onPress={() =>
          router.push({
            pathname: '/moderator/reports/[id]',
            params: { id: item.id },
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`View report: ${item.reason}`}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.name}>{item.reason}</Text>
          <View
            style={[
              styles.statusBadge,
              { backgroundColor: badge.bg, borderColor: badge.border },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: badge.text }]}>
              {formatStatusLabel(item.status)}
            </Text>
          </View>
        </View>

        <Text style={styles.target}>
          {item.targetType === 'post' ? 'Post' : 'User'}: {subjectLabel}
        </Text>
        {item.targetMissing && (
          <Text style={styles.missingText}>Target no longer exists</Text>
        )}
        <Text style={styles.info}>Reported by: {item.reporterName}</Text>
        <Text style={styles.meta}>{formatDateTime(item.createdAt)}</Text>
        <Text style={styles.review}>View Report</Text>
      </Pressable>
    );
  };

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={visibleReports}
      keyExtractor={(item) => item.id}
      renderItem={renderReport}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() =>
            void refreshReports(
              targetFilter === 'all' ? undefined : { targetType: targetFilter },
            )
          }
          tintColor={Colors.primary}
          colors={[Colors.primary]}
        />
      }
      ListHeaderComponent={
        <View>
          <Text style={styles.title}>Reported Content</Text>
          <Text style={styles.subtitle}>
            Review reports submitted by users
          </Text>

          {error && (
            <View style={styles.bannerError} accessibilityLiveRegion="polite">
              <Text style={styles.bannerErrorText}>{error}</Text>
              <Pressable
                onPress={() =>
                  void refreshReports(
                    targetFilter === 'all'
                      ? undefined
                      : { targetType: targetFilter },
                  )
                }
                accessibilityRole="button"
                accessibilityLabel="Retry refreshing reports"
              >
                <Text style={styles.bannerRetryText}>Retry</Text>
              </Pressable>
            </View>
          )}

          <TextInput
            style={styles.search}
            placeholder="Search reason, reporter or target"
            placeholderTextColor={Colors.textTertiary}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search reports"
          />

          <View style={styles.filters}>
            {FILTERS.map((item) => (
              <Pressable
                key={item}
                style={[styles.filter, filter === item && styles.activeFilter]}
                onPress={() => setFilter(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === item }}
                accessibilityLabel={`Filter reports by status ${item}`}
              >
                <Text
                  style={[
                    styles.filterText,
                    filter === item && styles.activeText,
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.filters}>
            {TARGET_FILTERS.map((item) => (
              <Pressable
                key={item.key}
                style={[
                  styles.filter,
                  targetFilter === item.key && styles.activeSecondaryFilter,
                ]}
                onPress={() => setTargetFilter(item.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: targetFilter === item.key }}
                accessibilityLabel={`Filter reports by ${item.label}`}
              >
                <Text
                  style={[
                    styles.filterText,
                    targetFilter === item.key && styles.activeSecondaryText,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.count}>
            {visibleReports.length}{' '}
            {visibleReports.length === 1 ? 'report' : 'reports'}
          </Text>
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="flag-outline"
          title="No reports found"
          message="No reports match the current filters."
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: Spacing['3xl'] },
  title: {
    fontSize: Typography['4xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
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
  search: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.base,
    minHeight: TouchTarget,
    color: Colors.textPrimary,
    fontSize: Typography.base,
    marginBottom: Spacing.base,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  filter: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    minHeight: TouchTarget,
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
  },
  activeFilter: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  activeSecondaryFilter: {
    backgroundColor: Colors.primarySurface,
    borderColor: Colors.primary,
  },
  filterText: {
    color: Colors.textSecondary,
    fontWeight: Typography.semiBold,
    fontSize: Typography.base,
  },
  activeText: { color: Colors.textInverse },
  activeSecondaryText: { color: Colors.primaryDark },
  count: {
    color: Colors.textSecondary,
    fontWeight: Typography.semiBold,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  pressed: { opacity: 0.78 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusBadgeText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
  },
  target: {
    color: Colors.textPrimary,
    fontWeight: Typography.medium,
    marginTop: Spacing.sm,
    fontSize: Typography.base,
  },
  missingText: {
    color: Colors.warning,
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    marginTop: Spacing.xs,
  },
  info: { color: Colors.textSecondary, marginTop: Spacing.xs, fontSize: Typography.base },
  meta: { color: Colors.textTertiary, marginTop: Spacing.xs, fontSize: Typography.sm },
  review: {
    color: Colors.primary,
    fontWeight: Typography.bold,
    marginTop: Spacing.base,
  },
});
