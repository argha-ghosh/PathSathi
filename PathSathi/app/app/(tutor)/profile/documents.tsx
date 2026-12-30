// app/(tutor)/profile/documents.tsx
// Verification Documents screen.
//
// Top:    upload card — choose type → Take Photo / Choose from Gallery /
//         Choose PDF → preview → Upload.
// Bottom: my documents with status; tap to open, delete while pending.
//
// Data:   useMyDocuments (useReducer) for the list, upload and delete;
//         useDocumentPicker for camera / gallery / PDF and file checks.

import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Image,
    Linking,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DOC_TYPE_LABELS, DocumentCard } from '../../../components/tutor/DocumentCard';
import { EmptyState } from '../../../components/tutor/EmptyState';
import { ErrorState } from '../../../components/tutor/ErrorState';
import { LoadingState } from '../../../components/tutor/LoadingState';
import {
    Colors,
    Radius,
    Shadow,
    Spacing,
    TouchTarget,
    Typography,
} from '../../../constants/theme';
import { useDocumentPicker } from '../../../hooks/useDocumentPicker';
import { useMyDocuments } from '../../../hooks/useMyDocuments';
import { toFullFileUrl } from '../../../services/tutorApi';
import type { DocType, PickedFile } from '../../../types/tutor';
import { confirmAction } from '../../../utils/confirm';

const DOC_TYPES: DocType[] = ['nid', 'student_id', 'certificate'];

const CAMERA_OFF_MESSAGE =
  'Camera access is off. You can choose a photo from your gallery instead, or turn on camera access in Settings.';

export default function DocumentsScreen() {
  const docs   = useMyDocuments();
  const picker = useDocumentPicker();

  const [docType,   setDocType]   = useState<DocType | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  const canUpload = docType !== null && picker.picked !== null && !docs.uploading;

  // ── Upload ────────────────────────────────────────────────────────────
  async function handleUpload() {
    if (!docType || !picker.picked || docs.uploading) return;
    const ok = await docs.upload(picker.picked, docType);
    if (ok) {
      picker.clear();
      setDocType(null);
    }
    // On failure the chosen file and type stay, so I can just tap Upload again.
  }

  // ── Delete (pending only) — asks first ────────────────────────────────
  function handleDelete(id: string) {
    const doc = docs.documents.find((d) => d.id === id);
    if (!doc || docs.deletingId) return;
    confirmAction({
      title: 'Delete Document',
      message: `Delete your ${DOC_TYPE_LABELS[doc.docType]}? You can upload it again later.`,
      confirmText: 'Delete',
      destructive: true,
      onConfirm: () => { void docs.remove(id); },
    });
  }

  // ── Open a file — gets a fresh link if ours has expired ───────────────
  async function handleOpen(id: string) {
    setOpenError(null);
    setOpeningId(id);
    try {
      const fileUrl = await docs.getFreshFileUrl(id);
      if (!fileUrl) {
        setOpenError('This document could not be found. Pull down to refresh.');
        return;
      }
      await Linking.openURL(toFullFileUrl(fileUrl));
    } catch {
      setOpenError('Could not open the file. Please try again.');
    } finally {
      setOpeningId(null);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={docs.refreshing}
            onRefresh={docs.refetch}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* ── Upload card ─────────────────────────────────────────── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Upload a document</Text>
          <Text style={styles.cardSub}>JPG, PNG or PDF, up to 5 MB.</Text>

          {/* The app is a public demo, so nobody should send a real ID */}
          <View style={[styles.noticeBox, styles.noticeRow]}>
            <Ionicons name="warning-outline" size={18} color={Colors.warning} />
            <Text style={styles.noticeText}>
              This is a student project demo. Please upload sample documents only, never your real NID or ID card.
            </Text>
          </View>

          {/* 1. Document type */}
          <Text style={styles.stepLabel}>1. Document type</Text>
          <View style={styles.typeRow} accessibilityRole="radiogroup">
            {DOC_TYPES.map((type) => {
              const active = docType === type;
              return (
                <TouchableOpacity
                  key={type}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                  onPress={() => setDocType(type)}
                  disabled={docs.uploading}
                  activeOpacity={0.8}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active, disabled: docs.uploading }}
                  accessibilityLabel={DOC_TYPE_LABELS[type]}
                >
                  <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                    {DOC_TYPE_LABELS[type]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 2. Source */}
          <Text style={styles.stepLabel}>2. Choose a file</Text>
          <View style={styles.sourceRow}>
            <SourceButton icon="camera-outline"   label="Take Photo"          onPress={picker.takePhoto}         disabled={docs.uploading} />
            <SourceButton icon="images-outline"   label="Choose from Gallery" onPress={picker.chooseFromGallery} disabled={docs.uploading} />
            <SourceButton icon="document-outline" label="Choose PDF"          onPress={picker.choosePdf}         disabled={docs.uploading} />
          </View>

          {/* Camera permission refused */}
          {picker.cameraDenied ? (
            <View style={styles.noticeBox} accessibilityRole="alert">
              <View style={styles.noticeRow}>
                <Ionicons name="videocam-off-outline" size={18} color={Colors.warning} />
                <Text style={styles.noticeText}>{CAMERA_OFF_MESSAGE}</Text>
              </View>
              <View style={styles.noticeButtons}>
                <TouchableOpacity
                  style={styles.noticeButton}
                  onPress={picker.chooseFromGallery}
                  accessibilityRole="button"
                  accessibilityLabel="Choose from Gallery"
                >
                  <Text style={styles.noticeButtonText}>Choose from Gallery</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.noticeButton}
                  onPress={() => { void Linking.openSettings(); }}
                  accessibilityRole="button"
                  accessibilityLabel="Open Settings"
                >
                  <Text style={styles.noticeButtonText}>Open Settings</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* File type / size problem */}
          {picker.pickError ? (
            <Text style={styles.errorText} accessibilityRole="alert">{picker.pickError}</Text>
          ) : null}

          {/* 3. Preview + Upload */}
          {picker.picked ? (
            <PickedPreview file={picker.picked} onRemove={picker.clear} disabled={docs.uploading} />
          ) : null}

          {docs.uploadError ? (
            <Text style={styles.errorText} accessibilityRole="alert">{docs.uploadError}</Text>
          ) : null}

          <TouchableOpacity
            style={[styles.uploadButton, !canUpload && styles.uploadButtonDisabled]}
            onPress={handleUpload}
            disabled={!canUpload}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Upload document"
            accessibilityState={{ disabled: !canUpload, busy: docs.uploading }}
            accessibilityHint={
              !docType ? 'Choose a document type first'
                : !picker.picked ? 'Choose a file first'
                : undefined
            }
          >
            {docs.uploading ? (
              <>
                <ActivityIndicator size="small" color={Colors.textInverse} />
                <Text style={styles.uploadButtonText}>Uploading…</Text>
              </>
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={18} color={Colors.textInverse} />
                <Text style={styles.uploadButtonText}>Upload</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ── My documents ────────────────────────────────────────── */}
        <Text style={styles.sectionTitle}>My documents</Text>

        {docs.deleteError ? (
          <Text style={[styles.errorText, styles.sectionError]} accessibilityRole="alert">{docs.deleteError}</Text>
        ) : null}
        {openError ? (
          <Text style={[styles.errorText, styles.sectionError]} accessibilityRole="alert">{openError}</Text>
        ) : null}

        {docs.status === 'loading' ? (
          <View style={styles.stateBox}>
            <LoadingState message="Loading documents…" />
          </View>
        ) : docs.status === 'error' ? (
          <View style={styles.stateBox}>
            <ErrorState message={docs.error ?? 'Failed to load documents.'} onRetry={docs.refetch} />
          </View>
        ) : docs.documents.length === 0 ? (
          <View style={styles.stateBox}>
            <EmptyState
              icon="folder-open-outline"
              title="No documents yet"
              description="Upload a sample NID, student ID or certificate so a moderator can verify you."
            />
          </View>
        ) : (
          <View style={styles.list}>
            {docs.documents.map((doc) => (
              <DocumentCard
                key={doc.id}
                document={doc}
                onOpen={handleOpen}
                onDelete={handleDelete}
                isDeleting={docs.deletingId === doc.id}
                isOpening={openingId === doc.id}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── SourceButton ──────────────────────────────────────────────────────────
interface SourceButtonProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  disabled: boolean;
}
function SourceButton({ icon, label, onPress, disabled }: SourceButtonProps) {
  return (
    <TouchableOpacity
      style={[styles.sourceButton, disabled && styles.sourceButtonDisabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} color={Colors.primary} />
      <Text style={styles.sourceButtonText}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── PickedPreview — photo thumbnail or PDF name ───────────────────────────
function formatSize(bytes: number | null): string {
  if (bytes === null) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface PickedPreviewProps {
  file: PickedFile;
  onRemove: () => void;
  disabled: boolean;
}
function PickedPreview({ file, onRemove, disabled }: PickedPreviewProps) {
  return (
    <View style={styles.preview}>
      {file.kind === 'image' ? (
        <Image
          source={{ uri: file.uri }}
          style={styles.previewImage}
          resizeMode="cover"
          accessibilityLabel="Preview of the chosen photo"
        />
      ) : (
        <View style={styles.previewPdf}>
          <Ionicons name="document-text" size={28} color={Colors.rejected} />
        </View>
      )}
      <View style={styles.previewInfo}>
        <Text style={styles.previewName} numberOfLines={2}>{file.name}</Text>
        <Text style={styles.previewMeta}>
          {file.kind === 'image' ? 'Photo' : 'PDF'}
          {file.size !== null ? ` · ${formatSize(file.size)}` : ''}
        </Text>
      </View>
      <TouchableOpacity
        onPress={onRemove}
        disabled={disabled}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Remove chosen file"
      >
        <Ionicons name="close-circle" size={24} color={Colors.textTertiary} />
      </TouchableOpacity>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: Colors.background },
  scroll:        { flex: 1 },
  scrollContent: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  cardTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  cardSub:   { fontSize: Typography.sm, color: Colors.textSecondary },
  stepLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },

  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  typeChip: {
    minHeight: TouchTarget,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  typeChipActive:     { borderColor: Colors.primary, backgroundColor: Colors.primarySurface },
  typeChipText:       { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
  typeChipTextActive: { color: Colors.primary, fontWeight: Typography.semiBold },

  sourceRow: { flexDirection: 'row', gap: Spacing.sm },
  sourceButton: {
    flex: 1,
    minHeight: TouchTarget * 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.primarySurface,
  },
  sourceButtonDisabled: { opacity: 0.5 },
  sourceButtonText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
    textAlign: 'center',
  },

  noticeBox: {
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.pendingBorder,
    backgroundColor: Colors.warningSurface,
  },
  noticeRow:     { flexDirection: 'row', gap: Spacing.sm },
  noticeText:    { flex: 1, fontSize: Typography.sm, color: Colors.textPrimary },
  noticeButtons: { flexDirection: 'row', gap: Spacing.sm },
  noticeButton: {
    flex: 1,
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.surface,
  },
  noticeButtonText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.primary },

  errorText:    { fontSize: Typography.sm, color: Colors.error },
  sectionError: { marginBottom: Spacing.sm },

  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  previewImage: { width: 64, height: 64, borderRadius: Radius.md, backgroundColor: Colors.divider },
  previewPdf: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.rejectedSurface,
  },
  previewInfo: { flex: 1, gap: 2 },
  previewName: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  previewMeta: { fontSize: Typography.xs, color: Colors.textTertiary },

  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    minHeight: TouchTarget,
    marginTop: Spacing.sm,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary,
  },
  uploadButtonDisabled: { opacity: 0.5 },
  uploadButtonText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textInverse },

  sectionTitle: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  stateBox: { minHeight: 220 },
  list:     {},
});
