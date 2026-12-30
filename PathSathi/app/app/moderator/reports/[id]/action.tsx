import {
  confirmAction,
  EmptyState,
  ErrorState,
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
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type ActionChoice = 'warn' | 'escalate';

export default function ModerationActionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { reports, status, error, submittingId, refreshReports, resolveReport } =
    useReports();
  const { refreshDashboard } = useModeration();

  const [decision, setDecision] = useState<ActionChoice>('warn');
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Load the list here too, so the screen also works when opened directly.
  useEffect(() => {
    void refreshReports();
  }, [refreshReports]);

  const report = reports.find((item) => item.id === id);
  const isSubmitting = Boolean(id && submittingId === id);

  if (status === 'loading' && !report) {
    return <LoadingState message="Loading report..." />;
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
          message="This report is no longer available."
        />
      </View>
    );
  }

  const targetName = report.targetUserName ?? 'Unknown user';

  const runSubmit = async (cleanNote: string) => {
    setSubmitError('');
    try {
      const result = await resolveReport(report.id, decision, cleanNote);
      void refreshDashboard();
      if (result.escalated && report.targetUserId) {
        // 3rd active warning: show the history with its "Escalated to admin" banner.
        router.replace({
          pathname: '/moderator/users/[id]',
          params: { id: report.targetUserId },
        });
        return;
      }
      if (Platform.OS !== 'web') {
        Alert.alert(
          decision === 'warn' ? 'Warning Issued' : 'Escalated to Admin',
          decision === 'warn'
            ? `A warning was recorded for ${targetName} and the report is now actioned.`
            : `This case was escalated to an administrator for review.`,
        );
      }
      router.replace('/moderator/reports');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit action.';
      setSubmitError(msg);
      if (err instanceof ApiError && err.status === 409) {
        void refreshReports();
      }
    }
  };

  const handleSubmit = () => {
    if (isSubmitting || report.status !== 'open' || report.targetMissing) return;

    const cleanNote = note.trim();
    if (cleanNote.length < 10 || cleanNote.length > 500) {
      setValidationError('Reason must contain 10 to 500 characters.');
      return;
    }

    confirmAction({
      title: decision === 'warn' ? 'Confirm Warning' : 'Confirm Escalation',
      message:
        decision === 'warn'
          ? `Issue a formal warning to ${targetName}?`
          : `Escalate this report involving ${targetName} to an admin?`,
      confirmText: decision === 'warn' ? 'Warn User' : 'Escalate',
      destructive: decision === 'warn',
      onConfirm: () => {
        void runSubmit(cleanNote);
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
        <Text style={styles.title}>Moderation Action</Text>
        <Text style={styles.subtitle}>
          {report.reason} · Target: {targetName}
        </Text>

        {report.status !== 'open' ? (
          <EmptyState
            icon="checkmark-circle-outline"
            title="Already processed"
            message="This report has already been processed."
          />
        ) : report.targetMissing ? (
          <EmptyState
            icon="alert-circle-outline"
            title="Target no longer exists"
            message="Go back and dismiss this report instead."
          />
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>Select Action</Text>

            <View style={styles.options}>
              {(['warn', 'escalate'] as const).map((item) => (
                <Pressable
                  key={item}
                  style={[styles.option, decision === item && styles.selected]}
                  onPress={() => {
                    setDecision(item);
                    setSubmitError('');
                  }}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityState={{ selected: decision === item }}
                  accessibilityLabel={
                    item === 'warn' ? 'Warn user' : 'Escalate to admin'
                  }
                >
                  <Text
                    style={[
                      styles.optionText,
                      decision === item && styles.selectedText,
                    ]}
                  >
                    {item === 'warn' ? 'Warn User' : 'Escalate to Admin'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.hint}>
              {decision === 'warn'
                ? 'Record a formal warning for the reported user (or post owner). A 3rd active warning escalates them to the admin.'
                : 'Flag this report for review by an administrator.'}
            </Text>

            <Text style={styles.label}>Action Reason</Text>

            <TextInput
              style={styles.input}
              multiline
              maxLength={500}
              textAlignVertical="top"
              placeholder="Explain the moderation decision"
              placeholderTextColor={Colors.textTertiary}
              value={note}
              onChangeText={(value) => {
                setNote(value);
                setValidationError('');
                setSubmitError('');
              }}
              editable={!isSubmitting}
              accessibilityLabel="Action reason"
            />

            <Text style={styles.counter}>
              {note.trim().length}/500 characters (min 10)
            </Text>

            {validationError ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {validationError}
              </Text>
            ) : null}

            {submitError ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {submitError}
              </Text>
            ) : null}

            <Pressable
              style={({ pressed }) => [
                styles.submit,
                isSubmitting && styles.disabled,
                pressed && !isSubmitting && styles.pressed,
              ]}
              onPress={handleSubmit}
              disabled={isSubmitting}
              accessibilityRole="button"
              accessibilityLabel="Confirm moderation action"
            >
              {isSubmitting ? (
                <ActivityIndicator color={Colors.textInverse} />
              ) : (
                <Text style={styles.submitText}>Confirm Action</Text>
              )}
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: Spacing['4xl'] },
  emptyWrap: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
    justifyContent: 'center',
  },
  title: {
    fontSize: 25,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    ...Shadow.sm,
  },
  label: {
    color: Colors.textPrimary,
    fontSize: Typography.lg,
    fontWeight: Typography.semiBold,
    marginBottom: Spacing.md,
  },
  options: { flexDirection: 'row', gap: 10 },
  option: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    minHeight: TouchTarget + 4,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  optionText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: Typography.semiBold,
    textAlign: 'center',
  },
  selectedText: { color: Colors.textInverse },
  hint: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
    lineHeight: 19,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    minHeight: 110,
    color: Colors.textPrimary,
    fontSize: Typography.base,
  },
  counter: {
    fontSize: Typography.sm,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
  },
  error: {
    color: Colors.error,
    marginTop: Spacing.sm,
    fontSize: Typography.base,
  },
  submit: {
    backgroundColor: Colors.primary,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
  },
  submitText: {
    color: Colors.textInverse,
    fontWeight: Typography.bold,
    fontSize: Typography.md,
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});
