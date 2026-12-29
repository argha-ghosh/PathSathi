// components/moderator/feedback.tsx
// Reusable loading, error (with Retry), empty states and confirm dialog
// for Moderator screens. Uses constants/theme.ts exclusively.

import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <View style={styles.center} accessibilityLabel={message}>
      <ActivityIndicator size="large" color={Colors.primary} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

export function ErrorState({
  title = 'Could not load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <View style={styles.errorIconWrap}>
        <Ionicons name="alert-circle-outline" size={32} color={Colors.error} />
      </View>
      <Text style={styles.errorTitle}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <Pressable
        style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
        onPress={onRetry}
        accessibilityRole="button"
        accessibilityLabel="Retry loading"
      >
        <Ionicons name="refresh-outline" size={18} color={Colors.textInverse} />
        <Text style={styles.retryText}>Try Again</Text>
      </Pressable>
    </View>
  );
}

export function EmptyState({
  icon = 'document-text-outline',
  title,
  message,
}: {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  message: string;
}) {
  return (
    <View style={styles.emptyCard}>
      <Ionicons name={icon} size={32} color={Colors.textTertiary} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

/**
 * Cross-platform confirmation dialog (Alert.alert on iOS/Android,
 * window.confirm on web where Alert.alert is a no-op).
 */
export function confirmAction({
  title,
  message,
  confirmText = 'Confirm',
  destructive = false,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmText?: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }

  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: confirmText,
      style: destructive ? 'destructive' : 'default',
      onPress: onConfirm,
    },
  ]);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatStatusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

const ACTION_LABELS: Record<string, string> = {
  approved_tutor: 'Approved Tutor',
  rejected_tutor: 'Rejected Tutor',
  dismissed_report: 'Dismissed Report',
  removed_post: 'Removed Post',
  warned_user: 'Warned User',
  escalated_report: 'Escalated Report',
  revoked_warning: 'Revoked Warning',
  approved_document: 'Approved Document',
  rejected_document: 'Rejected Document',
};

export function formatActionLabel(action: string): string {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  return action
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
  errorIconWrap: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    backgroundColor: Colors.errorSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  errorTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
    textAlign: 'center',
  },
  message: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.xs,
    lineHeight: 20,
  },
  retryButton: {
    marginTop: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    minHeight: TouchTarget,
    borderRadius: Radius.lg,
    ...Shadow.sm,
  },
  retryText: {
    color: Colors.textInverse,
    fontSize: Typography.md,
    fontWeight: Typography.bold,
  },
  pressed: {
    opacity: 0.78,
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    alignItems: 'center',
    marginTop: Spacing.sm,
    ...Shadow.sm,
  },
  emptyTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
});
