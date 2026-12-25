import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
    FlatList,
    RefreshControl,
    StatusBar,
    StyleSheet,
    Text,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { filterByStatus, useMyApplications } from '../../hooks/useMyApplications';

// Reusable tutor components
import { ApplicationCard } from '../../components/tutor/ApplicationCard';
import { EmptyState } from '../../components/tutor/EmptyState';
import { ErrorState } from '../../components/tutor/ErrorState';
import { LoadingState } from '../../components/tutor/LoadingState';
import { SegmentedTabs } from '../../components/tutor/SegmentedTabs';

import type { Tab } from '../../components/tutor/SegmentedTabs';
import { Colors, Spacing, Typography } from '../../constants/theme';
import type { Application, ApplicationStatus } from '../../types/tutor';

// Withdrawing deletes an application, so there are only these tabs.
type TabKey = ApplicationStatus | 'all';

export default function ApplicationsScreen() {
  const {
    data,
    loading,
    error,
    refetch,
    withdraw,
    withdrawing,
    withdrawError,
  } = useMyApplications();

  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [refreshing, setRefreshing] = useState(false);

  // useMyApplications reloads the list every time this screen comes into
  // focus (e.g. after applying or withdrawing on the post screen).

  async function handleRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  const counts = useMemo(() => {
    return {
      all:      data.length,
      pending:  data.filter((a) => a.status === 'pending').length,
      accepted: data.filter((a) => a.status === 'accepted').length,
      rejected: data.filter((a) => a.status === 'rejected').length,
    };
  }, [data]);

  const tabs: Tab<TabKey>[] = [
    { key: 'all',      label: 'All',      count: counts.all },
    { key: 'pending',  label: 'Pending',  count: counts.pending },
    { key: 'accepted', label: 'Accepted', count: counts.accepted },
    { key: 'rejected', label: 'Rejected', count: counts.rejected },
  ];
  const filtered = useMemo(
    () => filterByStatus(data, activeTab),
    [data, activeTab],
  );
  const emptyMessages: Record<TabKey, { title: string; description: string }> = {
    all: {
      title: 'No applications yet',
      description:
        'Browse the Tuition Board and apply to posts that match your skills.',
    },
    pending: {
      title: 'No pending applications',
      description: 'You have no applications waiting for a response right now.',
    },
    accepted: {
      title: 'No accepted applications',
      description: "Applications you've been accepted for will appear here.",
    },
    rejected: {
      title: 'No rejected applications',
      description: "Applications that weren't accepted will appear here.",
    },
  };

  function renderCard({ item }: { item: Application }) {
    return (
      <ApplicationCard
        application={item}
        onWithdraw={withdraw}
        // Navigate to the post detail screen when the card is tapped
        onViewPost={(postId) => router.push(`/(tutor)/board/${postId}`)}
        isWithdrawing={withdrawing === item.id}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.background} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Applications</Text>
        <Text style={styles.headerSub}>Track your tuition applications</Text>
      </View>

      {/* Withdraw error banner — shown when ApplicationCard's withdraw call fails */}
      {withdrawError ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={15} color={Colors.error} />
          <Text style={styles.errorBannerText}>{withdrawError}</Text>
        </View>
      ) : null}

      <View style={styles.tabsRow}>
        <SegmentedTabs
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />
      </View>
      {loading && !refreshing ? (
        <LoadingState message="Loading applications…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderCard}
          contentContainerStyle={[
            styles.listContent,
            filtered.length === 0 && styles.listContentEmpty,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          // ListEmptyComponent renders when filtered is an empty array.
          // The message and action change based on the active tab.
          ListEmptyComponent={
            <EmptyState
              icon="document-text-outline"
              title={emptyMessages[activeTab].title}
              description={emptyMessages[activeTab].description}
              // On the 'all' tab, offer a shortcut to browse the Board
              actionLabel={activeTab === 'all' ? 'Browse Board' : undefined}
              onAction={
                activeTab === 'all'
                  ? () => router.push('/(tutor)/board')
                  : undefined
              }
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

// Styles
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    paddingBottom: Spacing.md,
  },
  headerTitle: {
    fontSize: Typography['3xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  tabsRow: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.md,
  },
  listContent: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing['2xl'],
  },
  listContentEmpty: {
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.errorSurface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.rejectedBorder,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  errorBannerText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.error,
  },
});
