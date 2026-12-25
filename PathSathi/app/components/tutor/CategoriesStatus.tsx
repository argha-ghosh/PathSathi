// components/tutor/CategoriesStatus.tsx
// Small inline loading / error + Retry row for the categories list.
// Shown in place of the Subject and Class Level chips while they load or fail.
// Used by FilterSheet and the Edit Profile screen.

import React from 'react';
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';

interface CategoriesStatusProps {
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  loadingText?: string;
}

export function CategoriesStatus({
  loading,
  error,
  onRetry,
  loadingText = 'Loading subjects and classes…',
}: CategoriesStatusProps) {
  if (loading) {
    return (
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color={Colors.primary} />
        <Text style={styles.loadingText}>{loadingText}</Text>
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.errorRow}>
        <Text style={styles.errorText} accessibilityRole="alert">{error}</Text>
        <TouchableOpacity
          onPress={onRetry}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Retry loading subjects and classes"
          accessibilityRole="button"
        >
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.base,
  },
  loadingText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Colors.errorSurface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    marginVertical: Spacing.sm,
  },
  errorText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.error,
  },
  retryText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
});
