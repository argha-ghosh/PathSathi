// app/(student)/profile.tsx — Student Profile with full info display + edit
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, StyleSheet, Text,
  TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from '../../components/Avatar';
import { FormField } from '../../components/FormField';
import { useAuth } from '../../context/AuthContext';
import { getMyPosts } from '../../services/studentApi';
import { useBookmarks } from '../../hooks/useBookmarks';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '../../constants/theme';
import type { TuitionPost } from '../../types';

export default function ProfileScreen() {
  const { user, phone, logout, updateUser } = useAuth();
  const { bookmarkedIds } = useBookmarks();

  // Stats
  const [posts, setPosts] = useState<TuitionPost[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);

  // Edit modal
  const [editVisible, setEditVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editErrors, setEditErrors] = useState<{ name?: string; phone?: string }>({});
  const [saving, setSaving] = useState(false);

  // Load post stats
  useEffect(() => {
    if (!user) return;
    getMyPosts(user.id)
      .then(setPosts)
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, [user]);

  // Open edit modal — pre-fill with current values
  function openEdit() {
    setEditName(user?.name ?? '');
    setEditPhone(phone ?? '');
    setEditErrors({});
    setEditVisible(true);
  }

  function validateEdit(): boolean {
    const e: typeof editErrors = {};
    if (!editName.trim() || editName.trim().length < 3)
      e.name = 'Name must be at least 3 characters.';
    if (!editPhone.trim())
      e.phone = 'Phone number is required.';
    else if (!/^01[3-9]\d{8}$/.test(editPhone.trim()))
      e.phone = 'Enter a valid Bangladeshi phone number (e.g. 01712345678).';
    setEditErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validateEdit()) return;
    setSaving(true);
    try {
      await updateUser({ name: editName.trim(), phone: editPhone.trim() });
      setEditVisible(false);
      Alert.alert('Saved!', 'Your profile has been updated successfully.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => { await logout(); router.replace('/(auth)/login'); },
      },
    ]);
  }

  const openPostCount  = posts.filter((p) => p.status === 'open').length;
  const closedPostCount = posts.filter((p) => p.status !== 'open').length;
  const savedCount = bookmarkedIds().length;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Profile</Text>
        <TouchableOpacity style={styles.headerBtn} onPress={openEdit}
          accessibilityLabel="Edit profile">
          <Ionicons name="create-outline" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* ── Profile hero ── */}
        <View style={styles.hero}>
          <Avatar name={user?.name ?? 'S'} size={84} />
          <Text style={styles.heroName}>{user?.name}</Text>
          <View style={styles.roleBadge}>
            <Ionicons name="school-outline" size={13} color={Colors.primary} />
            <Text style={styles.roleText}>Student Account</Text>
          </View>
          <TouchableOpacity style={styles.editProfileBtn} onPress={openEdit} activeOpacity={0.85}>
            <Ionicons name="create-outline" size={15} color={Colors.textInverse} />
            <Text style={styles.editProfileBtnText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* ── Stats row ── */}
        <View style={styles.statsRow}>
          <StatCard
            icon="documents-outline"
            value={statsLoading ? '—' : String(openPostCount)}
            label="Open Posts"
            color={Colors.accepted}
          />
          <View style={styles.statDivider} />
          <StatCard
            icon="lock-closed-outline"
            value={statsLoading ? '—' : String(closedPostCount)}
            label="Closed Posts"
            color={Colors.textTertiary}
          />
          <View style={styles.statDivider} />
          <StatCard
            icon="bookmark-outline"
            value={String(savedCount)}
            label="Saved Tutors"
            color={Colors.primary}
          />
        </View>

        {/* ── Personal Information ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Personal Information</Text>
            <TouchableOpacity onPress={openEdit} style={styles.sectionEditBtn} activeOpacity={0.75}>
              <Ionicons name="pencil-outline" size={14} color={Colors.primary} />
              <Text style={styles.sectionEditText}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoCard}>
            <InfoRow
              icon="person-outline"
              label="Full Name"
              value={user?.name ?? '—'}
            />
            <Divider />
            <InfoRow
              icon="mail-outline"
              label="Email Address"
              value={user?.email ?? '—'}
              note="Email cannot be changed"
            />
            <Divider />
            <InfoRow
              icon="call-outline"
              label="Phone Number"
              value={phone ?? '—'}
            />
          </View>
        </View>

        {/* ── Account Information ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.infoCard}>
            <InfoRow
              icon="shield-checkmark-outline"
              label="Account Type"
              value="Student / Guardian"
            />
            <Divider />
            <InfoRow
              icon="id-card-outline"
              label="Account ID"
              value={user?.id ?? '—'}
              mono
            />
          </View>
        </View>

        {/* ── Quick Actions ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.menuCard}>
            <MenuItem icon="documents-outline"  label="My Tuition Posts"  sublabel={`${posts.length} post${posts.length !== 1 ? 's' : ''}`} onPress={() => router.push('/(student)/my-posts')} />
            <MenuItem icon="bookmark-outline"   label="Saved Tutors"      sublabel={`${savedCount} saved`} onPress={() => router.push('/(student)/bookmarks')} />
            <MenuItem icon="search-outline"     label="Browse Tutors"     onPress={() => router.push('/(student)')} />
            <MenuItem icon="add-circle-outline" label="Post New Request"  onPress={() => router.push('/(student)/create-post')} last />
          </View>
        </View>

        {/* ── Sign out ── */}
        <View style={styles.signOutSection}>
          <Pressable style={styles.signOutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={18} color={Colors.error} />
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </View>

      </ScrollView>

      {/* ── Edit Profile Modal ── */}
      <Modal
        visible={editVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditVisible(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalWrap}
        >
          <View style={styles.modalSheet}>
            {/* Modal header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity
                onPress={() => setEditVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                disabled={saving}
              >
                <Ionicons name="close" size={24} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Avatar preview */}
            <View style={styles.modalAvatarRow}>
              <Avatar name={editName || user?.name || 'S'} size={64} />
              <View style={styles.modalAvatarInfo}>
                <Text style={styles.modalAvatarName}>
                  {editName || user?.name}
                </Text>
                <Text style={styles.modalAvatarEmail}>{user?.email}</Text>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <FormField
                label="Full Name"
                value={editName}
                onChangeText={setEditName}
                placeholder="e.g. Rahim Uddin"
                error={editErrors.name}
              />

              <FormField
                label="Phone Number"
                value={editPhone}
                onChangeText={setEditPhone}
                placeholder="e.g. 01712345678"
                keyboardType="phone-pad"
                autoCapitalize="none"
                error={editErrors.phone}
              />

              {/* Email — read-only */}
              <View style={styles.readonlyField}>
                <Text style={styles.readonlyLabel}>Email Address</Text>
                <View style={styles.readonlyBox}>
                  <Ionicons name="lock-closed-outline" size={15} color={Colors.textTertiary} />
                  <Text style={styles.readonlyValue}>{user?.email}</Text>
                </View>
                <Text style={styles.readonlyNote}>Email address cannot be changed.</Text>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setEditVisible(false)}
                  disabled={saving}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <Pressable
                  style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving
                    ? <ActivityIndicator color={Colors.textInverse} size="small" />
                    : <>
                        <Ionicons name="checkmark-outline" size={18} color={Colors.textInverse} />
                        <Text style={styles.saveBtnText}>Save Changes</Text>
                      </>
                  }
                </Pressable>
              </View>

              <View style={{ height: Spacing['2xl'] }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  );
}

// ── Sub-components ────────────────────────────────────────────────

function StatCard({ icon, value, label, color }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  value: string; label: string; color: string;
}) {
  return (
    <View style={scStyles.card}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[scStyles.value, { color }]}>{value}</Text>
      <Text style={scStyles.label}>{label}</Text>
    </View>
  );
}

function InfoRow({ icon, label, value, note, mono = false }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string; value: string; note?: string; mono?: boolean;
}) {
  return (
    <View style={irStyles.row}>
      <View style={irStyles.iconWrap}>
        <Ionicons name={icon} size={17} color={Colors.primary} />
      </View>
      <View style={irStyles.content}>
        <Text style={irStyles.label}>{label}</Text>
        <Text style={[irStyles.value, mono && irStyles.mono]} numberOfLines={1}>
          {value}
        </Text>
        {note && <Text style={irStyles.note}>{note}</Text>}
      </View>
    </View>
  );
}

function Divider() {
  return <View style={{ height: 1, backgroundColor: Colors.divider, marginLeft: 52 }} />;
}

function MenuItem({ icon, label, sublabel, onPress, last = false }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string; sublabel?: string; onPress: () => void; last?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[miStyles.item, last && miStyles.itemLast]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={miStyles.iconWrap}>
        <Ionicons name={icon} size={19} color={Colors.primary} />
      </View>
      <View style={miStyles.text}>
        <Text style={miStyles.label}>{label}</Text>
        {sublabel && <Text style={miStyles.sublabel}>{sublabel}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={17} color={Colors.textTertiary} />
    </TouchableOpacity>
  );
}

// ── Styles ────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen:        { flex: 1, backgroundColor: Colors.background },
  // Header
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.primary },
  headerBtn:     { width: 36, height: 36, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitle:   { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textInverse },
  // Hero
  hero:          { alignItems: 'center', paddingTop: Spacing.xl, paddingBottom: Spacing['2xl'], backgroundColor: Colors.primary, gap: 8 },
  heroName:      { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.textInverse, marginTop: 4 },
  roleBadge:     { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: Radius.full },
  roleText:      { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textInverse },
  editProfileBtn:{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.25)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: Radius.full, marginTop: 4, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  editProfileBtnText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textInverse },
  // Stats
  statsRow:      { flexDirection: 'row', backgroundColor: Colors.surface, marginHorizontal: Spacing.base, marginTop: -Spacing.md, borderRadius: Radius.xl, ...Shadow.md, marginBottom: Spacing.base },
  statDivider:   { width: 1, backgroundColor: Colors.divider, marginVertical: Spacing.md },
  // Sections
  section:       { paddingHorizontal: Spacing.base, marginBottom: Spacing.md },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  sectionTitle:  { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: Spacing.sm },
  sectionEditBtn:{ flexDirection: 'row', alignItems: 'center', gap: 4 },
  sectionEditText: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.primary },
  infoCard:      { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: 'hidden', ...Shadow.sm },
  menuCard:      { backgroundColor: Colors.surface, borderRadius: Radius.xl, overflow: 'hidden', ...Shadow.sm },
  // Sign out
  signOutSection:{ paddingHorizontal: Spacing.base, paddingBottom: Spacing['3xl'], marginTop: Spacing.sm },
  signOutBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: TouchTarget, borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.error },
  signOutText:   { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.error },
  // Edit modal
  modalWrap:     { flex: 1, justifyContent: 'flex-end', backgroundColor: Colors.modalBackdrop },
  modalSheet:    { backgroundColor: Colors.surface, borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, maxHeight: '92%' },
  modalHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.base },
  modalTitle:    { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textPrimary },
  modalAvatarRow:{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.xl, padding: Spacing.md, backgroundColor: Colors.background, borderRadius: Radius.xl },
  modalAvatarInfo: { flex: 1 },
  modalAvatarName: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textPrimary },
  modalAvatarEmail: { fontSize: Typography.sm, color: Colors.textSecondary, marginTop: 2 },
  readonlyField: { marginBottom: Spacing.base },
  readonlyLabel: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary, marginBottom: 6 },
  readonlyBox:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: Colors.background, borderRadius: Radius.md, borderWidth: 1.5, borderColor: Colors.border, paddingHorizontal: Spacing.md, paddingVertical: 11, opacity: 0.65 },
  readonlyValue: { fontSize: Typography.base, color: Colors.textSecondary, flex: 1 },
  readonlyNote:  { fontSize: Typography.xs, color: Colors.textTertiary, marginTop: 4 },
  modalActions:  { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.base },
  cancelBtn:     { flex: 1, height: TouchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.border },
  cancelBtnText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textSecondary },
  saveBtn:       { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: TouchTarget, backgroundColor: Colors.primary, borderRadius: Radius.lg },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText:   { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textInverse },
});

const scStyles = StyleSheet.create({
  card:  { flex: 1, alignItems: 'center', paddingVertical: Spacing.base, gap: 4 },
  value: { fontSize: Typography.xl, fontWeight: Typography.bold },
  label: { fontSize: Typography.xs, color: Colors.textTertiary, textAlign: 'center' },
});

const irStyles = StyleSheet.create({
  row:     { flexDirection: 'row', alignItems: 'flex-start', padding: Spacing.base, gap: Spacing.md },
  iconWrap:{ width: 36, height: 36, borderRadius: Radius.lg, backgroundColor: Colors.primarySurface, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  content: { flex: 1 },
  label:   { fontSize: Typography.xs, color: Colors.textTertiary, marginBottom: 3, textTransform: 'uppercase', letterSpacing: 0.3 },
  value:   { fontSize: Typography.base, fontWeight: Typography.medium, color: Colors.textPrimary },
  mono:    { fontSize: Typography.xs, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', color: Colors.textSecondary },
  note:    { fontSize: Typography.xs, color: Colors.textTertiary, marginTop: 3 },
});

const miStyles = StyleSheet.create({
  item:     { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  itemLast: { borderBottomWidth: 0 },
  iconWrap: { width: 38, height: 38, borderRadius: Radius.lg, backgroundColor: Colors.primarySurface, alignItems: 'center', justifyContent: 'center' },
  text:     { flex: 1 },
  label:    { fontSize: Typography.base, fontWeight: Typography.medium, color: Colors.textPrimary },
  sublabel: { fontSize: Typography.xs, color: Colors.textTertiary, marginTop: 2 },
});
