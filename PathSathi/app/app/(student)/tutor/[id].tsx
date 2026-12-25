// app/(student)/tutor/[id].tsx
// Tutor detail — GET /api/tutors/:id.
// Shows the Verified badge from is_verified (via verification.status) and
// falls back to education when university is empty. Photo, teaching method,
// the booking modal and the mock review form are intentionally absent:
// none of that exists in the database / approved scope. Reviews come back
// with the N1 branch.

import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useSavedTutors } from '../../../hooks/useSavedTutors';
import { getTutorById } from '../../../services/studentApi';
import type { TutorProfilePublic } from '../../../types/student';
import {
  Colors, Radius, Shadow, Spacing, TouchTarget, Typography,
} from '../../../constants/theme';
import { formatSalary, getInitials } from '../../../utils/format';

export default function TutorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const saved = useSavedTutors();

  const [tutor, setTutor] = React.useState<TutorProfilePublic | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getTutorById(String(id));
      setTutor(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tutor.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => { void load(); }, [load]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (error || !tutor) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={40} color={Colors.error} />
        <Text style={styles.errorText}>{error ?? 'Tutor not found.'}</Text>
        <Pressable
          style={styles.retryBtn}
          onPress={load}
          accessibilityRole="button"
          accessibilityLabel="Retry loading tutor"
        >
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  const isSaved = saved.isSaved(tutor.id);
  const headline = tutor.university || tutor.education || '';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Sticky top bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>Tutor Profile</Text>
        <Pressable
          style={styles.bookmarkBtn}
          onPress={() => void saved.toggle(tutor.id)}
          disabled={saved.mutatingId === tutor.id}
          accessibilityLabel={isSaved ? 'Remove bookmark' : 'Bookmark tutor'}
          accessibilityRole="button"
        >
          {saved.mutatingId === tutor.id ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={isSaved ? Colors.primary : Colors.textSecondary}
            />
          )}
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Profile card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarLg}>
            <Text style={styles.avatarText}>{getInitials(tutor.name)}</Text>
          </View>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{tutor.name}</Text>
            {tutor.verification.status === 'verified' && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={12} color={Colors.accepted} />
                <Text style={styles.verifiedText}>Verified</Text>
              </View>
            )}
          </View>
          <Text style={styles.uni}>{headline}</Text>
          {(tutor.department || tutor.year) ? (
            <Text style={styles.dept}>{[tutor.department, tutor.year].filter(Boolean).join(' · ')}</Text>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Ionicons name="star" size={16} color="#F59E0B" />
              <Text style={styles.statValue}>
                {tutor.reviewCount > 0 ? tutor.rating.toFixed(1) : 'New'}
              </Text>
              <Text style={styles.statLabel}>{tutor.reviewCount} reviews</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="cash-outline" size={16} color={Colors.primary} />
              <Text style={styles.statValue}>{formatSalary(tutor.expectedSalary)}</Text>
              <Text style={styles.statLabel}>per month</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="time-outline" size={16} color={Colors.primary} />
              <Text style={styles.statValue} numberOfLines={1}>
                {tutor.availability.join(', ') || 'Flexible'}
              </Text>
              <Text style={styles.statLabel}>availability</Text>
            </View>
          </View>
        </View>

        {/* Bio */}
        {tutor.bio ? (
          <Section title="About">
            <Text style={styles.bioText}>{tutor.bio}</Text>
          </Section>
        ) : null}

        {/* Experience */}
        {tutor.experience ? (
          <Section title="Experience">
            <Text style={styles.bioText}>{tutor.experience}</Text>
          </Section>
        ) : null}

        {/* Teaching details */}
        <Section title="Teaching Details">
          <InfoRow icon="book-outline" label="Subjects" value={tutor.subjects.join(', ')} />
          <InfoRow icon="school-outline" label="Class Levels" value={tutor.classLevels.join(', ')} />
          <InfoRow icon="location-outline" label="Areas" value={tutor.areas.join(', ')} />
          {tutor.availability.length > 0 ? (
            <InfoRow icon="time-outline" label="Availability" value={tutor.availability.join(', ')} />
          ) : null}
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={sectionStyles.wrapper}>
      <Text style={sectionStyles.title}>{title}</Text>
      {children}
    </View>
  );
}

function InfoRow({
  icon, label, value,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}) {
  return (
    <View style={infoStyles.row}>
      <Ionicons name={icon} size={16} color={Colors.primary} style={infoStyles.icon} />
      <Text style={infoStyles.label}>{label}:</Text>
      <Text style={infoStyles.value} numberOfLines={2}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  errorText: { fontSize: Typography.base, color: Colors.error, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
  },
  retryText: { fontSize: Typography.base, color: Colors.textInverse, fontWeight: Typography.semiBold },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: Typography.lg,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  bookmarkBtn: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: Spacing['4xl'] },
  profileCard: {
    backgroundColor: Colors.surface,
    alignItems: 'center',
    padding: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.xs,
  },
  avatarLg: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  avatarText: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.primary },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textPrimary },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.acceptedSurface,
    borderWidth: 1,
    borderColor: Colors.acceptedBorder,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  verifiedText: { fontSize: Typography.xs, color: Colors.accepted, fontWeight: Typography.semiBold },
  uni: { fontSize: Typography.sm, color: Colors.textSecondary, textAlign: 'center' },
  dept: { fontSize: Typography.sm, color: Colors.textTertiary },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    width: '100%',
  },
  statBox: { flex: 1, alignItems: 'center', gap: 2 },
  statDivider: { width: 1, height: 36, backgroundColor: Colors.border },
  statValue: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  statLabel: { fontSize: Typography.xs, color: Colors.textTertiary },
  bioText: { fontSize: Typography.base, color: Colors.textSecondary, lineHeight: Typography.base * 1.6 },
});

const sectionStyles = StyleSheet.create({
  wrapper: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
    gap: Spacing.sm,
  },
  title: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
});

const infoStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingVertical: 4 },
  icon: { marginTop: 2 },
  label: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary, width: 90 },
  value: { flex: 1, fontSize: Typography.sm, color: Colors.textSecondary },
});
