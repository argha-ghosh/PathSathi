import {
  confirmAction,
  EmptyState,
  ErrorState,
  formatDateTime,
  formatStatusLabel,
  LoadingState,
} from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useModeration } from '@/context/moderation';
import { useReports } from '@/context/reports';
import { ApiError } from '@/services/api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export default function ReportDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { reports, status, error, submittingId, refreshReports, resolveReport } =
    useReports();
  const { refreshDashboard } = useModeration();
  const [submitError, setSubmitError] = useState('');

  // Load the list here too, so the screen also works when opened directly.
  useEffect(() => {
    void refreshReports();
  }, [refreshReports]);

  const report = reports.find((item) => item.id === id);
  const isSubmitting = Boolean(id && submittingId === id);

  if (status === 'loading' && !report) {
    return <LoadingState message="Loading report details..." />;
  }

  if (status === 'error' && !report) {
    return (
      <ErrorState
        title="Could not load report"
        message={error ?? 'Please try again.'}
        onRetry={() => void refreshReports()}
      />
    );
  }

  if (!report) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyState
          icon="flag-outline"
          title="Report not found"
          message="This report could not be found in the current queue."
        />
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back to reports"
        >
          <Text style={styles.backButtonText}>Back to Reports</Text>
        </Pressable>
      </View>
    );
  }

  // Only students and tutors can be warned, so only they have a warning page.
  const warnableUserId =
    report.targetUserRole === 'student' || report.targetUserRole === 'tutor'
      ? report.targetUserId
      : null;

  const canRemovePost =
    report.targetType === 'post' &&
    !report.targetMissing &&
    report.postStatus !== 'removed';

  const runAction = async (action: 'dismiss' | 'remove') => {
    setSubmitError('');
    try {
      await resolveReport(
        report.id,
        action,
        action === 'dismiss'
          ? 'Dismissed after moderator review.'
          : 'Removed reported tuition post.',
      );
      void refreshDashboard();
      if (Platform.OS !== 'web') {
        Alert.alert(
          action === 'dismiss' ? 'Report Dismissed' : 'Post Removed',
          action === 'dismiss'
            ? 'This report has been marked as dismissed.'
            : 'The reported tuition post has been removed and the report marked as actioned.',
        );
      }
      router.replace('/moderator/reports');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update report.';
      setSubmitError(msg);
      if (err instanceof ApiError && err.status === 409) {
        void refreshReports();
      }
    }
  };

  const handleDismiss = () => {
    if (isSubmitting) return;
    confirmAction({
      title: 'Dismiss Report',
      message: 'Mark this report as dismissed without taking action on the user or post?',
      confirmText: 'Dismiss',
      onConfirm: () => {
        void runAction('dismiss');
      },
    });
  };

  const handleRemove = () => {
    if (isSubmitting) return;
    confirmAction({
      title: 'Remove Reported Post',
      message: `Remove "${report.postTitle ?? 'this post'}" from public listings? This cannot be undone from the moderator screen.`,
      confirmText: 'Remove Post',
      destructive: true,
      onConfirm: () => {
        void runAction('remove');
      },
    });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <View style={styles.card}>
        <Text style={styles.title}>{report.reason}</Text>
        <DetailRow
          label="Target Type"
          value={report.targetType === 'post' ? 'Tuition Post' : 'User Account'}
        />
        <DetailRow label="Reported By" value={report.reporterName} />
        <DetailRow label="Status" value={formatStatusLabel(report.status)} />
        <DetailRow label="Submitted" value={formatDateTime(report.createdAt)} />
        {report.targetType === 'post' ? (
          <>
            <DetailRow
              label="Post Title"
              value={report.targetMissing ? 'Deleted post' : report.postTitle ?? 'Untitled'}
            />
            <DetailRow
              label="Post Owner"
              value={report.targetUserName ?? 'Unknown user'}
            />
            {report.postStatus ? (
              <DetailRow
                label="Post Status"
                value={formatStatusLabel(report.postStatus)}
              />
            ) : null}
          </>
        ) : (
          <>
            <DetailRow
              label="Reported User"
              value={report.targetMissing ? 'Deleted user' : report.targetUserName ?? 'Unknown user'}
            />
            {report.targetUserRole ? (
              <DetailRow
                label="User Role"
                value={formatStatusLabel(report.targetUserRole)}
              />
            ) : null}
          </>
        )}

        {warnableUserId ? (
          <Pressable
            style={styles.linkButton}
            onPress={() =>
              router.push({ pathname: '/moderator/users/[id]', params: { id: warnableUserId } })
            }
            accessibilityRole="button"
            accessibilityLabel={`View warnings for ${report.targetUserName ?? 'this user'}`}
          >
            <Text style={styles.linkText}>View Warning History</Text>
          </Pressable>
        ) : null}
      </View>

      {report.targetMissing && (
        <View style={styles.warningBanner} accessibilityLiveRegion="polite">
          <Text style={styles.warningTitle}>Target no longer exists</Text>
          <Text style={styles.warningText}>
            The reported {report.targetType} has been deleted. You can safely dismiss this report.
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.heading}>Report Details</Text>
        <Text style={styles.bodyText}>
          {report.details || 'No additional details provided.'}
        </Text>

        {report.targetType === 'post' && !report.targetMissing && (
          <>
            <Text style={[styles.heading, styles.spaced]}>Post Content</Text>
            <Text style={styles.bodyText}>
              {report.postDetails || 'No description provided.'}
            </Text>
          </>
        )}
      </View>

      {submitError ? (
        <View style={styles.errorBanner} accessibilityLiveRegion="polite">
          <Text style={styles.errorBannerText}>{submitError}</Text>
        </View>
      ) : null}

      {report.status === 'open' ? (
        <>
          {!report.targetMissing && (
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                isSubmitting && styles.disabled,
                pressed && !isSubmitting && styles.pressed,
              ]}
              onPress={() =>
                router.push({
                  pathname: '/moderator/reports/[id]/action',
                  params: { id: report.id },
                })
              }
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Warn user or escalate report"
            >
              <Text style={styles.whiteText}>Warn or Escalate</Text>
            </Pressable>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.outlineButton,
              isSubmitting && styles.disabled,
              pressed && !isSubmitting && styles.pressed,
            ]}
            onPress={handleDismiss}
            disabled={isSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Dismiss report"
          >
            {isSubmitting ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <Text style={styles.outlineText}>Dismiss Report</Text>
            )}
          </Pressable>

          {canRemovePost && (
            <Pressable
              style={({ pressed }) => [
                styles.dangerOutline,
                isSubmitting && styles.disabled,
                pressed && !isSubmitting && styles.pressed,
              ]}
              onPress={handleRemove}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Remove reported tuition post"
            >
              <Text style={styles.dangerText}>Remove Reported Post</Text>
            </Pressable>
          )}
        </>
      ) : (
        <Text style={styles.processedText}>
          This report has already been processed ({formatStatusLabel(report.status)}).
        </Text>
      )}
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: Spacing['3xl'] },
  emptyWrap: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  backButton: {
    marginTop: Spacing.lg,
    alignSelf: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    minHeight: TouchTarget,
    borderRadius: Radius.lg,
    justifyContent: 'center',
  },
  backButtonText: {
    color: Colors.textInverse,
    fontWeight: Typography.bold,
  },
  card: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
    ...Shadow.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  heading: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  spaced: {
    marginTop: Spacing.lg,
  },
  row: {
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  rowLabel: {
    fontSize: Typography.sm,
    color: Colors.textTertiary,
    fontWeight: Typography.semiBold,
  },
  rowValue: {
    fontSize: Typography.md,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  linkButton: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  linkText: {
    color: Colors.primary,
    fontWeight: Typography.bold,
    fontSize: Typography.md,
  },
  bodyText: {
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    lineHeight: 22,
    fontSize: Typography.base,
  },
  warningBanner: {
    backgroundColor: Colors.warningSurface,
    borderWidth: 1,
    borderColor: Colors.pendingBorder,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    marginBottom: Spacing.lg,
  },
  warningTitle: {
    color: Colors.warning,
    fontWeight: Typography.bold,
    fontSize: Typography.base,
  },
  warningText: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    marginTop: Spacing.xs,
    lineHeight: 19,
  },
  errorBanner: {
    backgroundColor: Colors.errorSurface,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.base,
  },
  errorBannerText: {
    color: Colors.error,
    fontSize: Typography.base,
  },
  primaryButton: {
    backgroundColor: Colors.primary,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  outlineButton: {
    borderColor: Colors.primary,
    borderWidth: 1,
    backgroundColor: Colors.surface,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  outlineText: {
    color: Colors.primary,
    fontWeight: Typography.bold,
    fontSize: Typography.md,
  },
  dangerOutline: {
    borderColor: Colors.error,
    borderWidth: 1,
    backgroundColor: Colors.surface,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  dangerText: {
    color: Colors.error,
    fontWeight: Typography.bold,
    fontSize: Typography.md,
  },
  whiteText: {
    color: Colors.textInverse,
    fontWeight: Typography.bold,
    fontSize: Typography.md,
  },
  processedText: {
    color: Colors.textSecondary,
    textAlign: 'center',
    fontSize: Typography.base,
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});
