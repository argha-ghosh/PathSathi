// app/(student)/applicants/[postId].tsx — Applicants Management
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../../../components/Avatar';
import { StatusBadge } from '../../../components/StatusBadge';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { EmptyState } from '../../../components/EmptyState';
import { getApplicants, updateApplicationStatus } from '../../../services/studentApi';
import { Colors, Radius, Shadow, Spacing, Typography } from '../../../constants/theme';
import { formatSalary, timeAgo } from '../../../utils/format';
import type { Application } from '../../../types';

export default function ApplicantsScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchApplicants = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getApplicants(postId);
      setApplications(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load applicants.');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => { fetchApplicants(); }, [fetchApplicants]);

  async function handleAction(appId: string, action: 'accepted' | 'rejected') {
    const actionLabel = action === 'accepted' ? 'Accept' : 'Reject';
    Alert.alert(
      `${actionLabel} Applicant`,
      `Are you sure you want to ${actionLabel.toLowerCase()} this tutor?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: actionLabel,
          style: action === 'rejected' ? 'destructive' : 'default',
          onPress: async () => {
            setActionLoading(appId);
            try {
              const updated = await updateApplicationStatus(appId, action);
              setApplications((prev) =>
                prev.map((a) => (a.id === appId ? { ...a, status: updated.status } : a)),
              );
              Alert.alert(
                'Done!',
                action === 'accepted'
                  ? 'Tutor accepted. They will be notified.'
                  : 'Application rejected.',
              );
            } catch (e) {
              Alert.alert('Error', e instanceof Error ? e.message : 'Action failed.');
            } finally {
              setActionLoading(null);
            }
          },
        },
      ],
    );
  }

  const pendingCount = applications.filter((a) => a.status === 'pending').length;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Applicants</Text>
          {pendingCount > 0 && (
            <Text style={styles.pendingCount}>{pendingCount} pending</Text>
          )}
        </View>
        <View style={{ width: 36 }} />
      </View>

      {loading ? <LoadingState message="Loading applicants..." />
        : error ? <ErrorState message={error} onRetry={fetchApplicants} />
        : (
          <FlatList
            data={applications}
            keyExtractor={(a) => a.id}
            renderItem={({ item }) => (
              <ApplicantCard
                application={item}
                onAccept={() => handleAction(item.id, 'accepted')}
                onReject={() => handleAction(item.id, 'rejected')}
                actionLoading={actionLoading === item.id}
              />
            )}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              applications.length > 0 ? (
                <View style={styles.listHeader}>
                  <Text style={styles.listHeaderText}>{applications.length} tutor{applications.length !== 1 ? 's' : ''} applied</Text>
                </View>
              ) : null
            }
            ListEmptyComponent={
              <EmptyState
                icon="person-outline"
                title="No applicants yet"
                subtitle="No tutors have applied to this post yet. Please check again later."
              />
            }
          />
        )
      }
    </SafeAreaView>
  );
}

function ApplicantCard({
  application, onAccept, onReject, actionLoading,
}: {
  application: Application;
  onAccept: () => void;
  onReject: () => void;
  actionLoading: boolean;
}) {
  const { tutor, status, message, appliedAt } = application;
  const isPending = status === 'pending';

  return (
    <View style={acStyles.card}>
      {/* Tutor header */}
      <View style={acStyles.tutorRow}>
        <Avatar name={tutor.name} photo={tutor.photo} size={52} />
        <View style={acStyles.tutorInfo}>
          <View style={acStyles.nameRow}>
            <Text style={acStyles.name}>{tutor.name}</Text>
            {tutor.verification.status === 'verified' && (
              <Ionicons name="checkmark-circle" size={14} color={Colors.verified} />
            )}
          </View>
          <Text style={acStyles.university}>{tutor.university}</Text>
          <Text style={acStyles.dept}>{tutor.department} · {tutor.year}</Text>
        </View>
        <StatusBadge status={status} />
      </View>

      {/* Tutor meta */}
      <View style={acStyles.metaRow}>
        <MetaChip icon="time-outline" label={tutor.experience} />
        <MetaChip icon="cash-outline" label={formatSalary(tutor.expectedSalary)} />
        <MetaChip icon="laptop-outline" label={tutor.teachingMethod} />
      </View>

      {/* Subjects */}
      <View style={acStyles.subjectsRow}>
        {tutor.subjects.slice(0, 4).map((s) => (
          <View key={s} style={acStyles.subjectChip}>
            <Text style={acStyles.subjectText}>{s}</Text>
          </View>
        ))}
      </View>

      {/* Application message */}
      <View style={acStyles.messageBox}>
        <Text style={acStyles.messageLabel}>Application Message</Text>
        <Text style={acStyles.messageText}>{message}</Text>
      </View>

      {/* Footer */}
      <View style={acStyles.footer}>
        <View style={acStyles.appliedRow}>
          <Ionicons name="time-outline" size={12} color={Colors.textTertiary} />
          <Text style={acStyles.appliedText}>Applied {timeAgo(appliedAt)}</Text>
        </View>

        {isPending && (
          <View style={acStyles.actionBtns}>
            <TouchableOpacity
              style={acStyles.rejectBtn}
              onPress={onReject}
              disabled={actionLoading}
              activeOpacity={0.8}
            >
              <Ionicons name="close-outline" size={16} color={Colors.rejected} />
              <Text style={acStyles.rejectText}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={acStyles.acceptBtn}
              onPress={onAccept}
              disabled={actionLoading}
              activeOpacity={0.8}
            >
              <Ionicons name="checkmark-outline" size={16} color={Colors.textInverse} />
              <Text style={acStyles.acceptText}>Accept</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
}

function MetaChip({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={acStyles.chip}>
      <Ionicons name={icon} size={11} color={Colors.textTertiary} />
      <Text style={acStyles.chipText} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.primary },
  backBtn: { width: 36, height: 36, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerCenter: { alignItems: 'center' },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textInverse },
  pendingCount: { fontSize: Typography.xs, color: Colors.primaryLight },
  list: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  listHeader: { marginBottom: Spacing.sm },
  listHeaderText: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
});

const acStyles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: Spacing.base, marginBottom: Spacing.md, gap: Spacing.sm, ...Shadow.md },
  tutorRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  tutorInfo: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textPrimary },
  university: { fontSize: Typography.sm, color: Colors.textSecondary },
  dept: { fontSize: Typography.xs, color: Colors.textTertiary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: Colors.background, paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full },
  chipText: { fontSize: Typography.xs, color: Colors.textSecondary },
  subjectsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  subjectChip: { backgroundColor: Colors.primarySurface, paddingHorizontal: 10, paddingVertical: 3, borderRadius: Radius.full },
  subjectText: { fontSize: Typography.xs, color: Colors.primary, fontWeight: Typography.semiBold },
  messageBox: { backgroundColor: Colors.background, borderRadius: Radius.md, padding: Spacing.sm, borderLeftWidth: 3, borderLeftColor: Colors.primary },
  messageLabel: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.textTertiary, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.3 },
  messageText: { fontSize: Typography.base, color: Colors.textSecondary, lineHeight: 20 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.divider },
  appliedRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  appliedText: { fontSize: Typography.xs, color: Colors.textTertiary },
  actionBtns: { flexDirection: 'row', gap: Spacing.xs },
  rejectBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.rejected },
  rejectText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.rejected },
  acceptBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: Radius.lg, backgroundColor: Colors.accepted },
  acceptText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.textInverse },
});
