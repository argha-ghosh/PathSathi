import { EmptyState, ErrorState, LoadingState } from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useModeration } from '@/context/moderation';
import type { PendingTutor } from '@/types/moderation';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export default function VerificationScreen() {
  const router = useRouter();
  const { tutors, tutorsStatus, tutorsError, tutorsRefreshing, refreshTutors } =
    useModeration();
  const [search, setSearch] = useState('');

  useFocusEffect(
    useCallback(() => {
      void refreshTutors();
    }, [refreshTutors]),
  );

  const filteredTutors = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return tutors;
    return tutors.filter((tutor) =>
      [
        tutor.name,
        tutor.email,
        tutor.university ?? '',
        tutor.education,
        ...tutor.subjects,
        ...tutor.areas,
      ]
        .join(' ')
        .toLowerCase()
        .includes(term),
    );
  }, [tutors, search]);

  if (tutorsStatus === 'loading' && tutors.length === 0) {
    return <LoadingState message="Loading pending tutors..." />;
  }

  if (tutorsStatus === 'error' && tutors.length === 0) {
    return (
      <ErrorState
        title="Could not load pending tutors"
        message={tutorsError ?? 'Please check your connection and try again.'}
        onRetry={() => void refreshTutors()}
      />
    );
  }

  const renderTutor = ({ item }: { item: PendingTutor }) => (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() =>
        router.push({
          pathname: '/moderator/verify/[id]',
          params: { id: item.id },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`Review pending tutor ${item.name}`}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.name}>{item.name}</Text>
        <View style={styles.badgePending}>
          <Text style={styles.badgePendingText}>Pending</Text>
        </View>
      </View>

      <Text style={styles.info}>
        {item.subjects.length > 0 ? item.subjects.join(', ') : 'No subjects listed'}
      </Text>
      <Text style={styles.info}>
        Areas: {item.areas.length > 0 ? item.areas.join(', ') : 'Not specified'}
      </Text>
      {item.expectedSalary !== null && (
        <Text style={styles.info}>
          Expected salary: BDT {item.expectedSalary.toLocaleString()}
        </Text>
      )}
      <Text style={styles.meta}>
        {item.isVerified ? 'Documents Verified' : 'Documents Not Verified Yet'}
      </Text>
      <Text style={styles.action}>Review Application</Text>
    </Pressable>
  );

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={filteredTutors}
      keyExtractor={(item) => item.id}
      renderItem={renderTutor}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={tutorsRefreshing}
          onRefresh={() => void refreshTutors()}
          tintColor={Colors.primary}
          colors={[Colors.primary]}
        />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.heading}>Tutor Verification</Text>
          <Text style={styles.subtitle}>
            Review pending tutor applications
          </Text>

          {tutorsError && (
            <View style={styles.bannerError} accessibilityLiveRegion="polite">
              <Text style={styles.bannerErrorText}>{tutorsError}</Text>
              <Pressable
                onPress={() => void refreshTutors()}
                accessibilityRole="button"
                accessibilityLabel="Retry refreshing pending tutors"
              >
                <Text style={styles.bannerRetryText}>Retry</Text>
              </Pressable>
            </View>
          )}

          <TextInput
            style={styles.search}
            placeholder="Search name, subject or area"
            placeholderTextColor={Colors.textTertiary}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search pending tutors"
          />

          <Text style={styles.count}>
            {filteredTutors.length} pending{' '}
            {filteredTutors.length === 1 ? 'application' : 'applications'}
          </Text>
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="checkmark-done-circle-outline"
          title={search.trim() ? 'No matching tutors' : 'All caught up'}
          message={
            search.trim()
              ? `No pending tutor matches "${search.trim()}".`
              : 'There are no pending tutor applications right now.'
          }
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing['3xl'],
  },
  header: {
    marginBottom: Spacing.sm,
  },
  heading: {
    fontSize: Typography['4xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  bannerError: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: Colors.errorSurface,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.base,
  },
  bannerErrorText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.error,
  },
  bannerRetryText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.primary,
  },
  search: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.base,
    minHeight: TouchTarget,
    fontSize: Typography.base,
    color: Colors.textPrimary,
    marginBottom: Spacing.base,
  },
  count: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  pressed: {
    opacity: 0.78,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: 19,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  badgePending: {
    backgroundColor: Colors.pendingSurface,
    borderWidth: 1,
    borderColor: Colors.pendingBorder,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgePendingText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    color: Colors.pending,
  },
  info: {
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    fontSize: Typography.base,
  },
  meta: {
    color: Colors.textTertiary,
    fontSize: Typography.sm,
    marginTop: Spacing.sm,
  },
  action: {
    color: Colors.primary,
    fontWeight: Typography.bold,
    marginTop: Spacing.base,
    fontSize: Typography.base,
  },
});
