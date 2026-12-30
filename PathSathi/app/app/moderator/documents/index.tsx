// app/moderator/documents/index.tsx
// Document review queue: files uploaded by tutors that are still pending,
// oldest first, with a filter by document type.

import {
  DOC_TYPE_NAMES,
  EmptyState,
  ErrorState,
  formatDateTime,
  LoadingState,
} from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useReviewDocuments } from '@/hooks/useReviewDocuments';
import type { ReviewDocType, ReviewDocument } from '@/types/moderation';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

const FILTERS: { key: ReviewDocType | null; label: string }[] = [
  { key: null, label: 'All' },
  { key: 'nid', label: DOC_TYPE_NAMES.nid },
  { key: 'student_id', label: DOC_TYPE_NAMES.student_id },
  { key: 'certificate', label: DOC_TYPE_NAMES.certificate },
];

export default function DocumentQueueScreen() {
  const router = useRouter();
  const [docType, setDocType] = useState<ReviewDocType | null>(null);
  const { status, documents, error, refreshing, refetch } = useReviewDocuments(docType);

  if (status === 'loading') return <LoadingState message="Loading documents..." />;
  if (status === 'error') {
    return (
      <ErrorState
        title="Could not load documents"
        message={error ?? 'Please try again.'}
        onRetry={refetch}
      />
    );
  }

  const renderDocument = ({ item }: { item: ReviewDocument }) => (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() =>
        router.push({ pathname: '/moderator/documents/[id]', params: { id: item.id } })
      }
      accessibilityRole="button"
      accessibilityLabel={`Review ${DOC_TYPE_NAMES[item.docType]} from ${item.tutorName}`}
    >
      <View style={styles.iconWrap}>
        <Ionicons
          name={item.fileKind === 'pdf' ? 'document-text-outline' : 'image-outline'}
          size={24}
          color={Colors.primary}
        />
      </View>
      <View style={styles.cardText}>
        <Text style={styles.docType}>{DOC_TYPE_NAMES[item.docType]}</Text>
        <Text style={styles.tutorName}>{item.tutorName}</Text>
        <Text style={styles.date}>Uploaded {formatDateTime(item.uploadedAt)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
    </Pressable>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={documents}
      keyExtractor={(item) => item.id}
      renderItem={renderDocument}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refetch}
          tintColor={Colors.primary}
          colors={[Colors.primary]}
        />
      }
      ListHeaderComponent={
        <View>
          <View style={styles.filters} accessibilityRole="radiogroup">
            {FILTERS.map(({ key, label }) => {
              const active = docType === key;
              return (
                <Pressable
                  key={label}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setDocType(key)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`Show ${label}`}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.count}>{documents.length} waiting, oldest first</Text>
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="checkmark-done-circle-outline"
          title="Queue is clear"
          message={
            docType
              ? `No ${DOC_TYPE_NAMES[docType]} documents are waiting.`
              : 'No documents are waiting for review.'
          }
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, paddingBottom: Spacing['3xl'] },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.base,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textSecondary },
  chipTextActive: { color: Colors.textInverse },
  count: { fontSize: Typography.base, color: Colors.textSecondary, marginVertical: Spacing.base },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    ...Shadow.sm,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1 },
  docType: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  tutorName: { fontSize: Typography.base, color: Colors.textSecondary, marginTop: 2 },
  date: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: 2 },
  pressed: { opacity: 0.8 },
});
