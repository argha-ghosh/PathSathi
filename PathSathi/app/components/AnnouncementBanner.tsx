// components/AnnouncementBanner.tsx
// Displays active announcements for the current user's role.
// Shown only on the student Find Tutors screen and the tutor Tuition Board,
// inside their SafeAreaView, so it never covers the phone's status bar.

import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiClient } from '../services/api';
import { Colors, Spacing, Radius, Typography } from '../constants/theme';

interface Announcement {
  id: string;
  title: string;
  body: string;
}

export default function AnnouncementBanner(): React.ReactElement | null {
  const [items,     setItems]     = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useEffect(() => {
    apiClient
      .get<Announcement[]>('/api/announcements')
      .then(({ data }) => setItems(Array.isArray(data) ? data : []))
      .catch(() => {}); // show nothing if loading fails
  }, []);

  const visible = items.filter((a) => !dismissed.has(a.id));
  if (visible.length === 0) return null;

  const current = visible[0];

  function dismiss() {
    setDismissed((prev) => new Set([...prev, current.id]));
  }

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <View style={styles.content}>
        <Ionicons
          name="megaphone-outline"
          size={16}
          color={Colors.primary}
          style={styles.icon}
        />
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={1}>{current.title}</Text>
          <Text style={styles.body} numberOfLines={2}>{current.body}</Text>
        </View>
      </View>
      <TouchableOpacity
        onPress={dismiss}
        style={styles.closeBtn}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Dismiss announcement"
      >
        <Ionicons name="close" size={16} color={Colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: Colors.primarySurface,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    borderRadius: Radius.lg,
    marginHorizontal: Spacing.base,
    marginVertical: Spacing.sm,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  icon: { marginTop: 2 },
  text: { flex: 1, gap: 2 },
  title: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  body: { fontSize: Typography.xs, color: Colors.textSecondary },
  closeBtn: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
