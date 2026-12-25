// components/tutor/StatusBadge.tsx
// Pill badge for application statuses (pending / accepted / rejected) and
// document statuses (pending / approved / rejected).

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import type { ApplicationStatus, DocumentStatus } from '../../types/tutor';

type BadgeStatus = ApplicationStatus | DocumentStatus;

interface StatusBadgeProps {
  status: BadgeStatus;
}

const LABELS: Record<BadgeStatus, string> = {
  pending:  'Pending',
  accepted: 'Accepted',
  approved: 'Approved',
  rejected: 'Rejected',
};

const STATUS_STYLES: Record<
  BadgeStatus,
  { bg: string; text: string; border: string }
> = {
  approved: {
    bg: Colors.acceptedSurface,
    text: Colors.accepted,
    border: Colors.acceptedBorder,
  },
  pending: {
    bg: Colors.pendingSurface,
    text: Colors.pending,
    border: Colors.pendingBorder,
  },
  accepted: {
    bg: Colors.acceptedSurface,
    text: Colors.accepted,
    border: Colors.acceptedBorder,
  },
  rejected: {
    bg: Colors.rejectedSurface,
    text: Colors.rejected,
    border: Colors.rejectedBorder,
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const { bg, text, border } = STATUS_STYLES[status];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bg, borderColor: border },
      ]}
      accessibilityLabel={`Status: ${LABELS[status]}`}
    >
      <Text style={[styles.label, { color: text }]}>{LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  label: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    letterSpacing: 0.3,
  },
});
