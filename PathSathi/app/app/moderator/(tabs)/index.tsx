import { LoadingState, ErrorState } from '@/components/moderator/feedback';
import { Colors, Radius, Shadow, Spacing, Typography } from '@/constants/theme';
import { useDemoAuth } from '@/context/demo-auth';
import { useModeration } from '@/context/moderation';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type StatCard = {
  label: string;
  value: number;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconColor: string;
  iconBackground: string;
  onPress: () => void;
};

export default function ModeratorDashboard() {
  const router = useRouter();
  const { currentUser } = useDemoAuth();
  const {
    dashboard,
    dashboardStatus,
    dashboardError,
    dashboardRefreshing,
    refreshDashboard,
  } = useModeration();

  useFocusEffect(
    useCallback(() => {
      void refreshDashboard();
    }, [refreshDashboard]),
  );

  if (dashboardStatus === 'loading' && !dashboard) {
    return <LoadingState message="Loading dashboard..." />;
  }

  if (dashboardStatus === 'error' && !dashboard) {
    return (
      <ErrorState
        title="Could not load dashboard"
        message={dashboardError ?? 'Please check your connection and try again.'}
        onRetry={() => void refreshDashboard()}
      />
    );
  }

  const stats = dashboard ?? {
    pendingVerifications: 0,
    approvedTutors: 0,
    pendingDocuments: 0,
    openReports: 0,
    processedReports: 0,
    escalatedCases: 0,
    actionsRecorded: 0,
  };

  const cards: StatCard[] = [
    {
      label: 'Pending Verifications',
      value: stats.pendingVerifications,
      icon: 'shield-checkmark-outline',
      iconColor: Colors.primary,
      iconBackground: Colors.primarySurface,
      onPress: () => router.navigate('/moderator/verify'),
    },
    {
      label: 'Pending Documents',
      value: stats.pendingDocuments,
      icon: 'document-attach-outline',
      iconColor: Colors.primary,
      iconBackground: Colors.primarySurface,
      onPress: () => router.navigate('/moderator/documents'),
    },
    {
      label: 'Open Reports',
      value: stats.openReports,
      icon: 'flag-outline',
      iconColor: Colors.primaryDark,
      iconBackground: Colors.primarySurface,
      onPress: () =>
        router.navigate({
          pathname: '/moderator/reports',
          params: { filter: 'Open' },
        }),
    },
    {
      label: 'Approved Tutors',
      value: stats.approvedTutors,
      icon: 'checkmark-circle-outline',
      iconColor: Colors.accepted,
      iconBackground: Colors.acceptedSurface,
      onPress: () => router.navigate('/moderator/history'),
    },
    {
      label: 'Processed Reports',
      value: stats.processedReports,
      icon: 'document-text-outline',
      iconColor: Colors.warning,
      iconBackground: Colors.warningSurface,
      onPress: () =>
        router.navigate({
          pathname: '/moderator/reports',
          params: { filter: 'Processed' },
        }),
    },
    {
      label: 'Escalated Cases',
      value: stats.escalatedCases,
      icon: 'arrow-up-circle-outline',
      iconColor: Colors.error,
      iconBackground: Colors.errorSurface,
      onPress: () =>
        router.navigate({
          pathname: '/moderator/reports',
          params: { filter: 'Escalated' },
        }),
    },
    {
      label: 'Actions Recorded',
      value: stats.actionsRecorded,
      icon: 'time-outline',
      iconColor: Colors.primary,
      iconBackground: Colors.primarySurface,
      onPress: () => router.navigate('/moderator/history'),
    },
  ];

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={dashboardRefreshing}
          onRefresh={() => void refreshDashboard()}
          tintColor={Colors.primary}
          colors={[Colors.primary]}
        />
      }
    >
      <View style={styles.wrapper}>
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeText}>Welcome,</Text>
          <Text style={styles.userName}>
            {currentUser?.fullName ?? 'Moderator'}
          </Text>
          <Text style={styles.heading}>Moderator Dashboard</Text>
          <Text style={styles.subtitle}>Platform Overview</Text>
        </View>

        {dashboardError && (
          <View style={styles.bannerError} accessibilityLiveRegion="polite">
            <Text style={styles.bannerErrorText}>{dashboardError}</Text>
            <Pressable
              onPress={() => void refreshDashboard()}
              accessibilityRole="button"
              accessibilityLabel="Retry refreshing dashboard"
            >
              <Text style={styles.bannerRetryText}>Retry</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.grid}>
          {cards.map((card, index) => (
            <Pressable
              key={card.label}
              style={({ pressed }) => [
                styles.card,
                // An odd last card fills its row
                index === cards.length - 1 && cards.length % 2 === 1 && styles.cardWide,
                pressed && styles.pressed,
              ]}
              onPress={card.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${card.value} ${card.label}`}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: card.iconBackground },
                ]}
              >
                <Ionicons name={card.icon} size={28} color={card.iconColor} />
              </View>

              <Text style={styles.cardValue}>{card.value}</Text>
              <Text style={styles.cardLabel}>{card.label}</Text>

              <Ionicons
                name="chevron-forward"
                size={16}
                color={Colors.textTertiary}
                style={styles.cardArrow}
              />
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xl,
  },
  wrapper: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  welcomeSection: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  welcomeText: {
    fontSize: Typography.lg,
    color: Colors.textSecondary,
  },
  userName: {
    fontSize: 26,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  heading: {
    fontSize: 22,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    marginTop: 6,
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  card: {
    width: '48.2%',
    minHeight: 165,
    borderRadius: Radius.xl,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    ...Shadow.sm,
  },
  cardWide: {
    width: '100%',
  },
  pressed: {
    opacity: 0.78,
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardValue: {
    fontSize: 34,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.base,
  },
  cardLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginTop: Spacing.xs,
    paddingRight: 10,
  },
  cardArrow: {
    position: 'absolute',
    bottom: 13,
    right: 12,
  },
});
