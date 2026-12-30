import {
  confirmAction,
  EmptyState,
  ErrorState,
  formatStatusLabel,
  LoadingState,
} from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useModeration } from '@/context/moderation';
import { ApiError } from '@/services/api';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export default function TutorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    tutors,
    tutorsStatus,
    tutorsError,
    decidingId,
    refreshTutors,
    decideTutor,
  } = useModeration();

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Load the list here too, so the screen also works when opened directly.
  useEffect(() => {
    void refreshTutors();
  }, [refreshTutors]);

  const tutor = tutors.find((item) => item.id === id);
  const isSubmitting = Boolean(id && decidingId === id);

  if (tutorsStatus === 'loading' && !tutor) {
    return <LoadingState message="Loading tutor application..." />;
  }

  if (tutorsStatus === 'error' && !tutor) {
    return (
      <ErrorState
        title="Could not load tutor"
        message={tutorsError ?? 'Please try again.'}
        onRetry={() => void refreshTutors()}
      />
    );
  }

  if (!tutor) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyState
          icon="person-outline"
          title="Application not found"
          message="This tutor may already have been approved or rejected."
        />
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back to pending tutors"
        >
          <Text style={styles.backButtonText}>Back to Pending List</Text>
        </Pressable>
      </View>
    );
  }

  const runDecision = async (decision: 'approved' | 'rejected', note?: string) => {
    setSubmitError('');
    try {
      await decideTutor(tutor.id, decision, note);
      if (Platform.OS !== 'web') {
        Alert.alert(
          decision === 'approved' ? 'Tutor Approved' : 'Application Rejected',
          decision === 'approved'
            ? `${tutor.name}'s application status is now Approved. The Verified badge comes from document review.`
            : `${tutor.name}'s application has been rejected.`,
        );
      }
      router.back();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save decision.';
      setSubmitError(msg);
      if (err instanceof ApiError && err.status === 409) {
        void refreshTutors();
      }
    }
  };

  const handleApprove = () => {
    if (isSubmitting) return;
    confirmAction({
      title: 'Approve Tutor Application',
      message: `Approve ${tutor.name}'s application? Documents are reviewed separately.`,
      confirmText: 'Approve',
      onConfirm: () => {
        void runDecision('approved');
      },
    });
  };

  const handleReject = () => {
    if (isSubmitting) return;
    const cleanReason = reason.trim();

    if (cleanReason.length < 10 || cleanReason.length > 500) {
      setValidationError('Reason must contain 10 to 500 characters.');
      return;
    }

    confirmAction({
      title: 'Reject Application',
      message: `Reject ${tutor.name}'s application with this reason?`,
      confirmText: 'Reject',
      destructive: true,
      onConfirm: () => {
        void runDecision('rejected', cleanReason);
      },
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <Text style={styles.name}>{tutor.name}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {formatStatusLabel(tutor.verificationStatus)}
              </Text>
            </View>
          </View>

          <DetailRow label="Email" value={tutor.email} />
          <DetailRow label="Phone" value={tutor.phone ?? 'Not provided'} />
          <DetailRow
            label="Subjects"
            value={tutor.subjects.length > 0 ? tutor.subjects.join(', ') : 'None'}
          />
          <DetailRow
            label="Class Levels"
            value={tutor.classLevels.length > 0 ? tutor.classLevels.join(', ') : 'None'}
          />
          <DetailRow
            label="Areas"
            value={tutor.areas.length > 0 ? tutor.areas.join(', ') : 'None'}
          />
          <DetailRow
            label="Education"
            value={tutor.education || 'Not provided'}
          />
          {(tutor.university || tutor.department || tutor.studyYear) && (
            <DetailRow
              label="Academic Details"
              value={[tutor.university, tutor.department, tutor.studyYear]
                .filter(Boolean)
                .join(' · ')}
            />
          )}
          <DetailRow label="Experience" value={tutor.experience || 'Not provided'} />
          <DetailRow
            label="Expected Salary"
            value={
              tutor.expectedSalary !== null
                ? `BDT ${tutor.expectedSalary.toLocaleString()}`
                : 'Not specified'
            }
          />
          <DetailRow
            label="Availability"
            value={tutor.availability || 'Not specified'}
          />
          <DetailRow
            label="Verified Badge"
            value={tutor.isVerified ? 'Verified' : 'Not yet verified'}
          />
          {tutor.bio ? <DetailRow label="Bio" value={tutor.bio} /> : null}

          <Pressable
            style={styles.linkButton}
            onPress={() =>
              router.push({ pathname: '/moderator/users/[id]', params: { id: tutor.id } })
            }
            accessibilityRole="button"
            accessibilityLabel={`View warnings for ${tutor.name}`}
          >
            <Text style={styles.linkText}>View Warnings</Text>
          </Pressable>
        </View>

        {submitError ? (
          <View style={styles.errorBanner} accessibilityLiveRegion="polite">
            <Text style={styles.errorBannerText}>{submitError}</Text>
          </View>
        ) : null}

        {tutor.verificationStatus === 'pending' ? (
          <>
            <Pressable
              style={({ pressed }) => [
                styles.approveButton,
                isSubmitting && styles.disabled,
                pressed && !isSubmitting && styles.pressed,
              ]}
              onPress={handleApprove}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel={`Approve tutor ${tutor.name}`}
            >
              {isSubmitting && !showRejectForm ? (
                <ActivityIndicator color={Colors.textInverse} />
              ) : (
                <Text style={styles.whiteText}>Approve Tutor</Text>
              )}
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.rejectButton,
                isSubmitting && styles.disabled,
                pressed && !isSubmitting && styles.pressed,
              ]}
              onPress={() => {
                setShowRejectForm((prev) => !prev);
                setValidationError('');
              }}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel={
                showRejectForm ? 'Hide rejection form' : 'Reject application'
              }
            >
              <Text style={styles.rejectText}>
                {showRejectForm ? 'Cancel Rejection' : 'Reject Application'}
              </Text>
            </Pressable>

            {showRejectForm && (
              <View style={styles.card}>
                <Text style={styles.label}>Rejection Reason</Text>

                <TextInput
                  style={styles.input}
                  multiline
                  maxLength={500}
                  value={reason}
                  onChangeText={(text) => {
                    setReason(text);
                    setValidationError('');
                    setSubmitError('');
                  }}
                  placeholder="Explain why the tutor application is rejected"
                  placeholderTextColor={Colors.textTertiary}
                  editable={!isSubmitting}
                  accessibilityLabel="Rejection reason"
                />

                <Text style={styles.counter}>
                  {reason.trim().length}/500 characters (min 10)
                </Text>

                {validationError ? (
                  <Text style={styles.error} accessibilityLiveRegion="polite">
                    {validationError}
                  </Text>
                ) : null}

                <Pressable
                  style={({ pressed }) => [
                    styles.confirmButton,
                    isSubmitting && styles.disabled,
                    pressed && !isSubmitting && styles.pressed,
                  ]}
                  onPress={handleReject}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel="Confirm rejection"
                >
                  {isSubmitting ? (
                    <ActivityIndicator color={Colors.textInverse} />
                  ) : (
                    <Text style={styles.whiteText}>Confirm Rejection</Text>
                  )}
                </Pressable>
              </View>
            )}
          </>
        ) : (
          <Text style={styles.processedText}>
            This application has already been processed.
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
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
  flex: { flex: 1 },
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing['4xl'],
  },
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
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadow.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  name: {
    flex: 1,
    fontSize: Typography['3xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  badge: {
    backgroundColor: Colors.pendingSurface,
    borderWidth: 1,
    borderColor: Colors.pendingBorder,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  badgeText: {
    color: Colors.pending,
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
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
    lineHeight: 21,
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
  approveButton: {
    backgroundColor: Colors.primary,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  rejectButton: {
    borderWidth: 1,
    borderColor: Colors.error,
    backgroundColor: Colors.surface,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  confirmButton: {
    backgroundColor: Colors.error,
    minHeight: TouchTarget + 4,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
  },
  whiteText: {
    color: Colors.textInverse,
    fontWeight: Typography.bold,
    fontSize: Typography.md,
  },
  rejectText: {
    color: Colors.error,
    fontWeight: Typography.bold,
    fontSize: Typography.md,
  },
  label: {
    fontWeight: Typography.semiBold,
    fontSize: Typography.lg,
    color: Colors.textPrimary,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    minHeight: 110,
    padding: Spacing.md,
    marginTop: Spacing.md,
    textAlignVertical: 'top',
    color: Colors.textPrimary,
    fontSize: Typography.base,
  },
  counter: {
    color: Colors.textTertiary,
    fontSize: Typography.sm,
    marginTop: Spacing.sm,
  },
  error: {
    color: Colors.error,
    marginTop: Spacing.sm,
    fontSize: Typography.base,
  },
  processedText: {
    color: Colors.textSecondary,
    textAlign: 'center',
    fontSize: Typography.base,
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});
