// app/(admin)/users/index.tsx
// ManageUsersScreen — searchable, filterable list of all platform users.
//
// States: loading → ErrorView → EmptyView → FlatList of users + Load more

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { getUsers } from '../../../services/adminApi';
import type { AdminUser, UserFilters, UserRole, UserStatus } from '../../../types/admin';

import SearchBar    from '../../../components/admin/SearchBar';
import FilterChips  from '../../../components/admin/FilterChips';
import Avatar       from '../../../components/admin/Avatar';
import StatusBadge  from '../../../components/admin/StatusBadge';
import ErrorView    from '../../../components/admin/ErrorView';
import EmptyView    from '../../../components/admin/EmptyView';
import ScreenContainer from '../../../components/admin/ScreenContainer';
import { Colors, Spacing, Radius, Typography, Shadow } from '../../../constants/theme';

const ROLE_OPTIONS: { label: string; value: UserRole | 'all' }[] = [
  { label: 'All',       value: 'all' },
  { label: 'Student',   value: 'student' },
  { label: 'Tutor',     value: 'tutor' },
  { label: 'Moderator', value: 'moderator' },
];

const STATUS_OPTIONS: { label: string; value: UserStatus | 'all' }[] = [
  { label: 'All',       value: 'all' },
  { label: 'Active',    value: 'active' },
  { label: 'Suspended', value: 'suspended' },
  { label: 'Banned',    value: 'banned' },
];

const PAGE_LIMIT = 20;

export default function ManageUsersScreen() {
  const [users,    setUsers]    = useState<AdminUser[]>([]);
  const [total,    setTotal]    = useState(0);
  const [page,     setPage]     = useState(1);
  const [loading,  setLoading]  = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  const [searchText,   setSearchText]   = useState('');
  const [roleFilter,   setRoleFilter]   = useState<UserRole | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<UserStatus | 'all'>('all');

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef  = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const buildFilters = useCallback(
    (): UserFilters => ({ search: searchText, role: roleFilter, status: statusFilter }),
    [searchText, roleFilter, statusFilter],
  );

  // Fresh fetch — resets page to 1
  const fetchFresh = useCallback(async (filters: UserFilters) => {
    setError(null);
    setLoading(true);
    try {
      const res = await getUsers(filters, 1, PAGE_LIMIT);
      if (!mountedRef.current) return;
      setUsers(res.items);
      setTotal(res.total);
      setPage(1);
    } catch (err) {
      if (mountedRef.current)
        setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  // Load more — appends next page
  async function fetchMore() {
    if (loadingMore || users.length >= total) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await getUsers(buildFilters(), nextPage, PAGE_LIMIT);
      if (!mountedRef.current) return;
      setUsers((prev) => [...prev, ...res.items]);
      setPage(nextPage);
    } catch {
      // silently ignore load-more errors
    } finally {
      if (mountedRef.current) setLoadingMore(false);
    }
  }

  // Re-fetch when role or status filter changes immediately
  useEffect(() => {
    void fetchFresh({ search: searchText, role: roleFilter, status: statusFilter });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleFilter, statusFilter]);

  // Debounce search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void fetchFresh({ search: searchText, role: roleFilter, status: statusFilter });
    }, 400);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  function handleRetry() {
    void fetchFresh(buildFilters());
  }

  function renderUser({ item }: { item: AdminUser }) {
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => router.push(`/(admin)/users/${item.id}` as never)}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={`View ${item.name}`}
      >
        <Avatar name={item.name} size={44} />
        <View style={styles.rowContent}>
          <Text style={styles.rowName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.rowEmail} numberOfLines={1}>{item.email}</Text>
          <View style={styles.rowBadges}>
            <StatusBadge status={item.role} />
            <StatusBadge status={item.status} />
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={Colors.textTertiary} />
      </TouchableOpacity>
    );
  }

  if (error && !loading) {
    return <ErrorView message={error} onRetry={handleRetry} />;
  }

  return (
    <ScreenContainer padHorizontal={false}>
      <View style={styles.filterArea}>
        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search by name or email…"
        />
        <FilterChips
          label="Role"
          options={ROLE_OPTIONS}
          selected={roleFilter}
          onSelect={setRoleFilter}
        />
        <FilterChips
          label="Status"
          options={STATUS_OPTIONS}
          selected={statusFilter}
          onSelect={setStatusFilter}
        />
      </View>

      {loading ? (
        <View style={styles.listLoading}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          renderItem={renderUser}
          contentContainerStyle={[
            styles.listContent,
            users.length === 0 && styles.listEmpty,
          ]}
          ListEmptyComponent={
            <EmptyView
              icon="people-outline"
              title="No users found"
              subtitle="Try adjusting your search or filters."
            />
          }
          ListFooterComponent={
            users.length < total ? (
              <TouchableOpacity
                style={styles.loadMore}
                onPress={fetchMore}
                disabled={loadingMore}
                accessibilityRole="button"
                accessibilityLabel="Load more users"
              >
                {loadingMore
                  ? <ActivityIndicator size="small" color={Colors.primary} />
                  : <Text style={styles.loadMoreText}>Load more</Text>}
              </TouchableOpacity>
            ) : null
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterArea: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  listLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing['3xl'],
  },
  listEmpty: { flex: 1 },
  separator: { height: Spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  rowContent: { flex: 1, gap: 3 },
  rowName: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  rowEmail: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  rowBadges: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginTop: 4,
  },
  loadMore: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  loadMoreText: {
    fontSize: Typography.sm,
    color: Colors.primary,
    fontWeight: Typography.semiBold,
  },
});
