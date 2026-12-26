// components/tutor/AcceptedBanner.tsx
// Green banner at the top of the tutor screens:
//   "Good news! Rahim Uddin accepted your application for 'Class 10 Math'."
//
// - Shows the newest notification; if there are more, adds "+N more".
// - "View" and the close (X) button both call onDismiss, which marks the
//   shown notifications as seen. "View" also opens the Applications tab.
// - It floats over the screen (position absolute) and moves below the
//   status bar / notch using the safe-area inset.

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Radius, Shadow, Spacing, Typography } from '../../constants/theme';
import type { AcceptNotification } from '../../types/tutor';

interface Props {
  items: AcceptNotification[];
  onView: () => void;
  onDismiss: () => void;
}

export default function AcceptedBanner({ items, onView, onDismiss }: Props) {
  const insets = useSafeAreaInsets();

  if (items.length === 0) return null;

  const newest = items[0];
  const more = items.length - 1;

  return (
    <View
      style={[styles.wrapper, { top: insets.top + Spacing.sm }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="checkmark-circle" size={24} color={Colors.accepted} />

      <View style={styles.textBox}>
        <Text style={styles.title}>Good news!</Text>
        <Text style={styles.message} numberOfLines={3}>
          {newest.guardianName} accepted your application for “{newest.postTitle}”.
          {more > 0 ? ` +${more} more` : ''}
        </Text>
      </View>

      <Pressable
        onPress={onView}
        style={({ pressed }) => [styles.viewButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="View accepted applications"
        hitSlop={8}
      >
        <Text style={styles.viewText}>View</Text>
      </Pressable>

      <Pressable
        onPress={onDismiss}
        style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        hitSlop={8}
      >
        <Ionicons name="close" size={20} color={Colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    backgroundColor: Colors.acceptedSurface,
    borderColor: Colors.acceptedBorder,
    borderWidth: 1,
    borderRadius: Radius.lg,
    ...Shadow.md,
    elevation: 8, // Android: draw above the screen content
  },
  textBox: {
    flex: 1,
  },
  title: {
    fontSize: Typography.base,
    fontWeight: Typography.bold,
    color: Colors.accepted,
  },
  message: {
    fontSize: Typography.sm,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  viewButton: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.md,
    backgroundColor: Colors.accepted,
  },
  viewText: {
    color: Colors.textInverse,
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
  },
  closeButton: {
    padding: Spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
});
