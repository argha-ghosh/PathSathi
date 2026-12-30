// components/student/ReportModal.tsx
// Reusable modal for filing a report against a tutor or a tuition post.
// Triggered from the tutor detail screen top bar, from the applicants modal on
// the My Posts screen, and from the tutor's tuition post screen.
//
// Reasons (matching the server's REPORT_REASONS constant):
//   fake_profile | scam_or_advance_fee | inappropriate_content | other
// "Other" requires at least 10 characters of detail.

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import type { ReportReason } from '../../types/student';
import {
  Colors, Radius, Spacing, TouchTarget, Typography,
} from '../../constants/theme';

const REASON_OPTIONS: { value: ReportReason; label: string }[] = [
  { value: 'fake_profile',          label: 'Fake Profile' },
  { value: 'scam_or_advance_fee',   label: 'Scam / Advance Fee' },
  { value: 'inappropriate_content', label: 'Inappropriate Content' },
  { value: 'other',                 label: 'Other' },
];

interface Props {
  visible: boolean;
  tutorName: string;
  submitting: boolean;
  submitError: string | null;
  onClose: () => void;
  onSubmit: (reason: ReportReason, details: string | undefined) => Promise<boolean>;
}

export function ReportModal({ visible, tutorName, submitting, submitError, onClose, onSubmit }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  function reset() {
    setReason(null);
    setDetails('');
    setLocalError(null);
    setSubmitted(false);
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function handleSubmit() {
    setLocalError(null);
    if (!reason) { setLocalError('Please select a reason.'); return; }
    if (reason === 'other' && details.trim().length < 10) {
      setLocalError('Please provide at least 10 characters of detail for "Other".');
      return;
    }
    const ok = await onSubmit(reason, reason === 'other' ? details.trim() : undefined);
    if (ok) setSubmitted(true);
  }

  const error = localError ?? submitError;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>Report {tutorName}</Text>
          <Pressable onPress={handleClose} style={styles.closeBtn}
            accessibilityLabel="Close report form" accessibilityRole="button">
            <Ionicons name="close" size={24} color={Colors.textPrimary} />
          </Pressable>
        </View>

        {submitted ? (
          <View style={styles.successState}>
            <Ionicons name="checkmark-circle" size={64} color={Colors.accepted} />
            <Text style={styles.successTitle}>Report Submitted</Text>
            <Text style={styles.successSub}>
              Your report has been received. Our moderation team will review it.
            </Text>
            <Pressable style={styles.doneBtn} onPress={handleClose}
              accessibilityRole="button" accessibilityLabel="Done">
              <Text style={styles.doneBtnText}>Done</Text>
            </Pressable>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={40}
          >
            <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.fieldLabel}>Reason</Text>
              {REASON_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.value}
                  style={[styles.reasonChip, reason === opt.value && styles.reasonChipActive]}
                  onPress={() => { setReason(opt.value); setLocalError(null); }}
                  accessibilityRole="button"
                  accessibilityLabel={opt.label}
                  accessibilityState={{ selected: reason === opt.value }}
                >
                  <Ionicons
                    name={reason === opt.value ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={reason === opt.value ? Colors.primary : Colors.textTertiary}
                  />
                  <Text style={[styles.reasonLabel, reason === opt.value && styles.reasonLabelActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}

              {reason === 'other' && (
                <View style={styles.detailsWrapper}>
                  <Text style={styles.fieldLabel}>Details (required)</Text>
                  <TextInput
                    style={styles.detailsInput}
                    value={details}
                    onChangeText={(t) => { setDetails(t); setLocalError(null); }}
                    placeholder="Describe the issue in at least 10 characters…"
                    placeholderTextColor={Colors.textTertiary}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    accessibilityLabel="Report details"
                  />
                </View>
              )}

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                style={[styles.submitBtn, (submitting || !reason) && { opacity: 0.7 }]}
                onPress={handleSubmit}
                disabled={submitting || !reason}
                accessibilityRole="button"
                accessibilityLabel="Submit report"
              >
                {submitting
                  ? <ActivityIndicator size="small" color={Colors.textInverse} />
                  : <Text style={styles.submitBtnText}>Submit Report</Text>}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.base, paddingVertical: Spacing.md,
    backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  title: { flex: 1, fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  closeBtn: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['4xl'] },
  fieldLabel: {
    fontSize: Typography.sm, fontWeight: Typography.semiBold,
    color: Colors.textPrimary, marginBottom: Spacing.sm,
  },
  reasonChip: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    padding: Spacing.md, borderRadius: Radius.lg, borderWidth: 1.5,
    borderColor: Colors.border, backgroundColor: Colors.surface, marginBottom: Spacing.sm,
  },
  reasonChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySurface },
  reasonLabel: { fontSize: Typography.base, color: Colors.textSecondary },
  reasonLabelActive: { color: Colors.primary, fontWeight: Typography.semiBold },
  detailsWrapper: { marginTop: Spacing.sm },
  detailsInput: {
    backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border,
    borderRadius: Radius.md, padding: Spacing.md,
    fontSize: Typography.base, color: Colors.textPrimary,
    minHeight: 110, marginBottom: Spacing.sm,
  },
  errorText: { fontSize: Typography.sm, color: Colors.error, marginBottom: Spacing.sm },
  submitBtn: {
    height: TouchTarget, backgroundColor: Colors.rejected,
    borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center',
    marginTop: Spacing.md,
  },
  submitBtnText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textInverse },
  successState: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: Spacing['2xl'], gap: Spacing.base,
  },
  successTitle: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.textPrimary },
  successSub: {
    fontSize: Typography.base, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: Typography.base * 1.6,
  },
  doneBtn: {
    marginTop: Spacing.base, height: TouchTarget, paddingHorizontal: Spacing['2xl'],
    backgroundColor: Colors.primary, borderRadius: Radius.lg,
    alignItems: 'center', justifyContent: 'center',
  },
  doneBtnText: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textInverse },
});
