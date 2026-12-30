// app/(student)/home.tsx
// Find Tutors — approved tutors from GET /api/tutors with search and filters.
// Subjects and class levels come from useCategories (admin-managed), so no
// mock option lists are used anywhere on this screen.
// Tutors have no photo and no teaching method in the database, so neither
// is shown; the Verified badge comes from tutor_profiles.is_verified via the
// API's verification.status.

import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import AnnouncementBanner from '../../../components/AnnouncementBanner';
import { useAuth } from '../../../context/AuthContext';
import { useTutors } from '../../../hooks/useTutors';
import { useSavedTutors } from '../../../hooks/useSavedTutors';
import { useCategories } from '../../../hooks/useCategories';
import type { TutorFilters, TutorProfilePublic } from '../../../types/student';
import {
  Colors, Radius, Shadow, Spacing, TouchTarget, Typography,
} from '../../../constants/theme';
import { formatSalary, getInitials } from '../../../utils/format';

export default function StudentHomeScreen() {
  const { user, logout } = useAuth();
  const { status, tutors, total, error, fetch } = useTutors();
  const saved = useSavedTutors();
  const { subjects, classLevels, loading: categoriesLoading, error: categoriesError, retry: retryCategories } = useCategories();

  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState<string | undefined>(undefined);
  const [classLevel, setClassLevel] = useState<string | undefined>(undefined);
  const [refreshing, setRefreshing] = useState(false);

  const filters = useMemo<TutorFilters>(
    () => ({ search, subject, classLevel }),
    [search, subject, classLevel],
  );

  // Debounced fetch: typing in search does not spam the API.
  useEffect(() => {
    const timer = setTimeout(() => { void fetch(filters); }, 350);
    return () => clearTimeout(timer);
  }, [filters, fetch]);

  async function handleRefresh() {
    setRefreshing(true);
    await fetch(filters);
    setRefreshing(false);
  }

  function clearSearch() {
    setSearch('');
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* ── Header ── */}
      <View style={styles.header}>
        {/* Avatar on the left */}
        <Pressable>
          {user?.photo ? (
            <Image source={{ uri: user.photo }} style={styles.headerAvatar} />
          ) : (
            <View style={styles.headerAvatarFallback}>
              <Text style={styles.headerAvatarText}>
                {getInitials(user?.name ?? '?')}
              </Text>
            </View>
          )}
        </Pressable>

        {/* Greeting */}
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Hello, {user?.name?.split(' ')[0]} 👋</Text>
          <Text style={styles.subtitle}>Find the right tutor for you</Text>
        </View>

        {/* Logout */}
        <Pressable
          style={styles.logoutBtn}
          onPress={async () => { await logout(); router.replace('/(auth)/login' as never); }}
          accessibilityLabel="Logout"
          accessibilityRole="button"
        >
          <Ionicons name="log-out-outline" size={22} color={Colors.textSecondary} />
        </Pressable>
      </View>

      <AnnouncementBanner />

      {/* ── Search bar ── */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={Colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name, subject, area..."
          placeholderTextColor={Colors.textTertiary}
          autoCapitalize="none"
          returnKeyType="search"
          accessibilityLabel="Search tutors"
        />
        {search.length > 0 && (
          <Pressable
            onPress={clearSearch}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Clear search"
            accessibilityRole="button"
          >
            <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
          </Pressable>
        )}
      </View>

      {/* ── Post a requirement CTA ── */}
      <Pressable
        style={styles.ctaBanner}
        onPress={() => router.push('/(student)/(tabs)/posts?create=1' as never)}
        accessibilityRole="button"
        accessibilityLabel="Post a tuition requirement"
      >
        <Ionicons name="add-circle-outline" size={20} color={Colors.primary} />
        <Text style={styles.ctaText}>Post a tuition requirement</Text>
        <Ionicons name="chevron-forward" size={16} color={Colors.primary} />
      </Pressable>

      {/* ── Filters from server-managed categories ── */}
      {categoriesError ? (
        <View style={styles.categoriesErrorRow}>
          <Text style={styles.categoriesErrorText} numberOfLines={1}>Could not load filters.</Text>
          <Pressable onPress={retryCategories} accessibilityRole="button" accessibilityLabel="Retry loading filters">
            <Text style={styles.categoriesRetry}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <FilterChips
            label="Subject"
            options={subjects}
            loading={categoriesLoading}
            value={subject}
            onSelect={(v) => setSubject(v)}
            testLabel="Filter by subject"
          />
          <FilterChips
            label="Class"
            options={classLevels}
            loading={categoriesLoading}
            value={classLevel}
            onSelect={(v) => setClassLevel(v)}
            testLabel="Filter by class level"
          />
        </>
      )}

      {/* ── Content ── */}
      {status === 'loading' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : status === 'error' ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={Colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            style={styles.retryBtn}
            onPress={() => void fetch(filters)}
            accessibilityRole="button"
            accessibilityLabel="Retry loading tutors"
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : tutors.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="people-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>No tutors found</Text>
          <Text style={styles.emptySubText}>Try a different search or filter</Text>
        </View>
      ) : (
        <FlatList
          data={tutors}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <TutorCard
              tutor={item}
              bookmarked={saved.isSaved(item.id)}
              bookmarkBusy={saved.mutatingId === item.id}
              onBookmark={() => void saved.toggle(item.id)}
              onPress={() => router.push(`/(student)/tutor/${item.id}` as never)}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={(
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
          )}
          ListFooterComponent={total > tutors.length ? (
            <Text style={styles.footerText}>Showing {tutors.length} of {total} tutors</Text>
          ) : null}
        />
      )}
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// FilterChips — one horizontal option row driven by useCategories
// ---------------------------------------------------------------------------

function FilterChips({
  label, options, loading, value, onSelect, testLabel,
}: {
  label: string;
  options: string[];
  loading: boolean;
  value: string | undefined;
  onSelect: (value: string | undefined) => void;
  testLabel: string;
}) {
  return (
    <View style={filterStyles.wrapper}>
      <Text style={filterStyles.label}>{label}</Text>
      {loading ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : (
        <FlatList
          horizontal
          data={['All', ...options]}
          keyExtractor={(item) => item}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={filterStyles.listContent}
          renderItem={({ item }) => {
            const selected = item === 'All' ? value === undefined : value === item;
            return (
              <Pressable
                style={[filterStyles.chip, selected && filterStyles.chipActive]}
                onPress={() => onSelect(item === 'All' ? undefined : item)}
                accessibilityRole="button"
                accessibilityLabel={`${testLabel}: ${item}`}
                accessibilityState={{ selected }}
              >
                <Text style={[filterStyles.chipText, selected && filterStyles.chipTextActive]}>
                  {item}
                </Text>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// TutorCard
// ---------------------------------------------------------------------------

function TutorCard({
  tutor, bookmarked, bookmarkBusy, onBookmark, onPress,
}: {
  tutor: TutorProfilePublic;
  bookmarked: boolean;
  bookmarkBusy: boolean;
  onBookmark: () => void;
  onPress: () => void;
}) {
  // University is empty for some approved tutors; fall back to education.
  const headline = tutor.university || tutor.education || '';

  return (
    <Pressable style={card.wrap} onPress={onPress} accessibilityRole="button" accessibilityLabel={`View tutor ${tutor.name}`}>
      <View style={card.topRow}>
        <View style={card.avatar}>
          <Text style={card.avatarText}>{getInitials(tutor.name)}</Text>
        </View>

        <View style={{ flex: 1 }}>
          <View style={card.nameRatingRow}>
            <Text style={card.name}>{tutor.name}</Text>
            {tutor.verification.status === 'verified' && (
              <Ionicons name="checkmark-circle" size={15} color={Colors.accepted} />
            )}
            <View style={card.ratingPill}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={card.ratingText}>
                {tutor.reviewCount > 0 ? tutor.rating.toFixed(1) : 'New'}
              </Text>
            </View>
          </View>
          <Text style={card.uni} numberOfLines={1}>{headline}</Text>
          {(tutor.department || tutor.year) ? (
            <Text style={card.dept} numberOfLines={1}>
              {[tutor.department, tutor.year].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>

        <Pressable
          onPress={onBookmark}
          disabled={bookmarkBusy}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Bookmark tutor'}
          accessibilityRole="button"
        >
          {bookmarkBusy ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Ionicons
              name={bookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={bookmarked ? Colors.primary : Colors.textTertiary}
            />
          )}
        </Pressable>
      </View>

      <View style={card.chipsRow}>
        {tutor.subjects.slice(0, 3).map((s) => (
          <View key={s} style={card.chip}>
            <Text style={card.chipText}>{s}</Text>
          </View>
        ))}
        {tutor.subjects.length > 3 && (
          <Text style={card.more}>+{tutor.subjects.length - 3}</Text>
        )}
      </View>

      <View style={card.metaRow}>
        <MetaItem icon="location-outline" label={tutor.areas.slice(0, 2).join(', ')} />
        <MetaItem icon="cash-outline" label={formatSalary(tutor.expectedSalary)} />
        {tutor.availability.length > 0 ? (
          <MetaItem icon="time-outline" label={tutor.availability.join(', ')} />
        ) : null}
      </View>
    </Pressable>
  );
}

function MetaItem({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={card.metaItem}>
      <Ionicons name={icon} size={12} color={Colors.textTertiary} />
      <Text style={card.metaText} numberOfLines={1}>{label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.background,
  },
  headerAvatar: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
  },
  headerAvatarFallback: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: Colors.primarySurface,
    borderWidth: 2,
    borderColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: Colors.primary,
  },
  greeting: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.textPrimary },
  subtitle: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: 2 },
  logoutBtn: {
    width: TouchTarget,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    marginHorizontal: Spacing.base,
    paddingHorizontal: Spacing.md,
    height: 46,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: Typography.base,
    color: Colors.textPrimary,
    height: 46,
    padding: 0,
  },

  ctaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primarySurface,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
  },
  ctaText: {
    flex: 1,
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },

  categoriesErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.base,
    marginBottom: Spacing.xs,
  },
  categoriesErrorText: { flex: 1, fontSize: Typography.xs, color: Colors.error },
  categoriesRetry: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.primary },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  errorText: { fontSize: Typography.base, color: Colors.error, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
  },
  retryText: { fontSize: Typography.base, color: Colors.textInverse, fontWeight: Typography.semiBold },
  emptyText: { fontSize: Typography.lg, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  emptySubText: { fontSize: Typography.base, color: Colors.textSecondary },
  list: { paddingHorizontal: Spacing.base, paddingTop: Spacing.sm, paddingBottom: Spacing['3xl'] },
  footerText: {
    textAlign: 'center',
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    paddingVertical: Spacing.sm,
  },
});

const filterStyles = StyleSheet.create({
  wrapper: { marginTop: Spacing.xs },
  label: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    color: Colors.textTertiary,
    marginLeft: Spacing.base,
    marginBottom: 2,
  },
  listContent: {
    paddingHorizontal: Spacing.base,
    gap: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    marginRight: 0,  // gap handles spacing now
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySurface },
  chipText: { fontSize: Typography.xs, color: Colors.textSecondary },
  chipTextActive: { color: Colors.primary, fontWeight: Typography.semiBold },
});

const card = StyleSheet.create({
  wrap: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
    gap: Spacing.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.primary },
  nameRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary, flex: 1 },
  ratingPill: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: '#92400E' },
  uni: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 2 },
  dept: { fontSize: Typography.xs, color: Colors.textTertiary, marginTop: 1 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: {
    backgroundColor: Colors.primarySurface,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  chipText: { fontSize: Typography.xs, color: Colors.primary, fontWeight: Typography.semiBold },
  more: { fontSize: Typography.xs, color: Colors.textTertiary, alignSelf: 'center' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: Typography.xs, color: Colors.textSecondary },
});
