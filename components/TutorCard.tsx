// components/TutorCard.tsx
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Shadow, Spacing, Typography } from '../constants/theme';
import { formatSalary } from '../utils/format';
import type { TutorProfile } from '../types';
import { Avatar } from './Avatar';
import { StatusBadge } from './StatusBadge';
import { StarRatingDisplay } from './StarRating';

interface Props { tutor: TutorProfile; onPress: () => void; isBookmarked?: boolean; onBookmark?: () => void; }

export function TutorCard({ tutor, onPress, isBookmarked = false, onBookmark }: Props) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {/* Header */}
      <View style={styles.header}>
        <Avatar name={tutor.name} photo={tutor.photo} size={52} />
        <View style={styles.headerInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{tutor.name}</Text>
            {tutor.verification.status === 'verified' && (
              <StatusBadge status="verified" />
            )}
          </View>
          <Text style={styles.university} numberOfLines={1}>{tutor.university}</Text>
          <Text style={styles.dept} numberOfLines={1}>{tutor.department} · {tutor.year}</Text>
          {/* Rating */}
          {tutor.reviewCount > 0 && (
            <StarRatingDisplay rating={tutor.rating} reviewCount={tutor.reviewCount} size={12} />
          )}
        </View>
        {/* Bookmark button */}
        {onBookmark && (
          <TouchableOpacity
            onPress={(e) => { e.stopPropagation(); onBookmark(); }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={isBookmarked ? 'Remove bookmark' : 'Bookmark tutor'}
            accessibilityRole="button"
          >
            <Ionicons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={isBookmarked ? Colors.primary : Colors.textTertiary}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* Tags row */}
      <View style={styles.tagsRow}>
        {tutor.subjects.slice(0, 3).map((s) => (
          <View key={s} style={styles.tag}>
            <Text style={styles.tagText}>{s}</Text>
          </View>
        ))}
        {tutor.subjects.length > 3 && (
          <View style={styles.tag}>
            <Text style={styles.tagText}>+{tutor.subjects.length - 3}</Text>
          </View>
        )}
      </View>

      {/* Meta row */}
      <View style={styles.metaRow}>
        <MetaItem icon="location-outline" label={tutor.areas[0] ?? '—'} />
        <MetaItem icon="time-outline" label={tutor.experience} />
        <MetaItem icon="laptop-outline" label={tutor.teachingMethod} />
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.salary}>{formatSalary(tutor.expectedSalary)}</Text>
        <View style={styles.detailBtn}>
          <Text style={styles.detailBtnText}>View Details</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.textInverse} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

function MetaItem({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={styles.metaItem}>
      <Ionicons name={icon} size={12} color={Colors.textTertiary} />
      <Text style={styles.metaText} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.md, gap: Spacing.sm, ...Shadow.md },
  header: { flexDirection: 'row', gap: Spacing.sm },
  headerInfo: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  name: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textPrimary, flexShrink: 1 },
  university: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
  dept: { fontSize: Typography.xs, color: Colors.textTertiary },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  tag: { backgroundColor: Colors.primarySurface, paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.full },
  tagText: { fontSize: Typography.xs, color: Colors.primary, fontWeight: Typography.semiBold },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: Typography.xs, color: Colors.textSecondary },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.divider },
  salary: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.primary },
  detailBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.lg },
  detailBtnText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.textInverse },
});
