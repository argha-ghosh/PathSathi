// app/(student)/tutor/[id].tsx
// Tutor detail — GET /api/tutors/:id.
// Reviews: GET /api/tutors/:id/reviews + GET /api/tutors/:id/can-review.
// The review form shows only when the student has an accepted application
// from this tutor (can-review returns { allowed: true }).
// After a successful submit the new review and updated average appear
// immediately without reloading the tutor.
// No booking modal, no photo, no teaching method: none of those exist
// in the database.

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useSavedTutors } from '../../../hooks/useSavedTutors';
import { useReviews } from '../../../hooks/useReviews';
import { useMyReports } from '../../../hooks/useMyReports';
import { getTutorById } from '../../../services/studentApi';
import { ReportModal } from '../../../components/student/ReportModal';
import type { TutorProfilePublic } from '../../../types/student';
import {
  Colors, Radius, Shadow, Spacing, TouchTarget, Typography,
} from '../../../constants/theme';
import { formatSalary, getInitials, timeAgo } from '../../../utils/format';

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
        <Pressable style={styles.retryBtn} onPress={load}
          accessibilityRole="button" accessibilityLabel="Retry loading tutor">
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return <TutorDetailLoaded tutor={tutor} saved={saved} />;
}

// Separated so useReviews is only called once the tutor is known.
function TutorDetailLoaded({
  tutor,
  saved,
}: {
  tutor: TutorProfilePublic;
  saved: ReturnType<typeof useSavedTutors>;
}) {
  const reviews = useReviews(tutor.id, tutor.rating, tutor.reviewCount);
  const reportHook = useMyReports();
  const [reportVisible, setReportVisible] = useState(false);
  const isSaved = saved.isSaved(tutor.id);
  const headline = tutor.university || tutor.education || '';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}
          accessibilityLabel="Go back" accessibilityRole="button">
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
        <Pressable
          style={styles.reportBtn}
          onPress={() => setReportVisible(true)}
          accessibilityLabel="Report this tutor"
          accessibilityRole="button"
        >
          <Ionicons name="flag-outline" size={20} color={Colors.rejected} />
        </Pressable>
      </View>

      <ReportModal
        visible={reportVisible}
        tutorName={tutor.name}
        submitting={reportHook.submitting}
        submitError={reportHook.submitError}
        onClose={() => { setReportVisible(false); reportHook.clearSubmitError(); }}
        onSubmit={async (reason, details) =>
          reportHook.submit({ targetType: 'user', targetId: tutor.id, reason, details })
        }
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={60}
      >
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
              <Text style={styles.dept}>
                {[tutor.department, tutor.year].filter(Boolean).join(' · ')}
              </Text>
            ) : null}

            <View style={styles.statsRow}>
              <StatBox
                icon="star"
                iconColor="#F59E0B"
                value={reviews.reviewCount > 0 ? reviews.rating.toFixed(1) : 'New'}
                label={`${reviews.reviewCount} review${reviews.reviewCount !== 1 ? 's' : ''}`}
              />
              <View style={styles.statDivider} />
              <StatBox
                icon="cash-outline"
                iconColor={Colors.primary}
                value={formatSalary(tutor.expectedSalary)}
                label="per month"
              />
              <View style={styles.statDivider} />
              <StatBox
                icon="time-outline"
                iconColor={Colors.primary}
                value={tutor.availability.length > 0 ? tutor.availability.join(', ') : 'Flexible'}
                label="availability"
              />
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

          {/* Reviews list */}
          <Section title={`Reviews (${reviews.reviewCount})`}>
            {reviews.status === 'loading' ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : reviews.status === 'error' ? (
              <View style={styles.reviewsError}>
                <Text style={styles.reviewsErrorText}>{reviews.error}</Text>
                <Pressable onPress={reviews.refetch} accessibilityRole="button"
                  accessibilityLabel="Retry loading reviews">
                  <Text style={styles.reviewsRetry}>Retry</Text>
                </Pressable>
              </View>
            ) : reviews.reviews.length === 0 ? (
              <Text style={styles.noReviews}>No reviews yet. Be the first!</Text>
            ) : (
              reviews.reviews.map((rev) => (
                <View key={rev.id} style={styles.reviewCard}>
                  <View style={styles.reviewHeader}>
                    <Text style={styles.reviewerName}>{rev.studentName}</Text>
                    <StarRow rating={rev.rating} size={12} />
                    <Text style={styles.reviewDate}>{timeAgo(rev.createdAt)}</Text>
                  </View>
                  <Text style={styles.reviewComment}>{rev.comment}</Text>
                </View>
              ))
            )}
          </Section>

          {/* Review form — shown only when allowed */}
          {reviews.status === 'success' && reviews.canReview && !reviews.submitted ? (
            <ReviewForm
              submitting={reviews.submitting}
              submitError={reviews.submitError}
              onSubmit={reviews.submit}
              onClearError={reviews.clearSubmitError}
            />
          ) : reviews.submitted ? (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.accepted} />
              <Text style={styles.successText}>Review submitted! Thank you.</Text>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// ReviewForm
// ---------------------------------------------------------------------------

function ReviewForm({
  submitting, submitError, onSubmit, onClearError,
}: {
  submitting: boolean;
  submitError: string | null;
  onSubmit: (rating: number, comment: string) => Promise<boolean>;
  onClearError: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleSubmit() {
    setLocalError(null);
    if (rating === 0) { setLocalError('Please select a star rating.'); return; }
    if (comment.trim().length < 10) { setLocalError('Comment must be at least 10 characters.'); return; }
    if (comment.trim().length > 500) { setLocalError('Comment must be at most 500 characters.'); return; }
    await onSubmit(rating, comment.trim());
  }

  const error = localError ?? submitError;

  return (
    <Section title="Write a Review">
      {/* Star selector */}
      <View style={formStyles.starRow} accessibilityLabel="Select a star rating">
        {[1, 2, 3, 4, 5].map((s) => (
          <Pressable
            key={s}
            onPress={() => { setRating(s); setLocalError(null); onClearError(); }}
            accessibilityRole="button"
            accessibilityLabel={`${s} star${s !== 1 ? 's' : ''}`}
            accessibilityState={{ selected: s <= rating }}
          >
            <Ionicons
              name={s <= rating ? 'star' : 'star-outline'}
              size={36}
              color={s <= rating ? '#F59E0B' : Colors.border}
            />
          </Pressable>
        ))}
      </View>

      <TextInput
        style={formStyles.input}
        value={comment}
        onChangeText={(t) => { setComment(t); setLocalError(null); onClearError(); }}
        placeholder="Share your experience with this tutor (10–500 chars)…"
        placeholderTextColor={Colors.textTertiary}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        accessibilityLabel="Review comment"
      />

      {error ? <Text style={formStyles.errorText}>{error}</Text> : null}

      <Pressable
        style={[formStyles.submitBtn, (submitting || rating === 0) && { opacity: 0.7 }]}
        onPress={handleSubmit}
        disabled={submitting}
        accessibilityRole="button"
        accessibilityLabel="Submit review"
      >
        {submitting
          ? <ActivityIndicator size="small" color={Colors.textInverse} />
          : <Text style={formStyles.submitBtnText}>Submit Review</Text>}
      </Pressable>
    </Section>
  );
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function StarRow({ rating, size }: { rating: number; size: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Ionicons key={s} name="star" size={size} color={s <= rating ? '#F59E0B' : Colors.border} />
      ))}
    </View>
  );
}

function StatBox({
  icon, iconColor, value, label,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconColor: string;
  value: string;
  label: string;
}) {
  return (
    <View style={styles.statBox}>
      <Ionicons name={icon} size={16} color={iconColor} />
      <Text style={styles.statValue} numberOfLines={1}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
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

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  errorText: { fontSize: Typography.base, color: Colors.error, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.sm,
    backgroundColor: Colors.primary, borderRadius: Radius.lg,
  },
  retryText: { fontSize: Typography.base, color: Colors.textInverse, fontWeight: Typography.semiBold },
  topBar: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.sm, paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  backBtn: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  topBarTitle: {
    flex: 1, textAlign: 'center',
    fontSize: Typography.lg, fontWeight: Typography.semiBold, color: Colors.textPrimary,
  },
  bookmarkBtn: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  reportBtn: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingBottom: Spacing['4xl'] },
  profileCard: {
    backgroundColor: Colors.surface, alignItems: 'center',
    padding: Spacing.xl, borderBottomWidth: 1, borderBottomColor: Colors.border, gap: Spacing.xs,
  },
  avatarLg: {
    width: 80, height: 80, borderRadius: Radius.full,
    backgroundColor: Colors.primarySurface, alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  avatarText: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.primary },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textPrimary },
  verifiedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: Colors.acceptedSurface, borderWidth: 1, borderColor: Colors.acceptedBorder,
    borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 2,
  },
  verifiedText: { fontSize: Typography.xs, color: Colors.accepted, fontWeight: Typography.semiBold },
  uni: { fontSize: Typography.sm, color: Colors.textSecondary, textAlign: 'center' },
  dept: { fontSize: Typography.sm, color: Colors.textTertiary },
  statsRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: Spacing.md,
    backgroundColor: Colors.background, borderRadius: Radius.lg, padding: Spacing.md,
    borderWidth: 1, borderColor: Colors.border, width: '100%',
  },
  statBox: { flex: 1, alignItems: 'center', gap: 2 },
  statDivider: { width: 1, height: 36, backgroundColor: Colors.border },
  statValue: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary },
  statLabel: { fontSize: Typography.xs, color: Colors.textTertiary },
  bioText: { fontSize: Typography.base, color: Colors.textSecondary, lineHeight: Typography.base * 1.6 },
  reviewsError: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  reviewsErrorText: { flex: 1, fontSize: Typography.sm, color: Colors.error },
  reviewsRetry: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.primary },
  noReviews: {
    fontSize: Typography.base, color: Colors.textTertiary,
    textAlign: 'center', paddingVertical: Spacing.base,
  },
  reviewCard: {
    backgroundColor: Colors.background, borderRadius: Radius.md, padding: Spacing.md,
    marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.border, gap: Spacing.xs,
  },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  reviewerName: {
    fontWeight: Typography.semiBold, fontSize: Typography.sm, color: Colors.textPrimary, flex: 1,
  },
  reviewDate: { fontSize: Typography.xs, color: Colors.textTertiary },
  reviewComment: {
    fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: Typography.sm * 1.5,
  },
  successBanner: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.acceptedSurface, borderRadius: Radius.lg,
    padding: Spacing.md, marginHorizontal: Spacing.base,
    borderWidth: 1, borderColor: Colors.acceptedBorder, marginBottom: Spacing.base,
  },
  successText: { fontSize: Typography.base, color: Colors.accepted, fontWeight: Typography.semiBold },
});

const sectionStyles = StyleSheet.create({
  wrapper: {
    marginHorizontal: Spacing.base, marginTop: Spacing.lg,
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.base, borderWidth: 1, borderColor: Colors.border,
    ...Shadow.sm, gap: Spacing.sm,
  },
  title: {
    fontSize: Typography.lg, fontWeight: Typography.bold,
    color: Colors.textPrimary, marginBottom: Spacing.xs,
  },
});

const infoStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, paddingVertical: 4 },
  icon: { marginTop: 2 },
  label: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary, width: 90 },
  value: { flex: 1, fontSize: Typography.sm, color: Colors.textSecondary },
});

const formStyles = StyleSheet.create({
  starRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  input: {
    backgroundColor: Colors.background, borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, padding: Spacing.md,
    fontSize: Typography.base, color: Colors.textPrimary,
    minHeight: 100, marginBottom: Spacing.sm,
  },
  errorText: { fontSize: Typography.xs, color: Colors.error, marginBottom: Spacing.sm },
  submitBtn: {
    height: TouchTarget, backgroundColor: Colors.primary,
    borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center',
  },
  submitBtnText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textInverse },
});
