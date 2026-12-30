// app/moderator/users/[id].tsx
// User Warnings (strike system): one student's or tutor's full warning
// history, the active count, a form to issue a warning, and Revoke.
// Opened from a report, from a tutor application or from a document.

import {
  EmptyState,
  ErrorState,
  formatDateTime,
  formatStatusLabel,
  LoadingState,
} from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useUserWarnings } from '@/hooks/useUserWarnings';
import type { Warning, WarningSeverity } from '@/types/moderation';
import { confirmAction } from '@/utils/confirm';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const SEVERITIES: WarningSeverity[] = ['low', 'medium', 'high'];
const STRIKE_LIMIT = 3;

const SEVERITY_COLORS: Record<WarningSeverity, { text: string; bg: string }> = {
  low: { text: Colors.primaryDark, bg: Colors.primarySurface },
  medium: { text: Colors.warning, bg: Colors.warningSurface },
  high: { text: Colors.error, bg: Colors.errorSurface },
};

export default function UserWarningsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    status, data, error, refreshing, refetch,
    issuing, issueError, justEscalated, issue,
    revokingId, revokeError, revoke,
  } = useUserWarnings(id);

  const [reason, setReason] = useState('');
  const [severity, setSeverity] = useState<WarningSeverity | null>(null);
  const [reasonError, setReasonError] = useState('');
  const [severityError, setSeverityError] = useState('');

  if (status === 'loading') return <LoadingState message="Loading warnings..." />;
  if (status === 'error' || !data) {
    return (
      <ErrorState
        title="Could not load warnings"
        message={error ?? 'Please try again.'}
        onRetry={refetch}
      />
    );
  }

  const { user, warnings, activeCount, hasOpenEscalation } = data;

  async function handleIssue() {
    if (issuing) return;
    const cleanReason = reason.trim();
    const badReason = cleanReason.length < 10 || cleanReason.length > 500;
    setReasonError(badReason ? 'Reason must contain 10 to 500 characters.' : '');
    setSeverityError(severity ? '' : 'Choose a severity.');
    if (badReason || !severity) return;

    const ok = await issue(cleanReason, severity);
    if (ok) {
      setReason('');
      setSeverity(null);
    }
  }

  function handleRevoke(warning: Warning) {
    if (revokingId) return;
    confirmAction({
      title: 'Revoke Warning',
      message: `Revoke this warning for ${user.name}? It stays in the history but no longer counts.`,
      confirmText: 'Revoke',
      destructive: true,
      onConfirm: () => { void revoke(warning.id); },
    });
  }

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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refetch}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* Who, and how many strikes */}
        <View style={styles.card}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.meta}>{user.email}</Text>
          <Text style={styles.meta}>
            {formatStatusLabel(user.role)} · Account {user.status}
          </Text>
          <Text
            style={[styles.count, activeCount >= STRIKE_LIMIT && styles.countHigh]}
            accessibilityLabel={`${activeCount} active warnings`}
          >
            {activeCount} active {activeCount === 1 ? 'warning' : 'warnings'}
          </Text>
          <Text style={styles.hint}>
            {STRIKE_LIMIT} active warnings escalate the user to the admin automatically.
          </Text>
        </View>

        {hasOpenEscalation && (
          <View style={styles.banner} accessibilityRole="alert">
            <Ionicons name="arrow-up-circle" size={22} color={Colors.error} />
            <View style={styles.flex}>
              <Text style={styles.bannerTitle}>Escalated to admin</Text>
              <Text style={styles.bannerText}>
                {justEscalated
                  ? `${user.name} reached ${activeCount} active warnings, so an admin will now review the case.`
                  : `${user.name} already has an open case waiting for an admin.`}
              </Text>
            </View>
          </View>
        )}

        {/* Issue form */}
        <View style={styles.card}>
          <Text style={styles.heading}>Issue a Warning</Text>

          <Text style={styles.label}>Severity</Text>
          <View style={styles.options} accessibilityRole="radiogroup">
            {SEVERITIES.map((item) => {
              const active = severity === item;
              return (
                <Pressable
                  key={item}
                  style={[styles.option, active && styles.optionActive]}
                  onPress={() => { setSeverity(item); setSeverityError(''); }}
                  disabled={issuing}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active, disabled: issuing }}
                  accessibilityLabel={`${formatStatusLabel(item)} severity`}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {formatStatusLabel(item)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {severityError ? <Text style={styles.error}>{severityError}</Text> : null}

          <Text style={styles.label}>Reason</Text>
          <TextInput
            style={[styles.input, reasonError ? styles.inputError : null]}
            multiline
            maxLength={500}
            textAlignVertical="top"
            placeholder="Explain what the user did wrong"
            placeholderTextColor={Colors.textTertiary}
            value={reason}
            onChangeText={(text) => { setReason(text); setReasonError(''); }}
            editable={!issuing}
            accessibilityLabel="Warning reason"
          />
          <Text style={styles.counter}>{reason.trim().length}/500 characters (min 10)</Text>
          {reasonError ? <Text style={styles.error}>{reasonError}</Text> : null}
          {issueError ? (
            <Text style={styles.error} accessibilityRole="alert">{issueError}</Text>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.submit,
              issuing && styles.disabled,
              pressed && !issuing && styles.pressed,
            ]}
            onPress={() => { void handleIssue(); }}
            disabled={issuing}
            accessibilityRole="button"
            accessibilityLabel="Issue warning"
          >
            {issuing
              ? <ActivityIndicator color={Colors.textInverse} />
              : <Text style={styles.submitText}>Issue Warning</Text>}
          </Pressable>
        </View>

        {/* History */}
        <Text style={styles.heading}>Warning History</Text>
        {revokeError ? (
          <Text style={styles.error} accessibilityRole="alert">{revokeError}</Text>
        ) : null}

        {warnings.length === 0 ? (
          <EmptyState
            icon="checkmark-circle-outline"
            title="No warnings"
            message={`${user.name} has never been warned.`}
          />
        ) : (
          warnings.map((warning) => (
            <WarningCard
              key={warning.id}
              warning={warning}
              isRevoking={revokingId === warning.id}
              disabled={revokingId !== null}
              onRevoke={() => handleRevoke(warning)}
            />
          ))
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

interface WarningCardProps {
  warning: Warning;
  isRevoking: boolean;
  disabled: boolean;
  onRevoke: () => void;
}

function WarningCard({ warning, isRevoking, disabled, onRevoke }: WarningCardProps) {
  const revoked = warning.status === 'revoked';
  const colors = SEVERITY_COLORS[warning.severity];

  return (
    <View style={[styles.card, styles.warningCard, revoked && styles.revokedCard]}>
      <View style={styles.warningTop}>
        <View style={[styles.badge, { backgroundColor: revoked ? Colors.divider : colors.bg }]}>
          <Text style={[styles.badgeText, { color: revoked ? Colors.textSecondary : colors.text }]}>
            {formatStatusLabel(warning.severity)}
          </Text>
        </View>
        <Text style={[styles.statusText, !revoked && styles.statusActive]}>
          {formatStatusLabel(warning.status)}
        </Text>
      </View>

      <Text style={[styles.reason, revoked && styles.revokedText]}>{warning.reason}</Text>
      <Text style={styles.meta}>
        {warning.moderatorName ?? 'Moderator'} · {formatDateTime(warning.createdAt)}
      </Text>

      {!revoked && (
        <Pressable
          style={({ pressed }) => [
            styles.revokeButton,
            disabled && styles.disabled,
            pressed && !disabled && styles.pressed,
          ]}
          onPress={onRevoke}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Revoke warning: ${warning.reason}`}
        >
          {isRevoking
            ? <ActivityIndicator color={Colors.error} />
            : <Text style={styles.revokeText}>Revoke</Text>}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: Spacing['4xl'] },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadow.sm,
  },
  name: { fontSize: Typography['3xl'], fontWeight: Typography.bold, color: Colors.textPrimary },
  meta: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: Spacing.xs },
  count: {
    fontSize: Typography['2xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.base,
  },
  countHigh: { color: Colors.error },
  hint: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: Spacing.xs, lineHeight: 18 },
  banner: {
    flexDirection: 'row',
    gap: Spacing.md,
    backgroundColor: Colors.errorSurface,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    borderRadius: Radius.lg,
    padding: Spacing.base,
    marginBottom: Spacing.lg,
  },
  bannerTitle: { color: Colors.error, fontWeight: Typography.bold, fontSize: Typography.md },
  bannerText: { color: Colors.textSecondary, fontSize: Typography.base, marginTop: 2, lineHeight: 20 },
  heading: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textPrimary },
  label: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    marginTop: Spacing.base,
    marginBottom: Spacing.sm,
  },
  options: { flexDirection: 'row', gap: Spacing.sm },
  option: {
    flex: 1,
    minHeight: TouchTarget,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  optionText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textSecondary },
  optionTextActive: { color: Colors.textInverse },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    minHeight: 100,
    padding: Spacing.md,
    color: Colors.textPrimary,
    fontSize: Typography.base,
  },
  inputError: { borderColor: Colors.error },
  counter: { color: Colors.textSecondary, fontSize: Typography.sm, marginTop: Spacing.xs },
  error: { color: Colors.error, fontSize: Typography.base, marginTop: Spacing.sm },
  submit: {
    backgroundColor: Colors.primary,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
  },
  submitText: { color: Colors.textInverse, fontWeight: Typography.bold, fontSize: Typography.md },
  warningCard: { marginTop: Spacing.md, marginBottom: 0 },
  revokedCard: { backgroundColor: Colors.withdrawnSurface, opacity: 0.75 },
  warningTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { borderRadius: Radius.full, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs },
  badgeText: { fontSize: Typography.sm, fontWeight: Typography.semiBold },
  statusText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.withdrawn },
  statusActive: { color: Colors.error },
  reason: { fontSize: Typography.md, color: Colors.textPrimary, marginTop: Spacing.md, lineHeight: 21 },
  revokedText: { color: Colors.textSecondary, textDecorationLine: 'line-through' },
  revokeButton: {
    alignSelf: 'flex-end',
    minHeight: TouchTarget,
    minWidth: 96,
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.md,
  },
  revokeText: { color: Colors.error, fontWeight: Typography.bold, fontSize: Typography.base },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});
