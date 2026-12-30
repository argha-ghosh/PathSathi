// app/(student)/reports.tsx
// My Reports screen — GET /api/reports/mine, newest first.
// Also used by tutors (Profile → My Reports) for the posts they reported.
// Shows status badges: Open (amber), Actioned (green), Dismissed (slate),
// Escalated (indigo). Pull-to-refresh supported.

import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useMyReports } from '../../hooks/useMyReports';
import type { Report, ReportStatus } from '../../types/student';
import {
  Colors, Radius, Shadow, Spacing, Typography,
} from '../../constants/theme';
import { timeAgo } from '../../utils/format';

// Human-readable labels for the reason codes.
const REASON_LABELS: Record<string, string> = {
  fake_profile:           'Fake Profile',
  scam_or_advance_fee:    'Scam / Advance Fee',
  inappropriate_content:  'Inappropriate Content',
  other:                  'Other',
};

const STATUS_STYLES: Record<ReportStatus, { bg: string; text: string; border: string; label: string }> = {
  open:       { bg: Colors.pendingSurface,   text: Colors.pending,        border: Colors.pendingBorder,   label: 'Open' },
  actioned:   { bg: Colors.acceptedSurface,  text: Colors.accepted,       border: Colors.acceptedBorder,  label: 'Actioned' },
  dismissed:  { bg: Colors.withdrawnSurface, text: Colors.withdrawn,      border: Colors.withdrawnBorder, label: 'Dismissed' },
  escalated:  { bg: Colors.primarySurface,   text: Colors.primary,        border: Colors.primaryLight,    label: 'Escalated' },
};

export default function MyReportsScreen() {
  const { status, reports, error, refreshing, refetch } = useMyReports();
  const [manualRefreshing, setManualRefreshing] = useState(false);

  async function handleRefresh() {
    setManualRefreshing(true);
    refetch();
    setTimeout(() => setManualRefreshing(false), 600);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>My Reports</Text>
        <Text style={styles.count}>{reports.length} report{reports.length !== 1 ? 's' : ''}</Text>
      </View>

      {status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : status === 'error' ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={refetch}
            accessibilityRole="button" accessibilityLabel="Retry loading reports">
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : reports.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="flag-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyTitle}>No reports yet</Text>
          <Text style={styles.emptySub}>
            {"You haven't reported anything. Your reports and their status appear here."}
          </Text>
        </View>
      ) : (
        <FlatList
          data={reports}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ReportCard report={item} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing || manualRefreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

function ReportCard({ report }: { report: Report }) {
  const sc = STATUS_STYLES[report.status] ?? STATUS_STYLES.open;

  return (
    <View style={cardStyles.card}>
      <View style={cardStyles.topRow}>
        <View style={cardStyles.iconWrap}>
          <Ionicons name="flag-outline" size={18} color={Colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={cardStyles.reason}>{REASON_LABELS[report.reason] ?? report.reason}</Text>
          <Text style={cardStyles.time}>
            {report.targetType === 'post' ? 'Tuition post' : 'Tutor'} · {timeAgo(report.createdAt)}
          </Text>
        </View>
        <View style={[cardStyles.badge, { backgroundColor: sc.bg, borderColor: sc.border }]}>
          <Text style={[cardStyles.badgeText, { color: sc.text }]}>{sc.label}</Text>
        </View>
      </View>
      {report.details ? (
        <Text style={cardStyles.details} numberOfLines={3}>{report.details}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.base, paddingTop: Spacing.md, paddingBottom: Spacing.sm,
  },
  title: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.textPrimary },
  count: { fontSize: Typography.sm, color: Colors.textTertiary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.base },
  errorText: { fontSize: Typography.base, color: Colors.error, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.sm,
    backgroundColor: Colors.primary, borderRadius: Radius.lg,
  },
  retryText: { fontSize: Typography.base, color: Colors.textInverse, fontWeight: Typography.semiBold },
  emptyTitle: { fontSize: Typography.xl, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  emptySub: { fontSize: Typography.base, color: Colors.textSecondary, textAlign: 'center', lineHeight: Typography.base * 1.6 },
  list: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['3xl'] },
});

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.base, marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.border, ...Shadow.sm, gap: Spacing.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  iconWrap: {
    width: 40, height: 40, borderRadius: Radius.lg,
    backgroundColor: Colors.primarySurface, alignItems: 'center', justifyContent: 'center',
  },
  reason: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  time: { fontSize: Typography.xs, color: Colors.textTertiary, marginTop: 2 },
  badge: {
    borderRadius: Radius.full, paddingHorizontal: Spacing.sm,
    paddingVertical: 3, borderWidth: 1,
  },
  badgeText: { fontSize: Typography.xs, fontWeight: Typography.semiBold },
  details: { fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: Typography.sm * 1.5 },
});
