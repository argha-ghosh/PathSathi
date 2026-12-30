import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReportModal } from '../../../components/student/ReportModal';
import { useMyReports } from '../../../hooks/useMyReports';
import { confirmAction } from '../../../utils/confirm';
import { ErrorState } from '../../../components/tutor/ErrorState';
import { LoadingState } from '../../../components/tutor/LoadingState';
import { StatusBadge } from '../../../components/tutor/StatusBadge';
import { useApply } from '../../../hooks/useApply';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { useTuitionPost } from '../../../hooks/useTuitionPost';
import { formatDate, formatSalary } from '../../../utils/format';
import { validateApplyMessage } from '../../../utils/validation';

import {
    Colors,
    Radius,
    Shadow,
    Spacing,
    TouchTarget,
    Typography,
} from '../../../constants/theme';

export default function TuitionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post, loading, error, refetch } = useTuitionPost(id);

  const {
    existingApplication,
    checkingExisting,
    refreshExisting,
    applying,
    applyError,
    apply,
    withdrawing,
    withdrawError,
    withdraw,
  } = useApply(id);

  const reportHook = useMyReports();
  const [reportVisible, setReportVisible] = React.useState(false);

  const [message,      setMessage]      = React.useState('');
  const [messageError, setMessageError] = React.useState<string | null>(null);

  // ── Keep the keyboard off the message box and Submit button ────────────
  // On Android (edge-to-edge) the window no longer shrinks for the keyboard,
  // so we add the keyboard's height as bottom space and scroll to the end,
  // where the Apply form is. Works the same on iOS.
  const scrollRef = useRef<ScrollView>(null);
  const keyboardHeight = useKeyboardHeight();
  useEffect(() => {
    if (keyboardHeight > 0) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }, [keyboardHeight]);

  // ── Load / refresh my application for this post on every focus ─────────
  // useTuitionPost refreshes the post itself on focus; this does the same for
  // my application, so coming back from My Applications (after withdrawing
  // there) shows the Apply form again.
  useFocusEffect(
    useCallback(() => {
      void refreshExisting();
    }, [refreshExisting]),
  );

  // ── Apply handler ───────────────────────────────────────────────────────
  const handleApply = useCallback(async () => {
    if (applying) return;
    const err = validateApplyMessage(message);
    if (err) { setMessageError(err); return; }
    setMessageError(null);
    const ok = await apply(message);
    // On failure the typed message stays so I can fix it and try again.
    if (ok) setMessage('');
  }, [applying, message, apply]);

  // ── Withdraw handler — asks for confirmation first ──────────────────────
  const handleWithdraw = useCallback(() => {
    if (!existingApplication || withdrawing) return;
    confirmAction({
      title: 'Withdraw Application',
      message: 'Are you sure you want to withdraw this application? You can apply again afterwards.',
      confirmText: 'Withdraw',
      destructive: true,
      onConfirm: () => { void withdraw(); },
    });
  }, [existingApplication, withdrawing, withdraw]);

  // ── Render guards ────────────────────────────────────────────────────────
  if (loading || checkingExisting) return <LoadingState message="Loading tuition post…" />;

  if (error) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ErrorState message={error} onRetry={refetch} />
      </SafeAreaView>
    );
  }

  if (!post) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.notFound}>
          <Ionicons name="document-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.notFoundTitle}>Post Not Found</Text>
          <Text style={styles.notFoundSub}>This tuition post may have been removed.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isClosed       = post.status === 'closed';
  const alreadyApplied = existingApplication !== null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        // While the keyboard is open, add its height as extra space at the
        // bottom so the message box and Submit button can scroll above it.
        contentContainerStyle={[
          styles.scrollContent,
          keyboardHeight > 0 && { paddingBottom: keyboardHeight + Spacing.base },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.subjectList}>
              {post.subjects.map((subject) => (
                <View key={subject} style={styles.subjectPill}>
                  <Text style={styles.subjectPillText}>{subject}</Text>
                </View>
              ))}
            </View>
            {isClosed ? (
              <View style={styles.closedBadge}>
                <Text style={styles.closedBadgeText}>Closed</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.heroTitle}>{post.title}</Text>
          <Text style={styles.heroGuardian}>Posted by {post.guardianName}</Text>
          <Text style={styles.heroDate}>{formatDate(post.createdAt)}</Text>
          <TouchableOpacity
            style={styles.reportButton}
            onPress={() => setReportVisible(true)}
            activeOpacity={0.8}
            accessibilityLabel="Report this post"
            accessibilityRole="button"
          >
            <Ionicons name="flag-outline" size={16} color={Colors.rejected} />
            <Text style={styles.reportButtonText}>Report this post</Text>
          </TouchableOpacity>
        </View>

        {/* Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.detailsGrid}>
            <DetailRow icon="school-outline"   label="Class Level" value={post.classLevel} />
            <DetailRow icon="location-outline" label="Area"        value={post.area} />
            <DetailRow icon="cash-outline"     label="Salary"      value={formatSalary(post.salary)} />
            <DetailRow icon="calendar-outline" label="Days / Week" value={`${post.daysPerWeek} days`} />
          </View>
        </View>

        {/* Description */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.descriptionText}>{post.description}</Text>
        </View>

        {/* Apply / status section
            1. I already applied → my status (even if the post closed later)
            2. Post closed       → closed notice
            3. Otherwise         → Apply form */}
        <View style={styles.section}>
          {alreadyApplied ? (
            <AlreadyAppliedSection
              status={existingApplication!.status}
              appliedAt={existingApplication!.appliedAt}
              withdrawing={withdrawing}
              withdrawError={withdrawError}
              onWithdraw={handleWithdraw}
            />
          ) : isClosed ? (
            <View style={styles.closedNotice}>
              <Ionicons name="lock-closed-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.closedNoticeText}>
                This tuition is no longer accepting applications.
              </Text>
            </View>
          ) : (
            <ApplyForm
              message={message}
              messageError={messageError ?? applyError}
              applying={applying}
              onChange={(text) => { setMessage(text); if (messageError) setMessageError(null); }}
              onSubmit={handleApply}
            />
          )}
        </View>
      </ScrollView>

      <ReportModal
        visible={reportVisible}
        tutorName="this post"
        submitting={reportHook.submitting}
        submitError={reportHook.submitError}
        onClose={() => { setReportVisible(false); reportHook.clearSubmitError(); }}
        onSubmit={(reason, details) =>
          reportHook.submit({ targetType: 'post', targetId: post.id, reason, details })
        }
      />
    </SafeAreaView>
  );
}

// ── DetailRow ────────────────────────────────────────────────────────────
interface DetailRowProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}
function DetailRow({ icon, label, value }: DetailRowProps) {
  return (
    <View style={detailStyles.row}>
      <View style={detailStyles.iconWrap}>
        <Ionicons name={icon} size={16} color={Colors.primary} />
      </View>
      <View style={detailStyles.labelWrap}>
        <Text style={detailStyles.label}>{label}</Text>
        <Text style={detailStyles.value}>{value}</Text>
      </View>
    </View>
  );
}

// ── ApplyForm ────────────────────────────────────────────────────────────
interface ApplyFormProps {
  message: string;
  messageError: string | null;
  applying: boolean;
  onChange: (text: string) => void;
  onSubmit: () => void;
}
function ApplyForm({ message, messageError, applying, onChange, onSubmit }: ApplyFormProps) {
  const MAX = 300;
  return (
    <View style={applyStyles.wrapper}>
      <Text style={applyStyles.title}>Apply for this Tuition</Text>
      <Text style={applyStyles.subtitle}>
        Write a short message to introduce yourself to the guardian.
      </Text>
      <View style={applyStyles.inputWrapper}>
        <TextInput
          style={[applyStyles.input, messageError ? applyStyles.inputError : null]}
          value={message}
          onChangeText={onChange}
          placeholder="Tell the guardian about your experience and why you're a good fit… (min 20 chars)"
          placeholderTextColor={Colors.textTertiary}
          multiline
          maxLength={MAX + 50}
          editable={!applying}
          selectionColor={Colors.primary}
          textAlignVertical="top"
          accessibilityLabel="Application message"
          accessibilityHint="Minimum 20, maximum 300 characters"
        />
        <Text style={[applyStyles.charCount, message.length > MAX && applyStyles.charCountOver]}>
          {message.length}/{MAX}
        </Text>
      </View>
      {messageError ? (
        <Text style={applyStyles.errorText} accessibilityRole="alert">{messageError}</Text>
      ) : null}
      <TouchableOpacity
        style={[applyStyles.submitButton, applying && applyStyles.submitDisabled]}
        onPress={onSubmit}
        disabled={applying}
        activeOpacity={0.85}
        accessibilityLabel="Apply to this tuition"
        accessibilityRole="button"
      >
        {applying ? (
          <ActivityIndicator size="small" color={Colors.textInverse} />
        ) : (
          <>
            <Ionicons name="send-outline" size={16} color={Colors.textInverse} />
            <Text style={applyStyles.submitText}>Submit Application</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

// ── AlreadyAppliedSection ────────────────────────────────────────────────
interface AlreadyAppliedSectionProps {
  status: import('../../../types/tutor').ApplicationStatus;
  appliedAt: string;
  withdrawing: boolean;
  withdrawError: string | null;
  onWithdraw: () => void;
}
function AlreadyAppliedSection({
  status,
  appliedAt,
  withdrawing,
  withdrawError,
  onWithdraw,
}: AlreadyAppliedSectionProps) {
  return (
    <View style={appliedStyles.wrapper}>
      <View style={appliedStyles.row}>
        <View style={appliedStyles.iconWrap}>
          <Ionicons name="checkmark-circle" size={24} color={Colors.accepted} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={appliedStyles.title}>Application Submitted</Text>
          <Text style={appliedStyles.sub}>Applied on {formatDate(appliedAt)}</Text>
        </View>
        <StatusBadge status={status} />
      </View>

      {/* Withdraw error from server */}
      {withdrawError ? (
        <View style={appliedStyles.errorBox}>
          <Ionicons name="alert-circle-outline" size={14} color={Colors.error} />
          <Text style={appliedStyles.errorText} accessibilityRole="alert">
            {withdrawError}
          </Text>
        </View>
      ) : null}

      <View style={appliedStyles.buttonRow}>
        {/* Only a pending application can be withdrawn */}
        {status === 'pending' ? (
          <TouchableOpacity
            style={[appliedStyles.withdrawButton, withdrawing && appliedStyles.buttonDisabled]}
            onPress={onWithdraw}
            disabled={withdrawing}
            activeOpacity={0.8}
            accessibilityLabel="Withdraw application"
            accessibilityRole="button"
          >
            {withdrawing ? (
              <ActivityIndicator size="small" color={Colors.rejected} />
            ) : (
              <>
                <Ionicons name="close-circle-outline" size={15} color={Colors.rejected} />
                <Text style={appliedStyles.withdrawText}>Withdraw</Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={appliedStyles.viewButton}
          onPress={() => router.push('/(tutor)/applications')}
          activeOpacity={0.85}
          accessibilityLabel="View my applications"
          accessibilityRole="button"
        >
          <Ionicons name="document-text-outline" size={16} color={Colors.primary} />
          <Text style={appliedStyles.viewButtonText}>View My Applications</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    minHeight: TouchTarget,
  },
  reportButtonText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.rejected,
  },
  safe:            { flex: 1, backgroundColor: Colors.background },
  scroll:          { flex: 1 },
  scrollContent:   { paddingBottom: Spacing['4xl'] },
  heroCard: {
    backgroundColor: Colors.surface,
    padding: Spacing.base,
    gap: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  heroTopRow:      { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, flexWrap: 'wrap' },
  subjectList:     { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginRight: Spacing.sm },
  subjectPill:     { backgroundColor: Colors.primarySurface, paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.full },
  subjectPillText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.primary },
  closedBadge:     { backgroundColor: Colors.background, paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.border },
  closedBadgeText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.textSecondary },
  heroTitle:       { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.textPrimary, letterSpacing: -0.3, lineHeight: Typography['2xl'] * Typography.lineHeightNormal, marginTop: Spacing.xs },
  heroGuardian:    { fontSize: Typography.base, color: Colors.textSecondary, marginTop: 2 },
  heroDate:        { fontSize: Typography.sm, color: Colors.textTertiary },
  section:         { paddingHorizontal: Spacing.base, paddingTop: Spacing.xl },
  sectionTitle:    { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.sm },
  detailsGrid:     { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: Colors.border },
  descriptionText: { fontSize: Typography.base, color: Colors.textSecondary, lineHeight: Typography.base * Typography.lineHeightRelaxed },
  closedNotice:    { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.background, borderRadius: Radius.lg, padding: Spacing.base, borderWidth: 1, borderColor: Colors.border },
  closedNoticeText:{ flex: 1, fontSize: Typography.base, color: Colors.textSecondary },
  notFound:        { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing['2xl'] },
  notFoundTitle:   { fontSize: Typography.xl, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  notFoundSub:     { fontSize: Typography.base, color: Colors.textSecondary, textAlign: 'center' },
});

const detailStyles = StyleSheet.create({
  row:       { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  iconWrap:  { width: 32, height: 32, borderRadius: Radius.md, backgroundColor: Colors.primarySurface, alignItems: 'center', justifyContent: 'center' },
  labelWrap: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label:     { fontSize: Typography.sm, color: Colors.textSecondary },
  value:     { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary, textAlign: 'right', flex: 1, marginLeft: Spacing.sm },
});

const applyStyles = StyleSheet.create({
  wrapper:       { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, gap: Spacing.md, borderWidth: 1, borderColor: Colors.border, ...Shadow.sm },
  title:         { fontSize: Typography.lg, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  subtitle:      { fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: Typography.sm * Typography.lineHeightNormal, marginTop: -Spacing.xs },
  inputWrapper:  { position: 'relative' },
  input:         { borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.md, padding: Spacing.md, fontSize: Typography.base, color: Colors.textPrimary, minHeight: 120, backgroundColor: Colors.background },
  inputError:    { borderColor: Colors.error, backgroundColor: Colors.errorSurface },
  charCount:     { position: 'absolute', bottom: Spacing.xs, right: Spacing.sm, fontSize: Typography.xs, color: Colors.textTertiary },
  charCountOver: { color: Colors.error },
  errorText:     { fontSize: Typography.xs, color: Colors.error, marginTop: -Spacing.xs },
  submitButton:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, backgroundColor: Colors.primary, borderRadius: Radius.lg, height: TouchTarget },
  submitDisabled:{ opacity: 0.7 },
  submitText:    { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textInverse },
});

const appliedStyles = StyleSheet.create({
  wrapper:        { backgroundColor: Colors.acceptedSurface, borderRadius: Radius.xl, padding: Spacing.base, gap: Spacing.md, borderWidth: 1, borderColor: Colors.acceptedBorder },
  row:            { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  iconWrap:       { width: 40, height: 40, borderRadius: Radius.full, backgroundColor: Colors.successSurface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.acceptedBorder },
  title:          { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  sub:            { fontSize: Typography.sm, color: Colors.textSecondary },
  errorBox:       { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, backgroundColor: Colors.errorSurface, borderRadius: Radius.md, padding: Spacing.sm, borderWidth: 1, borderColor: Colors.rejectedBorder },
  errorText:      { flex: 1, fontSize: Typography.xs, color: Colors.error },
  buttonRow:      { flexDirection: 'row', gap: Spacing.sm },
  withdrawButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, height: TouchTarget, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.rejectedBorder, backgroundColor: Colors.rejectedSurface },
  buttonDisabled: { opacity: 0.6 },
  withdrawText:   { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.rejected },
  viewButton:     { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, height: TouchTarget, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.primaryLight, backgroundColor: Colors.surface },
  viewButtonText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.primary },
});
