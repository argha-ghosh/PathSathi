// components/tutor/DocumentCard.tsx
// One verification document in the list: type, upload date, status badge,
// the moderator's comment when rejected, and Delete for pending documents.
// Tapping the card opens the file.

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import {
    Colors,
    Radius,
    Shadow,
    Spacing,
    TouchTarget,
    Typography,
} from '../../constants/theme';
import type { DocType, TutorDocument } from '../../types/tutor';
import { formatDate } from '../../utils/format';
import { StatusBadge } from './StatusBadge';

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  nid:         'National ID (NID)',
  student_id:  'Student ID',
  certificate: 'Certificate',
};

interface DocumentCardProps {
  document: TutorDocument;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  isDeleting: boolean;
  isOpening: boolean;
}

export function DocumentCard({
  document,
  onOpen,
  onDelete,
  isDeleting,
  isOpening,
}: DocumentCardProps) {
  const label = DOC_TYPE_LABELS[document.docType];

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onOpen(document.id)}
      disabled={isOpening}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${document.status}. Open file`}
    >
      <View style={styles.topRow}>
        <View style={styles.iconWrap}>
          {isOpening ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Ionicons name="document-attach-outline" size={20} color={Colors.primary} />
          )}
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>{label}</Text>
          <Text style={styles.date}>Uploaded {formatDate(document.uploadedAt)}</Text>
        </View>
        <StatusBadge status={document.status} />
      </View>

      {/* Moderator's comment — shown for rejected documents */}
      {document.status === 'rejected' && document.reviewComment ? (
        <View style={styles.commentBox}>
          <Ionicons name="chatbox-ellipses-outline" size={14} color={Colors.rejected} />
          <Text style={styles.commentText}>{document.reviewComment}</Text>
        </View>
      ) : null}

      {/* Only pending documents can be deleted */}
      {document.status === 'pending' ? (
        <View style={styles.footerRow}>
          <TouchableOpacity
            style={[styles.deleteButton, isDeleting && styles.buttonDisabled]}
            onPress={() => onDelete(document.id)}
            disabled={isDeleting}
            activeOpacity={0.8}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${label}`}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color={Colors.rejected} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={14} color={Colors.rejected} />
                <Text style={styles.deleteText}>Delete</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
    ...Shadow.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  date: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
  },
  commentBox: {
    flexDirection: 'row',
    gap: Spacing.xs,
    backgroundColor: Colors.rejectedSurface,
    borderColor: Colors.rejectedBorder,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.sm,
  },
  commentText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.rejected,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    paddingTop: Spacing.sm,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    backgroundColor: Colors.rejectedSurface,
    justifyContent: 'center',
  },
  deleteText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.rejected,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
