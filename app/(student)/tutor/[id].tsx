// app/(student)/tutor/[id].tsx — Tutor Details with Reviews + Bookmark
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Modal, Pressable, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../../../components/Avatar';
import { StatusBadge } from '../../../components/StatusBadge';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { StarRatingDisplay, StarRatingInput } from '../../../components/StarRating';
import { getTutorById, getTutorReviews, submitReview } from '../../../services/studentApi';
import { useBookmarks } from '../../../hooks/useBookmarks';
import { useAuth } from '../../../context/AuthContext';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '../../../constants/theme';
import { formatSalary, formatDate } from '../../../utils/format';
import type { Review, TutorProfile } from '../../../types';

export default function TutorDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { isBookmarked, toggleBookmark } = useBookmarks();

  const [tutor, setTutor] = useState<TutorProfile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Review modal state
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [tutorData, reviewData] = await Promise.all([
        getTutorById(id),
        getTutorReviews(id),
      ]);
      setTutor(tutorData);
      setReviews(reviewData);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load tutor profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleSubmitReview() {
    if (reviewRating === 0) { setReviewError('Please select a rating.'); return; }
    if (reviewComment.trim().length < 10) { setReviewError('Comment must be at least 10 characters.'); return; }
    if (!user || !id) return;

    setReviewSubmitting(true);
    setReviewError(null);
    try {
      const newReview = await submitReview(id, user.id, user.name, reviewRating, reviewComment.trim());
      setReviews((prev) => [newReview, ...prev]);
      // Update tutor rating locally
      setTutor((prev) => {
        if (!prev) return prev;
        const total = prev.reviewCount + 1;
        const newAvg = (prev.rating * prev.reviewCount + reviewRating) / total;
        return { ...prev, rating: Math.round(newAvg * 10) / 10, reviewCount: total };
      });
      setReviewModalVisible(false);
      setReviewRating(0);
      setReviewComment('');
      Alert.alert('Thank you!', 'Your review has been submitted.');
    } catch (e) {
      setReviewError(e instanceof Error ? e.message : 'Failed to submit review.');
    } finally {
      setReviewSubmitting(false);
    }
  }

  if (loading) return <LoadingState message="Loading profile..." />;
  if (error) return <ErrorState message={error} onRetry={fetchData} />;
  if (!tutor) return <ErrorState message="Tutor not found." />;

  const bookmarked = isBookmarked(tutor.id);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tutor Profile</Text>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => toggleBookmark(tutor.id)}
          accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Bookmark tutor'}
        >
          <Ionicons
            name={bookmarked ? 'bookmark' : 'bookmark-outline'}
            size={22}
            color={Colors.textInverse}
          />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* ── Profile hero ── */}
        <View style={styles.hero}>
          <Avatar name={tutor.name} photo={tutor.photo} size={80} />
          <View style={styles.heroInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{tutor.name}</Text>
              {tutor.verification.status === 'verified' && <StatusBadge status="verified" />}
            </View>
            <Text style={styles.university}>{tutor.university}</Text>
            <Text style={styles.dept}>{tutor.department} · {tutor.year}</Text>
            {tutor.reviewCount > 0 && (
              <StarRatingDisplay
                rating={tutor.rating}
                reviewCount={tutor.reviewCount}
                size={14}
              />
            )}
          </View>
        </View>

        <View style={styles.content}>
          {/* ── Teaching info ── */}
          <SectionCard title="Teaching Information">
            <InfoRow icon="book-outline"     label="Subjects"        value={tutor.subjects.join(', ')} />
            <InfoRow icon="school-outline"   label="Class Levels"    value={tutor.classLevels.join(', ')} />
            <InfoRow icon="time-outline"     label="Experience"      value={tutor.experience} />
            <InfoRow icon="laptop-outline"   label="Method"          value={tutor.teachingMethod} />
            <InfoRow icon="location-outline" label="Areas"           value={tutor.areas.join(', ')} />
            <InfoRow icon="cash-outline"     label="Expected Salary" value={formatSalary(tutor.expectedSalary)} highlight />
            {tutor.availability.length > 0 && (
              <InfoRow icon="calendar-outline" label="Available Days" value={tutor.availability.join(', ')} />
            )}
          </SectionCard>

          {/* ── About ── */}
          {tutor.bio ? (
            <SectionCard title="About">
              <Text style={styles.bio}>{tutor.bio}</Text>
            </SectionCard>
          ) : null}

          {/* ── Subjects & Class badges ── */}
          <SectionCard title="Subjects Taught">
            <View style={styles.badges}>
              {tutor.subjects.map((s) => (
                <View key={s} style={styles.badge}>
                  <Text style={styles.badgeText}>{s}</Text>
                </View>
              ))}
            </View>
          </SectionCard>

          <SectionCard title="Class Levels">
            <View style={styles.badges}>
              {tutor.classLevels.map((c) => (
                <View key={c} style={[styles.badge, styles.badgeSecondary]}>
                  <Text style={[styles.badgeText, styles.badgeTextSecondary]}>{c}</Text>
                </View>
              ))}
            </View>
          </SectionCard>

          {/* ── Reviews section ── */}
          <View style={styles.reviewsHeader}>
            <View>
              <Text style={styles.reviewsTitle}>Reviews</Text>
              {tutor.reviewCount > 0 && (
                <View style={styles.reviewsSummary}>
                  <StarRatingDisplay rating={tutor.rating} reviewCount={tutor.reviewCount} size={16} />
                </View>
              )}
            </View>
            <TouchableOpacity
              style={styles.writeReviewBtn}
              onPress={() => setReviewModalVisible(true)}
              activeOpacity={0.8}
            >
              <Ionicons name="create-outline" size={14} color={Colors.textInverse} />
              <Text style={styles.writeReviewText}>Write Review</Text>
            </TouchableOpacity>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.noReviews}>
              <Ionicons name="chatbubble-outline" size={32} color={Colors.textTertiary} />
              <Text style={styles.noReviewsText}>No reviews yet. Be the first!</Text>
            </View>
          ) : (
            reviews.map((r) => <ReviewCard key={r.id} review={r} />)
          )}
        </View>

        {/* ── CTA ── */}
        <View style={styles.ctaWrapper}>
          <Pressable style={styles.ctaBtn} onPress={() => router.push('/(student)/create-post')}>
            <Ionicons name="create-outline" size={18} color={Colors.textInverse} />
            <Text style={styles.ctaBtnText}>Post a Tuition Request</Text>
          </Pressable>
          <Text style={styles.ctaHint}>
            Post your requirement and this tutor may apply to your request.
          </Text>
        </View>
      </ScrollView>

      {/* ── Write Review Modal ── */}
      <Modal
        visible={reviewModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewModalVisible(false)}
        statusBarTranslucent
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Write a Review</Text>
              <TouchableOpacity onPress={() => setReviewModalVisible(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>Reviewing {tutor.name}</Text>

            {/* Star input */}
            <Text style={styles.modalLabel}>Your Rating *</Text>
            <StarRatingInput value={reviewRating} onChange={setReviewRating} size={36} />

            {/* Comment */}
            <Text style={[styles.modalLabel, { marginTop: Spacing.base }]}>Your Review *</Text>
            <TextInput
              style={styles.commentInput}
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share your experience with this tutor..."
              placeholderTextColor={Colors.textTertiary}
              multiline
              maxLength={500}
            />
            <Text style={styles.charCount}>{reviewComment.length}/500</Text>

            {reviewError && (
              <Text style={styles.reviewErrorText}>{reviewError}</Text>
            )}

            <Pressable
              style={[styles.submitReviewBtn, reviewSubmitting && { opacity: 0.6 }]}
              onPress={handleSubmitReview}
              disabled={reviewSubmitting}
            >
              {reviewSubmitting
                ? <ActivityIndicator color={Colors.textInverse} />
                : <Text style={styles.submitReviewBtnText}>Submit Review</Text>}
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ── Sub-components ───────────────────────────────────────────────

function ReviewCard({ review }: { review: Review }) {
  return (
    <View style={rcStyles.card}>
      <View style={rcStyles.top}>
        <View style={rcStyles.avatarWrap}>
          <Text style={rcStyles.avatarText}>
            {review.studentName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={rcStyles.meta}>
          <Text style={rcStyles.name}>{review.studentName}</Text>
          <Text style={rcStyles.date}>{formatDate(review.createdAt)}</Text>
        </View>
        <StarRatingDisplay rating={review.rating} showCount={false} size={13} />
      </View>
      <Text style={rcStyles.comment}>{review.comment}</Text>
    </View>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={scStyles.card}>
      <Text style={scStyles.title}>{title}</Text>
      <View style={scStyles.body}>{children}</View>
    </View>
  );
}

function InfoRow({ icon, label, value, highlight = false }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string; value: string; highlight?: boolean;
}) {
  return (
    <View style={irStyles.row}>
      <View style={irStyles.iconWrap}>
        <Ionicons name={icon} size={16} color={Colors.primary} />
      </View>
      <View style={irStyles.content}>
        <Text style={irStyles.label}>{label}</Text>
        <Text style={[irStyles.value, highlight && irStyles.highlight]}>{value}</Text>
      </View>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.primary },
  headerBtn: { width: 36, height: 36, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textInverse },
  hero: { flexDirection: 'row', gap: Spacing.base, padding: Spacing.base, backgroundColor: Colors.primary, paddingTop: 0, paddingBottom: Spacing.xl },
  heroInfo: { flex: 1, gap: 4 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  name: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textInverse, flexShrink: 1 },
  university: { fontSize: Typography.sm, color: Colors.primaryLight, fontWeight: Typography.medium },
  dept: { fontSize: Typography.xs, color: 'rgba(255,255,255,0.7)' },
  content: { padding: Spacing.base, gap: Spacing.md, marginTop: -Spacing.lg },
  bio: { fontSize: Typography.base, color: Colors.textSecondary, lineHeight: 22 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  badge: { backgroundColor: Colors.primarySurface, paddingHorizontal: 12, paddingVertical: 5, borderRadius: Radius.full },
  badgeText: { fontSize: Typography.sm, color: Colors.primary, fontWeight: Typography.semiBold },
  badgeSecondary: { backgroundColor: Colors.background, borderWidth: 1, borderColor: Colors.border },
  badgeTextSecondary: { color: Colors.textSecondary },
  // Reviews
  reviewsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: Spacing.sm },
  reviewsTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  reviewsSummary: { marginTop: 4 },
  writeReviewBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.lg },
  writeReviewText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.textInverse },
  noReviews: { alignItems: 'center', paddingVertical: Spacing.xl, gap: 8 },
  noReviewsText: { fontSize: Typography.base, color: Colors.textTertiary },
  // CTA
  ctaWrapper: { padding: Spacing.base, paddingBottom: Spacing['3xl'], gap: Spacing.sm },
  ctaBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: TouchTarget, backgroundColor: Colors.primary, borderRadius: Radius.lg },
  ctaBtnText: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textInverse },
  ctaHint: { fontSize: Typography.xs, color: Colors.textTertiary, textAlign: 'center' },
  // Modal
  modalBackdrop: { flex: 1, backgroundColor: Colors.modalBackdrop, justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: Colors.surface, borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], padding: Spacing.xl, paddingBottom: Spacing['3xl'] },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  modalTitle: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textPrimary },
  modalSubtitle: { fontSize: Typography.base, color: Colors.textSecondary, marginBottom: Spacing.base },
  modalLabel: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary, marginBottom: 8 },
  commentInput: { backgroundColor: Colors.background, borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border, padding: Spacing.md, fontSize: Typography.base, color: Colors.textPrimary, minHeight: 100, textAlignVertical: 'top' },
  charCount: { fontSize: Typography.xs, color: Colors.textTertiary, textAlign: 'right', marginTop: 4 },
  reviewErrorText: { fontSize: Typography.sm, color: Colors.error, marginTop: Spacing.xs },
  submitReviewBtn: { height: TouchTarget, backgroundColor: Colors.primary, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.base },
  submitReviewBtnText: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textInverse },
});

const rcStyles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.sm, gap: Spacing.sm, ...Shadow.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatarWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textInverse },
  meta: { flex: 1 },
  name: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  date: { fontSize: Typography.xs, color: Colors.textTertiary },
  comment: { fontSize: Typography.base, color: Colors.textSecondary, lineHeight: 21 },
});

const scStyles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, ...Shadow.sm },
  title: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textPrimary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.sm },
  body: { gap: Spacing.sm },
});

const irStyles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  iconWrap: { width: 28, height: 28, borderRadius: Radius.md, backgroundColor: Colors.primarySurface, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  content: { flex: 1 },
  label: { fontSize: Typography.xs, color: Colors.textTertiary, marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.3 },
  value: { fontSize: Typography.base, color: Colors.textPrimary, fontWeight: Typography.medium },
  highlight: { color: Colors.primary, fontWeight: Typography.bold, fontSize: Typography.md },
});
