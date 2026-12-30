// app/(admin)/escalations.tsx
// EscalationsScreen — admin inbox for open and resolved escalations.

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ScrollView, BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiClient, ApiError } from '../../services/api';
import { useEscalationCount } from '../../context/escalationCount';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import ScreenContainer from '../../components/admin/ScreenContainer';
import LoadingView    from '../../components/admin/LoadingView';
import ErrorView      from '../../components/admin/ErrorView';
import EmptyView      from '../../components/admin/EmptyView';
import AppButton      from '../../components/admin/AppButton';
import ConfirmModal   from '../../components/admin/ConfirmModal';
import AppInput       from '../../components/admin/AppInput';
import StatusBadge, { BadgeStatus } from '../../components/admin/StatusBadge';
import { Colors, Spacing, Radius, Typography, Shadow } from '../../constants/theme';

type EscStatus = 'open' | 'resolved';
type Resolution = 'dismiss' | 'suspend' | 'ban';

interface Warning {
  id: string;
  reason: string;
  severity: string;
  status: string;
  createdAt: string;
  moderatorName: string;
}

interface Escalation {
  id: string;
  source: string;
  reason: string;
  status: EscStatus;
  resolution?: string;
  note?: string;
  createdAt: string;
  userId: string;
  userName: string;
  userEmail: string;
  userStatus: string;
  reportId?: string;
  reportReason?: string;
  reportDetails?: string;
  resolvedByName?: string;
  warnings?: Warning[];
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function EscalationsScreen() {
  const [tab,         setTab]         = useState<EscStatus>('open');
  const [items,       setItems]       = useState<Escalation[]>([]);
  const { openCount, refreshCount } = useEscalationCount();
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [selected,    setSelected]    = useState<Escalation | null>(null);
  const [detailLoad,  setDetailLoad]  = useState(false);
  const [resolving,   setResolving]   = useState(false);
  const [resolution,  setResolution]  = useState<Resolution | null>(null);
  const [note,        setNote]        = useState('');
  const [noteError,   setNoteError]   = useState('');
  const [confirmRes,  setConfirmRes]  = useState<Resolution | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const keyboardHeight = useKeyboardHeight();
  const detailScroll   = useRef<ScrollView>(null);
  const detailOpen     = !!selected || detailLoad;

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchList = useCallback(async (status: EscStatus) => {
    setError(null);
    setLoading(true);
    try {
      const { data } = await apiClient.get<Escalation[]>(
        '/api/admin/escalations',
        { params: { status } },
      );
      if (!mountedRef.current) return;
      setItems(data);
      refreshCount(); // keep the tab badge in step with the list
    } catch (err) {
      if (mountedRef.current)
        setError(err instanceof Error ? err.message : 'Failed to load escalations.');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [refreshCount]);

  // Reload each time the tab is opened, so new cases show up.
  useFocusEffect(useCallback(() => { void fetchList(tab); }, [tab, fetchList]));

  // Android back button closes the open case instead of leaving the screen.
  useFocusEffect(useCallback(() => {
    if (!detailOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelected(null);
      return true;
    });
    return () => sub.remove();
  }, [detailOpen]));

  // The form is at the bottom, so bring it above the open keyboard.
  useEffect(() => {
    if (keyboardHeight > 0) {
      requestAnimationFrame(() => detailScroll.current?.scrollToEnd({ animated: true }));
    }
  }, [keyboardHeight]);

  async function openDetail(item: Escalation) {
    setDetailLoad(true);
    setActionError(null);
    setResolution(null);
    setNote('');
    setNoteError('');
    try {
      const { data } = await apiClient.get<Escalation>(
        `/api/admin/escalations/${item.id}`,
      );
      setSelected(data);
    } catch {
      setSelected(item);
    } finally {
      setDetailLoad(false);
    }
  }

  async function handleResolve() {
    if (!selected || !resolution) return;
    if (!note.trim()) { setNoteError('Note is required.'); return; }
    setNoteError('');
    if (resolution === 'suspend' || resolution === 'ban') {
      setConfirmRes(resolution);
      return;
    }
    await submitResolve(resolution);
  }

  async function submitResolve(res: Resolution) {
    if (!selected) return;
    setResolving(true);
    setActionError(null);
    try {
      await apiClient.patch(`/api/admin/escalations/${selected.id}`, {
        resolution: res,
        note: note.trim(),
      });
      if (!mountedRef.current) return;
      setSelected(null);
      void fetchList(tab);
    } catch (err) {
      if (mountedRef.current)
        setActionError(err instanceof ApiError ? err.message : 'Failed to resolve.');
    } finally {
      if (mountedRef.current) setResolving(false);
    }
  }

  function renderItem({ item }: { item: Escalation }) {
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => openDetail(item)}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={`Escalation for ${item.userName}`}
      >
        <View style={styles.cardRow}>
          <Text style={styles.cardName}>{item.userName}</Text>
          <Text style={styles.cardDate}>{formatDate(item.createdAt)}</Text>
        </View>
        <Text style={styles.cardReason} numberOfLines={2}>{item.reason}</Text>
        <View style={styles.cardFooter}>
          <View style={styles.sourcePill}>
            <Text style={styles.sourceText}>{item.source}</Text>
          </View>
          {item.status === 'resolved' && item.resolution && (
            <StatusBadge status={item.resolution as BadgeStatus} />
          )}
        </View>
      </TouchableOpacity>
    );
  }

  // ── One case, full screen ──
  // A normal view, not a <Modal>: a Modal is a separate Android window, where
  // the keyboard events used by useKeyboardHeight are not reliable.
  if (detailOpen) {
    return (
      <ScreenContainer>
        {detailLoad ? (
          <LoadingView message="Loading…" />
        ) : selected ? (
          <ScrollView
            ref={detailScroll}
            // Extra space so the keyboard never hides the note or the button
            contentContainerStyle={[
              styles.detail,
              { paddingBottom: Spacing['3xl'] + keyboardHeight },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>Escalation</Text>
              <TouchableOpacity
                onPress={() => setSelected(null)}
                accessibilityLabel="Close"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* User */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>User</Text>
              <Text style={styles.sectionValue}>{selected.userName}</Text>
              <Text style={styles.sectionSub}>{selected.userEmail}</Text>
              <StatusBadge status={selected.userStatus as BadgeStatus} />
            </View>

            {/* Reason */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Reason</Text>
              <Text style={styles.sectionValue}>{selected.reason}</Text>
              <Text style={styles.sectionSub}>Source: {selected.source}</Text>
            </View>

            {/* Related report */}
            {selected.reportId ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Related Report</Text>
                <Text style={styles.sectionValue}>{selected.reportReason}</Text>
                {selected.reportDetails ? (
                  <Text style={styles.sectionSub}>{selected.reportDetails}</Text>
                ) : null}
              </View>
            ) : null}

            {/* Warnings */}
            {selected.warnings && selected.warnings.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>
                  Warnings ({selected.warnings.length})
                </Text>
                {selected.warnings.map((w) => (
                  <View
                    key={w.id}
                    style={[styles.warnRow, w.status === 'revoked' && styles.warnRevoked]}
                  >
                    <Text style={styles.warnReason}>{w.reason}</Text>
                    <Text style={styles.warnMeta}>
                      {w.severity} · {w.status} · {formatDate(w.createdAt)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Resolve form — open only */}
            {selected.status === 'open' ? (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Resolve</Text>

                {actionError ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorText}>⚠ {actionError}</Text>
                  </View>
                ) : null}

                <View style={styles.resRow}>
                  {(['dismiss', 'suspend', 'ban'] as Resolution[]).map((r) => (
                    <TouchableOpacity
                      key={r}
                      style={[styles.resPill, resolution === r && styles.resPillActive]}
                      onPress={() => { setResolution(r); setActionError(null); }}
                      accessibilityRole="button"
                      accessibilityLabel={r}
                    >
                      <Text
                        style={[
                          styles.resPillText,
                          resolution === r && styles.resPillTextActive,
                        ]}
                      >
                        {r.charAt(0).toUpperCase() + r.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <AppInput
                  label="Note (required)"
                  value={note}
                  onChangeText={(v) => { setNote(v); setNoteError(''); }}
                  placeholder="Explain your decision…"
                  error={noteError}
                />

                <AppButton
                  label="Confirm Resolution"
                  onPress={handleResolve}
                  loading={resolving}
                  fullWidth
                  variant={resolution === 'ban' ? 'danger' : 'primary'}
                />
              </View>
            ) : (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Resolution</Text>
                <Text style={styles.sectionValue}>{selected.resolution}</Text>
                {selected.note ? (
                  <Text style={styles.sectionSub}>{selected.note}</Text>
                ) : null}
                {selected.resolvedByName ? (
                  <Text style={styles.sectionSub}>By {selected.resolvedByName}</Text>
                ) : null}
              </View>
            )}
          </ScrollView>
        ) : null}

        {/* Confirm suspend / ban */}
        <ConfirmModal
          visible={!!confirmRes}
          title={confirmRes === 'ban' ? 'Ban User' : 'Suspend User'}
          message={
            confirmRes === 'ban'
              ? `Permanently ban ${selected?.userName}?`
              : `Suspend ${selected?.userName}? They will not be able to log in.`
          }
          confirmLabel={confirmRes === 'ban' ? 'Ban' : 'Suspend'}
          confirmVariant="danger"
          onConfirm={() => {
            const r = confirmRes!;
            setConfirmRes(null);
            void submitResolve(r);
          }}
          onCancel={() => setConfirmRes(null)}
          loading={resolving}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer padHorizontal={false}>

      {/* ── Tab switcher with open badge ── */}
      <View style={styles.tabRow}>
        {(['open', 'resolved'] as EscStatus[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'open' ? 'Open' : 'Resolved'}
            </Text>
            {t === 'open' && openCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{openCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* ── List ── */}
      {loading ? (
        <LoadingView message="Loading escalations…" />
      ) : error ? (
        <ErrorView message={error} onRetry={() => fetchList(tab)} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, items.length === 0 && styles.listEmpty]}
          ListEmptyComponent={
            <EmptyView
              icon="warning-outline"
              title="No escalations"
              subtitle={tab === 'open' ? 'No open cases right now.' : 'No resolved cases yet.'}
            />
          }
          ItemSeparatorComponent={() => <View style={{ height: Spacing.xs }} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    backgroundColor: Colors.border,
    margin: Spacing.base,
    marginBottom: 0,
    borderRadius: Radius.lg,
    padding: 3,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
  tabActive: { backgroundColor: Colors.surface, ...Shadow.sm },
  tabText: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
  },
  tabTextActive: { color: Colors.primary },
  badge: {
    backgroundColor: Colors.error,
    borderRadius: Radius.full,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    fontSize: Typography.xs,
    color: Colors.textInverse,
    fontWeight: Typography.bold,
  },
  list: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  listEmpty: { flex: 1 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
    gap: Spacing.xs,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  cardDate: { fontSize: Typography.xs, color: Colors.textTertiary },
  cardReason: { fontSize: Typography.sm, color: Colors.textSecondary },
  cardFooter: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: 4 },
  sourcePill: {
    backgroundColor: Colors.primarySurface,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  sourceText: {
    fontSize: Typography.xs,
    color: Colors.primary,
    fontWeight: Typography.semiBold,
  },
  detail: { gap: Spacing.base },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  section: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  sectionLabel: {
    fontSize: Typography.xs,
    color: Colors.textTertiary,
    fontWeight: Typography.semiBold,
    textTransform: 'uppercase',
  },
  sectionValue: {
    fontSize: Typography.base,
    color: Colors.textPrimary,
    fontWeight: Typography.semiBold,
  },
  sectionSub: { fontSize: Typography.sm, color: Colors.textSecondary },
  warnRow: {
    backgroundColor: Colors.warningSurface,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    gap: 2,
  },
  warnRevoked: { opacity: 0.4 },
  warnReason: { fontSize: Typography.sm, color: Colors.textPrimary },
  warnMeta: { fontSize: Typography.xs, color: Colors.textSecondary },
  resRow: { flexDirection: 'row', gap: Spacing.sm },
  resPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  resPillActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySurface },
  resPillText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
  },
  resPillTextActive: { color: Colors.primary },
  errorBanner: {
    backgroundColor: Colors.errorSurface,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
  },
  errorText: { fontSize: Typography.sm, color: Colors.error },
});
