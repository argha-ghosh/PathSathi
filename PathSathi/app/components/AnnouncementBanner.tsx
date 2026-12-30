// components/AnnouncementBanner.tsx
// Displays active announcements for the current user's role.
// Already placed in student and tutor layouts — do not edit those layouts.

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

interface Props {
  role: 'student' | 'tutor';
}

export default function AnnouncementBanner(_props: Props): React.ReactElement | null {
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
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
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
