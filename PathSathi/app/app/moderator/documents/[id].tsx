// app/moderator/documents/[id].tsx
// Review one document: view the file (images full screen, PDFs in the phone's
// viewer), then approve it, or reject it with a comment the tutor will see.

import {
  DOC_TYPE_NAMES,
  EmptyState,
  ErrorState,
  formatDateTime,
  LoadingState,
} from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useReviewDocuments } from '@/hooks/useReviewDocuments';
import { toFullFileUrl } from '@/services/tutorApi';
import { confirmAction } from '@/utils/confirm';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function DocumentReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { status, documents, error, refetch, deciding, decideError, decide, result } =
    useReviewDocuments();

  const [fullScreen, setFullScreen] = useState(false);
  const [fileError, setFileError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');

  function goToQueue() {
    if (router.canGoBack()) router.back();
    else router.replace('/moderator/documents');
  }

  // ── Decision saved ──────────────────────────────────────────────
  if (result) {
    const approved = result.document.status === 'approved';
    return (
      <View style={styles.center}>
        <Ionicons
          name={approved ? 'checkmark-circle' : 'close-circle'}
          size={64}
          color={approved ? Colors.success : Colors.error}
        />
        <Text style={styles.resultTitle}>
          {approved ? 'Document approved' : 'Document rejected'}
        </Text>
        <Text style={styles.resultText}>
          {!approved
            ? `${result.document.tutorName} will see your comment.`
            : result.tutorVerified
              ? `${result.document.tutorName} is now a Verified tutor.`
              : `${result.document.tutorName} needs one approved ID and one approved certificate to become Verified.`}
        </Text>
        <Pressable
          style={[styles.primaryButton, styles.resultButton]}
          onPress={goToQueue}
          accessibilityRole="button"
          accessibilityLabel="Back to document queue"
        >
          <Text style={styles.primaryText}>Back to Queue</Text>
        </Pressable>
      </View>
    );
  }

  if (status === 'loading') return <LoadingState message="Loading document..." />;
  if (status === 'error') {
    return (
      <ErrorState
        title="Could not load document"
        message={error ?? 'Please try again.'}
        onRetry={refetch}
      />
    );
  }

  const doc = documents.find((d) => d.id === id);
  if (!doc) {
    return (
      <View style={styles.center}>
        <EmptyState
          icon="document-outline"
          title="Document not in the queue"
          message="It may have been reviewed already, or deleted by the tutor."
        />
        <Pressable
          style={[styles.primaryButton, styles.resultButton]}
          onPress={goToQueue}
          accessibilityRole="button"
          accessibilityLabel="Back to document queue"
        >
          <Text style={styles.primaryText}>Back to Queue</Text>
        </Pressable>
      </View>
    );
  }

  const docId = doc.id;
  const fileUrl = toFullFileUrl(doc.fileUrl);
  const typeName = DOC_TYPE_NAMES[doc.docType];

  async function openPdf() {
    setFileError('');
    try {
      await Linking.openURL(fileUrl);
    } catch {
      setFileError('Could not open the file. Please try again.');
    }
  }

  function handleApprove() {
    if (deciding) return;
    confirmAction({
      title: 'Approve Document',
      message: `Approve this ${typeName} from ${doc?.tutorName}?`,
      confirmText: 'Approve',
      onConfirm: () => { void decide(docId, 'approved'); },
    });
  }

  function handleReject() {
    if (deciding) return;
    const cleanComment = comment.trim();
    if (cleanComment.length < 10) {
      setCommentError('Write a comment of at least 10 characters.');
      return;
    }
    confirmAction({
      title: 'Reject Document',
      message: `Reject this ${typeName}? ${doc?.tutorName} will see your comment.`,
      confirmText: 'Reject',
      destructive: true,
      onConfirm: () => { void decide(docId, 'rejected', cleanComment); },
    });
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>{typeName}</Text>
          <Text style={styles.meta}>{doc.tutorName} · {doc.tutorEmail}</Text>
          <Text style={styles.meta}>Uploaded {formatDateTime(doc.uploadedAt)}</Text>
          <Text style={styles.meta}>
            {doc.tutorVerified ? 'This tutor is already Verified.' : 'This tutor is not Verified yet.'}
          </Text>
        </View>

        {/* The file */}
        {doc.fileKind === 'image' ? (
          <Pressable
            style={styles.imageButton}
            onPress={() => setFullScreen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${typeName} full screen`}
          >
            <Image
              source={{ uri: fileUrl }}
              style={styles.image}
              resizeMode="contain"
              onError={() => setFileError('Could not load the image. Tap Reload File.')}
              accessibilityLabel={`${typeName} uploaded by ${doc.tutorName}`}
            />
            <Text style={styles.imageHint}>Tap to view full screen</Text>
          </Pressable>
        ) : (
          <Pressable
            style={({ pressed }) => [styles.outlineButton, pressed && styles.pressed]}
            onPress={() => { void openPdf(); }}
            accessibilityRole="button"
            accessibilityLabel={`Open ${typeName} PDF`}
          >
            <Ionicons name="open-outline" size={20} color={Colors.primary} />
            <Text style={styles.outlineText}>Open PDF</Text>
          </Pressable>
        )}
        {fileError ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.error}>{fileError}</Text>
            <Pressable
              style={styles.reload}
              onPress={() => { setFileError(''); refetch(); }}
              accessibilityRole="button"
              accessibilityLabel="Reload file"
            >
              <Text style={styles.outlineText}>Reload File</Text>
            </Pressable>
          </View>
        ) : null}

        {decideError ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.error}>{decideError}</Text>
          </View>
        ) : null}

        {/* Decision */}
        {!rejecting ? (
          <>
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                deciding && styles.disabled,
                pressed && !deciding && styles.pressed,
              ]}
              onPress={handleApprove}
              disabled={deciding}
              accessibilityRole="button"
              accessibilityLabel="Approve document"
            >
              {deciding
                ? <ActivityIndicator color={Colors.textInverse} />
                : <Text style={styles.primaryText}>Approve</Text>}
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.dangerOutline,
                deciding && styles.disabled,
                pressed && !deciding && styles.pressed,
              ]}
              onPress={() => setRejecting(true)}
              disabled={deciding}
              accessibilityRole="button"
              accessibilityLabel="Reject document"
            >
              <Text style={styles.dangerText}>Reject</Text>
            </Pressable>
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>Why is it rejected?</Text>
            <TextInput
              style={[styles.input, commentError ? styles.inputError : null]}
              multiline
              maxLength={500}
              textAlignVertical="top"
              placeholder="e.g. The photo is blurry. Please upload a clear one."
              placeholderTextColor={Colors.textTertiary}
              value={comment}
              onChangeText={(text) => { setComment(text); setCommentError(''); }}
              editable={!deciding}
              accessibilityLabel="Rejection comment"
            />
            <Text style={styles.counter}>{comment.trim().length}/500 characters (min 10)</Text>
            {commentError ? <Text style={styles.error}>{commentError}</Text> : null}
            <Pressable
              style={({ pressed }) => [
                styles.dangerButton,
                deciding && styles.disabled,
                pressed && !deciding && styles.pressed,
              ]}
              onPress={handleReject}
              disabled={deciding}
              accessibilityRole="button"
              accessibilityLabel="Confirm rejection"
            >
              {deciding
                ? <ActivityIndicator color={Colors.textInverse} />
                : <Text style={styles.primaryText}>Confirm Rejection</Text>}
            </Pressable>
            <Pressable
              style={styles.cancel}
              onPress={() => { setRejecting(false); setCommentError(''); }}
              disabled={deciding}
              accessibilityRole="button"
              accessibilityLabel="Cancel rejection"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        )}

        <Pressable
          style={styles.cancel}
          onPress={() =>
            router.push({ pathname: '/moderator/users/[id]', params: { id: doc.tutorId } })
          }
          accessibilityRole="button"
          accessibilityLabel={`View warnings for ${doc.tutorName}`}
        >
          <Text style={styles.outlineText}>View Warnings</Text>
        </Pressable>
      </ScrollView>

      <Modal visible={fullScreen} animationType="fade" onRequestClose={() => setFullScreen(false)}>
        <View style={styles.viewer}>
          <Image
            source={{ uri: fileUrl }}
            style={styles.viewerImage}
            resizeMode="contain"
            accessibilityLabel={`${typeName}, full screen`}
          />
          <Pressable
            style={[styles.close, { top: insets.top + Spacing.base }]}
            onPress={() => setFullScreen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close full screen"
          >
            <Ionicons name="close" size={26} color={Colors.textInverse} />
          </Pressable>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: Spacing['4xl'] },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
  resultTitle: {
    fontSize: Typography['3xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.base,
  },
  resultText: {
    fontSize: Typography.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: Spacing.sm,
  },
  resultButton: { paddingHorizontal: Spacing['2xl'], marginTop: Spacing.xl },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    ...Shadow.sm,
  },
  title: { fontSize: Typography['3xl'], fontWeight: Typography.bold, color: Colors.textPrimary },
  meta: { fontSize: Typography.base, color: Colors.textSecondary, marginTop: Spacing.xs },
  imageButton: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  image: { width: '100%', height: 260 },
  imageHint: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    marginTop: Spacing.sm,
  },
  outlineButton: {
    flexDirection: 'row',
    gap: Spacing.sm,
    minHeight: TouchTarget + 6,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  outlineText: { color: Colors.primary, fontWeight: Typography.bold, fontSize: Typography.md },
  errorBox: {
    backgroundColor: Colors.errorSurface,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  reload: { minHeight: TouchTarget, justifyContent: 'center' },
  error: { color: Colors.error, fontSize: Typography.base },
  primaryButton: {
    backgroundColor: Colors.primary,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  primaryText: { color: Colors.textInverse, fontWeight: Typography.bold, fontSize: Typography.md },
  dangerOutline: {
    minHeight: TouchTarget + 6,
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  dangerText: { color: Colors.error, fontWeight: Typography.bold, fontSize: Typography.md },
  dangerButton: {
    backgroundColor: Colors.error,
    minHeight: TouchTarget + 6,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
  },
  label: { fontSize: Typography.lg, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    minHeight: 100,
    padding: Spacing.md,
    marginTop: Spacing.md,
    color: Colors.textPrimary,
    fontSize: Typography.base,
  },
  inputError: { borderColor: Colors.error },
  counter: { color: Colors.textSecondary, fontSize: Typography.sm, marginVertical: Spacing.xs },
  cancel: { minHeight: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: Colors.textSecondary, fontWeight: Typography.semiBold, fontSize: Typography.md },
  viewer: { flex: 1, backgroundColor: '#000' },
  viewerImage: { flex: 1 },
  close: {
    position: 'absolute',
    right: Spacing.base,
    width: TouchTarget,
    height: TouchTarget,
    borderRadius: Radius.full,
    backgroundColor: Colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});
