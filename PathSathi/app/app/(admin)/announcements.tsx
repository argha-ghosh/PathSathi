// app/(admin)/announcements.tsx
// AnnouncementsScreen — create, list and delete platform announcements.
// Opened from the Dashboard button, not a tab.

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiClient, ApiError } from '../../services/api';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import ScreenContainer from '../../components/admin/ScreenContainer';
import LoadingView    from '../../components/admin/LoadingView';
import ErrorView      from '../../components/admin/ErrorView';
import EmptyView      from '../../components/admin/EmptyView';
import AppButton      from '../../components/admin/AppButton';
import AppInput       from '../../components/admin/AppInput';
import ConfirmModal   from '../../components/admin/ConfirmModal';
import { Colors, Spacing, Radius, Typography, Shadow } from '../../constants/theme';

type Audience = 'all' | 'student' | 'tutor';

interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  expiresAt?: string;
  createdAt: string;
  displayStatus?: 'active' | 'expired';
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function AnnouncementsScreen() {
  const [items,        setItems]        = useState<Announcement[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState<string | null>(null);
  const [showForm,     setShowForm]     = useState(false);
  const [submitting,   setSubmitting]   = useState(false);
  const [submitError,  setSubmitError]  = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [deleting,     setDeleting]     = useState(false);

  const [title,     setTitle]     = useState('');
  const [message,   setMessage]   = useState('');
  const [audience,  setAudience]  = useState<Audience>('all');
  const [expiresAt, setExpiresAt] = useState('');
  const [formErrors, setFormErrors] = useState({ title: '', message: '', expiresAt: '' });

  const keyboardHeight = useKeyboardHeight();

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchList = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const { data } = await apiClient.get<Announcement[]>('/api/admin/announcements');
      if (mountedRef.current) setItems(data);
    } catch (err) {
      if (mountedRef.current)
        setError(err instanceof Error ? err.message : 'Failed to load announcements.');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchList(); }, [fetchList]);

  function validateForm(): boolean {
    const errors = { title: '', message: '', expiresAt: '' };
    let valid = true;
    if (!title.trim()) {
      errors.title = 'Title is required.'; valid = false;
    } else if (title.trim().length > 80) {
      errors.title = 'Max 80 characters.'; valid = false;
    }
    if (!message.trim()) {
      errors.message = 'Message is required.'; valid = false;
    } else if (message.trim().length > 500) {
      errors.message = 'Max 500 characters.'; valid = false;
    }
    if (expiresAt.trim()) {
      const d = new Date(expiresAt.trim());
      if (isNaN(d.getTime()) || d <= new Date()) {
        errors.expiresAt = 'Must be a valid future date (YYYY-MM-DD).';
        valid = false;
      }
    }
    setFormErrors(errors);
    return valid;
  }

  async function handleSubmit() {
    if (!validateForm()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload: Record<string, string> = {
        title: title.trim(),
        message: message.trim(),
        audience,
      };
      if (expiresAt.trim()) {
        payload.expiresAt = new Date(expiresAt.trim()).toISOString();
      }
      const { data } = await apiClient.post<Announcement>(
        '/api/admin/announcements',
        payload,
      );
      if (!mountedRef.current) return;
      setItems((prev) => [{ ...data, displayStatus: 'active' }, ...prev]);
      setTitle(''); setMessage(''); setAudience('all'); setExpiresAt('');
      setShowForm(false);
    } catch (err) {
      if (mountedRef.current)
        setSubmitError(
          err instanceof ApiError ? err.message : 'Failed to create announcement.',
        );
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/api/admin/announcements/${deleteTarget.id}`);
      if (!mountedRef.current) return;
      setItems((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch {
      if (mountedRef.current) setDeleteTarget(null);
    } finally {
      if (mountedRef.current) setDeleting(false);
    }
  }

  function renderItem({ item }: { item: Announcement }) {
    const isExpired = item.displayStatus === 'expired';
    return (
      <View style={[styles.card, isExpired && styles.cardExpired]}>
        <View style={styles.cardRow}>
          <Text
            style={[styles.cardTitle, isExpired && styles.cardTitleExpired]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <View style={[styles.statusPill, isExpired ? styles.pillExpired : styles.pillActive]}>
            <Text style={[styles.pillText, isExpired ? styles.pillTextExpired : styles.pillTextActive]}>
              {isExpired ? 'Expired' : 'Active'}
            </Text>
          </View>
        </View>
        <Text style={styles.cardBody} numberOfLines={2}>{item.body}</Text>
        <View style={styles.cardFooter}>
          <Text style={styles.cardMeta}>
            {item.audience === 'all'
              ? 'All users'
              : item.audience.charAt(0).toUpperCase() + item.audience.slice(1) + 's'}
            {' · '}{formatDate(item.createdAt)}
            {item.expiresAt ? ` · Expires ${formatDate(item.expiresAt)}` : ''}
          </Text>
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => setDeleteTarget(item)}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.title}`}
          >
            <Ionicons name="trash-outline" size={16} color={Colors.error} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScreenContainer padHorizontal={false}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Announcements</Text>
        <TouchableOpacity
          style={[styles.addBtn, showForm && styles.addBtnActive]}
          onPress={() => { setShowForm((v) => !v); setSubmitError(null); }}
          accessibilityRole="button"
          accessibilityLabel={showForm ? 'Cancel' : 'Create announcement'}
        >
          <Ionicons
            name={showForm ? 'close' : 'add'}
            size={20}
            color={showForm ? Colors.error : Colors.primary}
          />
          <Text style={[styles.addBtnText, showForm && styles.addBtnTextActive]}>
            {showForm ? 'Cancel' : 'Create'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Create form ── */}
      {showForm && (
        <ScrollView
          style={styles.form}
          // Extra space so the keyboard never hides the fields or the button
          contentContainerStyle={{ paddingBottom: keyboardHeight }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {submitError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>⚠ {submitError}</Text>
            </View>
          ) : null}

          <AppInput
            label="Title (max 80)"
            value={title}
            onChangeText={(v) => { setTitle(v); setFormErrors((e) => ({ ...e, title: '' })); }}
            placeholder="Announcement title…"
            error={formErrors.title}
          />
          <AppInput
            label="Message (max 500)"
            value={message}
            onChangeText={(v) => { setMessage(v); setFormErrors((e) => ({ ...e, message: '' })); }}
            placeholder="Announcement body…"
            error={formErrors.message}
          />

          <Text style={styles.fieldLabel}>Audience</Text>
          <View style={styles.audienceRow}>
            {(['all', 'student', 'tutor'] as Audience[]).map((a) => (
              <TouchableOpacity
                key={a}
                style={[styles.audiencePill, audience === a && styles.audiencePillActive]}
                onPress={() => setAudience(a)}
                accessibilityRole="button"
                accessibilityLabel={a}
              >
                <Text style={[styles.audiencePillText, audience === a && styles.audiencePillTextActive]}>
                  {a.charAt(0).toUpperCase() + a.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <AppInput
            label="Expires at (optional, YYYY-MM-DD)"
            value={expiresAt}
            onChangeText={(v) => { setExpiresAt(v); setFormErrors((e) => ({ ...e, expiresAt: '' })); }}
            placeholder="e.g. 2027-01-01"
            error={formErrors.expiresAt}
            keyboardType="numbers-and-punctuation"
          />

          <AppButton
            label="Post Announcement"
            onPress={handleSubmit}
            loading={submitting}
            fullWidth
          />
          <View style={{ height: Spacing.base }} />
        </ScrollView>
      )}

      {/* ── List ── */}
      {showForm ? null : loading ? (
        <LoadingView message="Loading announcements…" />
      ) : error ? (
        <ErrorView message={error} onRetry={fetchList} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[styles.list, items.length === 0 && styles.listEmpty]}
          ListEmptyComponent={
            <EmptyView
              icon="megaphone-outline"
              title="No announcements"
              subtitle='Tap "Create" to post the first one.'
            />
          }
          ItemSeparatorComponent={() => <View style={{ height: Spacing.xs }} />}
          showsVerticalScrollIndicator={false}
        />
      )}

      <ConfirmModal
        visible={!!deleteTarget}
        title="Delete Announcement"
        message={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        confirmVariant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primarySurface,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
  },
  addBtnActive: { backgroundColor: Colors.errorSurface },
  addBtnText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
  addBtnTextActive: { color: Colors.error },
  form: {
    flex: 1, // the form takes the whole screen while it is open
    padding: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  fieldLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.xs,
  },
  audienceRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  audiencePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  audiencePillActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primarySurface,
  },
  audiencePillText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
  },
  audiencePillTextActive: { color: Colors.primary },
  errorBanner: {
    backgroundColor: Colors.errorSurface,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    marginBottom: Spacing.sm,
  },
  errorText: { fontSize: Typography.sm, color: Colors.error },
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
  cardExpired: { opacity: 0.6 },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardTitle: {
    flex: 1,
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  cardTitleExpired: { color: Colors.textTertiary },
  statusPill: {
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  pillActive: { backgroundColor: Colors.acceptedSurface },
  pillExpired: { backgroundColor: Colors.border },
  pillText: { fontSize: Typography.xs, fontWeight: Typography.semiBold },
  pillTextActive: { color: Colors.accepted },
  pillTextExpired: { color: Colors.textTertiary },
  cardBody: { fontSize: Typography.sm, color: Colors.textSecondary },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardMeta: { fontSize: Typography.xs, color: Colors.textTertiary, flex: 1 },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    backgroundColor: Colors.errorSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
