// app/(student)/posts.tsx
// My Posts — real API only:
//   list      GET    /api/posts/mine            (applicantCount per post)
//   create    POST   /api/posts                 (form incl. migration-100 fields)
//   status    PATCH  /api/posts/:id/status      (open ⇄ closed, owner only)
//   applicants GET    /api/posts/:id/applications
//   decide    PATCH  /api/applications/:id/status (accept closes the post server-side)
// Subjects and class levels come from useCategories; the area field is free
// text because areas are not a managed category. The bookings tab and its
// mock code are gone — booking was outside the approved scope.

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useMyPosts } from '../../../hooks/useMyPosts';
import { useCategories } from '../../../hooks/useCategories';
import { useMyReports } from '../../../hooks/useMyReports';
import { ReportModal } from '../../../components/student/ReportModal';
import type {
  StudentApplication,
  StudentTuitionPost,
  TutorGender,
  TeachingMethod,
} from '../../../types/student';
import {
  Colors, Radius, Shadow, Spacing, TouchTarget, Typography,
} from '../../../constants/theme';
import { FormField } from '../../../components/student/FormField';
import { getInitials, timeAgo } from '../../../utils/format';

const TUTOR_GENDERS: TutorGender[] = ['Any', 'Male', 'Female'];
const TEACHING_METHODS: TeachingMethod[] = ['Home Tuition', 'Online', 'Both'];
const PREFERRED_TIMES = ['Morning (6am-12pm)', 'Afternoon (12pm-5pm)', 'Evening (5pm-9pm)', 'Flexible'];
const DAYS_PER_WEEK = ['1', '2', '3', '4', '5', '6', '7'];

export default function MyPostsScreen() {
  const posts = useMyPosts();
  const reportHook = useMyReports();
  const [reportTarget, setReportTarget] = useState<{ tutorId: string; tutorName: string } | null>(null);
  const {
    status, error, refetch,
    creating, createError, clearCreateError, create,
    posts: list, changingPostId, setPostStatus,
    applicantsStatus, applicants, applicantsError, loadApplicants, closeApplicants,
    decidingAppId, decideApplication,
    remove,
  } = posts;

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [applicantsPostId, setApplicantsPostId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const applicantsPost = applicantsPostId ? list.find((p) => p.id === applicantsPostId) ?? null : null;

  const params = useLocalSearchParams<{ create?: string }>();

  useEffect(() => {
    if (params.create === '1') {
      clearCreateError();
      setShowCreateModal(true);

      // Remove the query parameter after opening
      router.setParams({ create: undefined });
    }
  }, [params.create]);

  async function handleRefresh() {
    setRefreshing(true);
    refetch();
    setTimeout(() => setRefreshing(false), 600);
  }

  function confirmDelete(post: StudentTuitionPost) {
    Alert.alert(
      'Delete this post?',
      'This cannot be undone. The post and all its applications will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => { void remove(post.id); },
        },
      ],
    );
  }

  // Closing/reopening a post changes who can apply — confirm first.
  function confirmPostStatus(post: StudentTuitionPost, next: 'open' | 'closed') {
    const verb = next === 'closed' ? 'Close' : 'Reopen';
    Alert.alert(
      `${verb} this post?`,
      next === 'closed'
        ? 'Tutors will no longer be able to apply to this requirement.'
        : 'Tutors will be able to apply to this requirement again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: verb,
          style: next === 'closed' ? 'destructive' : 'default',
          onPress: () => { void setPostStatus(post.id, next); },
        },
      ],
    );
  }

  // Accepting a tutor closes the post and rejects the other applicants,
  // so it definitely needs a confirmation dialog.
  function confirmDecide(app: StudentApplication, next: 'accepted' | 'rejected') {
    const title = next === 'accepted'
      ? `Accept ${app.tutor.name}?`
      : `Reject ${app.tutor.name}?`;
    const message = next === 'accepted'
      ? 'Accepting this tutor closes your post and rejects your other pending applicants. This cannot be undone here.'
      : 'The tutor will no longer be able to apply to this post.';
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: next === 'accepted' ? 'Accept' : 'Reject',
        style: 'destructive',
        onPress: () => { void decideApplication(app.id, next); },
      },
    ]);
  }

  function openApplicants(post: StudentTuitionPost) {
    setApplicantsPostId(post.id);
    void loadApplicants(post.id);
  }

  function closeApplicantsModal() {
    closeApplicants();
    setApplicantsPostId(null);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.pageTitle}>My Posts</Text>
        <Pressable
          style={styles.addBtn}
          onPress={() => { clearCreateError(); setShowCreateModal(true); }}
          accessibilityRole="button"
          accessibilityLabel="Create a new tuition post"
        >
          <Ionicons name="add" size={22} color={Colors.textInverse} />
        </Pressable>
      </View>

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
            onPress={refetch}
            accessibilityRole="button"
            accessibilityLabel="Retry loading your posts"
          >
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : list.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="document-text-outline" size={48} color={Colors.textTertiary} />
          <Text style={styles.emptyText}>No posts yet</Text>
          <Text style={styles.emptySubText}>Create a post to find the right tutor</Text>
          <Pressable
            style={styles.createBtn}
            onPress={() => { clearCreateError(); setShowCreateModal(true); }}
            accessibilityRole="button"
            accessibilityLabel="Create post"
          >
            <Text style={styles.createBtnText}>Create Post</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              busy={changingPostId === item.id}
              onViewApplicants={() => openApplicants(item)}
              onToggleStatus={() => confirmPostStatus(item, item.status === 'open' ? 'closed' : 'open')}
              onDelete={() => confirmDelete(item)}
            />
          )}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={(
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
          )}
        />
      )}

      {/* Create Post Modal */}
      <CreatePostModal
        visible={showCreateModal}
        creating={creating}
        createError={createError}
        onClose={() => setShowCreateModal(false)}
        onCreated={() => setShowCreateModal(false)}
        create={create}
      />

      {/* Applicants Modal */}
      {applicantsPost && (
        <ApplicantsModal
          post={applicantsPost}
          applicants={applicants}
          status={applicantsStatus}
          error={applicantsError}
          decidingAppId={decidingAppId}
          onClose={closeApplicantsModal}
          onRetry={() => applicantsPostId && void loadApplicants(applicantsPostId)}
          onDecide={confirmDecide}
          onReport={(tutorId, tutorName) => setReportTarget({ tutorId, tutorName })}
        />
      )}

      {/* Report Modal — triggered from the applicants list */}
      {reportTarget && (
        <ReportModal
          visible
          tutorName={reportTarget.tutorName}
          submitting={reportHook.submitting}
          submitError={reportHook.submitError}
          onClose={() => { setReportTarget(null); reportHook.clearSubmitError(); }}
          onSubmit={async (reason, details) =>
            reportHook.submit({ targetType: 'user', targetId: reportTarget.tutorId, reason, details })
          }
        />
      )}
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// PostCard
// ---------------------------------------------------------------------------

function PostCard({
  post, busy, onViewApplicants, onToggleStatus, onDelete,
}: {
  post: StudentTuitionPost;
  busy: boolean;
  onViewApplicants: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}) {
  const statusColor = post.status === 'open' ? Colors.accepted : Colors.textTertiary;
  const salaryRange = post.maxSalary !== null && post.maxSalary > post.minSalary
    ? `৳${post.minSalary.toLocaleString()} – ৳${post.maxSalary.toLocaleString()} / month`
    : `৳${post.minSalary.toLocaleString()} / month`;

  return (
    <View style={cardStyles.card}>
      <View style={cardStyles.topRow}>
        <Text style={cardStyles.title} numberOfLines={2}>{post.title}</Text>
        <View style={[cardStyles.statusBadge, { backgroundColor: statusColor + '1A' }]}>
          <Text style={[cardStyles.statusText, { color: statusColor }]}>
            {post.status.charAt(0).toUpperCase() + post.status.slice(1)}
          </Text>
        </View>
      </View>

      <View style={cardStyles.metaRow}>
        {post.subjects.slice(0, 2).map((s) => (
          <MetaChip key={s} icon="book-outline" label={s} />
        ))}
        {post.subjects.length > 2 && (
          <MetaChip icon="book-outline" label={`+${post.subjects.length - 2}`} />
        )}
        <MetaChip icon="school-outline" label={post.classLevel} />
        <MetaChip icon="location-outline" label={post.area} />
        {post.teachingMethod ? <MetaChip icon="desktop-outline" label={post.teachingMethod} /> : null}
      </View>

      <View style={cardStyles.salaryRow}>
        <Ionicons name="cash-outline" size={14} color={Colors.textTertiary} />
        <Text style={cardStyles.salaryText}>{salaryRange}</Text>
      </View>

      <View style={cardStyles.actions}>
        <Pressable
          style={cardStyles.viewBtn}
          onPress={onViewApplicants}
          accessibilityRole="button"
          accessibilityLabel={`View applicants for ${post.title}`}
        >
          <Ionicons name="people-outline" size={16} color={Colors.primary} />
          <Text style={cardStyles.viewBtnText}>
            {post.applicantCount} Applicant{post.applicantCount !== 1 ? 's' : ''}
          </Text>
        </Pressable>
        <Pressable
          style={cardStyles.closeBtn}
          onPress={onToggleStatus}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={post.status === 'open' ? 'Close this post' : 'Reopen this post'}
        >
          {busy ? (
            <ActivityIndicator size="small" color={Colors.rejected} />
          ) : (
            <Text style={cardStyles.closeBtnText}>
              {post.status === 'open' ? 'Close' : 'Reopen'}
            </Text>
          )}
        </Pressable>
        <Pressable
          style={cardStyles.deleteBtn}
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel={`Delete ${post.title}`}
        >
          <Ionicons name="trash-outline" size={16} color={Colors.rejected} />
        </Pressable>
      </View>
    </View>
  );
}

function MetaChip({ icon, label }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }) {
  return (
    <View style={chipStyles.chip}>
      <Ionicons name={icon} size={12} color={Colors.textTertiary} />
      <Text style={chipStyles.text}>{label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// ApplicantsModal
// ---------------------------------------------------------------------------

function ApplicantsModal({
  post, applicants, status, error, decidingAppId, onClose, onRetry, onDecide, onReport,
}: {
  post: StudentTuitionPost;
  applicants: StudentApplication[];
  status: 'idle' | 'loading' | 'success' | 'error';
  error: string | null;
  decidingAppId: string | null;
  onClose: () => void;
  onRetry: () => void;
  onDecide: (app: StudentApplication, next: 'accepted' | 'rejected') => void;
  onReport: (tutorId: string, tutorName: string) => void;
}) {
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={modalStyles.safe} edges={['top', 'bottom']}>
        <View style={modalStyles.header}>
          <Text style={modalStyles.title} numberOfLines={1}>{post.title}</Text>
          <Pressable onPress={onClose} style={modalStyles.closeBtn} accessibilityLabel="Close applicants" accessibilityRole="button">
            <Ionicons name="close" size={24} color={Colors.textPrimary} />
          </Pressable>
        </View>

        {status === 'loading' ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : status === 'error' ? (
          <View style={styles.center}>
            <Ionicons name="alert-circle-outline" size={40} color={Colors.error} />
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryBtn} onPress={onRetry} accessibilityRole="button" accessibilityLabel="Retry loading applicants">
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : applicants.length === 0 ? (
          <View style={styles.center}>
            <Ionicons name="people-outline" size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>No applications yet</Text>
            <Text style={styles.emptySubText}>Tutors who apply to this post appear here</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={modalStyles.scroll}>
            {applicants.map((app) => (
              <View key={app.id} style={modalStyles.appCard}>
                <View style={modalStyles.appHeader}>
                  <View style={modalStyles.avatar}>
                    <Text style={modalStyles.avatarText}>{getInitials(app.tutor.name)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Pressable
                      onPress={() => router.push(`/(student)/tutor/${app.tutorId}` as never)}
                      accessibilityRole="button"
                      accessibilityLabel={`View profile of ${app.tutor.name}`}
                    >
                      <Text style={modalStyles.tutorName}>{app.tutor.name}</Text>
                    </Pressable>
                    <Text style={modalStyles.tutorUni} numberOfLines={1}>
                      {app.tutor.university || app.tutor.education || 'Tutor'}
                    </Text>
                  </View>
                  <View style={[
                    modalStyles.statusBadge,
                    {
                      backgroundColor: app.status === 'pending'
                        ? Colors.pendingSurface
                        : app.status === 'accepted'
                          ? Colors.acceptedSurface
                          : Colors.rejectedSurface
                    }
                  ]}>
                    <Text style={[
                      modalStyles.statusText,
                      {
                        color: app.status === 'pending'
                          ? Colors.pending
                          : app.status === 'accepted'
                            ? Colors.accepted
                            : Colors.rejected
                      }
                    ]}>
                      {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                    </Text>
                  </View>
                </View>

                <Text style={modalStyles.message}>{app.message}</Text>
                <Text style={modalStyles.time}>{timeAgo(app.appliedAt)}</Text>

                {app.status === 'pending' && (
                  <View style={modalStyles.actionRow}>
                    <Pressable
                      style={modalStyles.acceptBtn}
                      onPress={() => onDecide(app, 'accepted')}
                      disabled={decidingAppId === app.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Accept ${app.tutor.name}`}
                    >
                      <Ionicons name="checkmark" size={16} color={Colors.textInverse} />
                      <Text style={modalStyles.acceptBtnText}>Accept</Text>
                    </Pressable>
                    <Pressable
                      style={modalStyles.rejectBtn}
                      onPress={() => onDecide(app, 'rejected')}
                      disabled={decidingAppId === app.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Reject ${app.tutor.name}`}
                    >
                      <Ionicons name="close" size={16} color={Colors.rejected} />
                      <Text style={modalStyles.rejectBtnText}>Reject</Text>
                    </Pressable>
                  </View>
                )}
                {/* Report button — available for any applicant regardless of status */}
                <Pressable
                  style={modalStyles.reportBtn}
                  onPress={() => onReport(app.tutorId, app.tutor.name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Report ${app.tutor.name}`}
                >
                  <Ionicons name="flag-outline" size={14} color={Colors.rejected} />
                  <Text style={modalStyles.reportBtnText}>Report</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// CreatePostModal
// ---------------------------------------------------------------------------

interface CreatePostForm {
  title: string;
  subjects: string[];   // multi-select
  classLevel: string;
  numberOfStudents: string;
  daysPerWeek: string;
  area: string;
  division: string;
  district: string;
  minSalary: string;
  maxSalary: string;
  description: string;
}

const EMPTY_FORM: CreatePostForm = {
  title: '',
  subjects: [],
  classLevel: '',
  numberOfStudents: '1',
  daysPerWeek: '3',
  area: '',
  division: '',
  district: '',
  minSalary: '',
  maxSalary: '',
  description: '',
};

function CreatePostModal({
  visible, creating, createError, onClose, onCreated, create,
}: {
  visible: boolean;
  creating: boolean;
  createError: string | null;
  onClose: () => void;
  onCreated: () => void;
  create: (payload: import('../../../types/student').CreatePostPayload) => Promise<StudentTuitionPost | null>;
}) {
  const { subjects, classLevels, loading: categoriesLoading, error: categoriesError, retry: retryCategories } = useCategories();
  const [form, setForm] = useState<CreatePostForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  function set(key: keyof CreatePostForm, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function validate(): boolean {
    const e: Partial<Record<string, string>> = {};
    if (!form.title.trim() || form.title.trim().length < 5) e.title = 'Title must be at least 5 characters.';
    if (form.subjects.length === 0) e.subjects = 'Choose at least one subject.';
    if (!form.classLevel) e.classLevel = 'Choose a class level.';
    if (!form.area.trim()) e.area = 'Enter the tuition area.';
    const min = Number(form.minSalary);
    const max = Number(form.maxSalary);
    if (!form.minSalary || !Number.isFinite(min) || min <= 0) e.minSalary = 'Enter a valid minimum salary.';
    if (!form.maxSalary || !Number.isFinite(max) || max <= 0) e.maxSalary = 'Enter a valid maximum salary.';
    if (Number.isFinite(min) && Number.isFinite(max) && max < min) e.maxSalary = 'Max salary must be at least the min salary.';
    if (!form.description.trim() || form.description.trim().length < 6) e.description = 'Description must be at least 6 characters.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleCreate() {
    if (!validate()) return;
    const created = await create({
      title: form.title.trim(),
      subjects: form.subjects,
      classLevel: form.classLevel,
      area: form.area.trim(),
      daysPerWeek: parseInt(form.daysPerWeek, 10),
      minSalary: Number(form.minSalary),
      maxSalary: Number(form.maxSalary),
      description: form.description.trim(),
      numberOfStudents: parseInt(form.numberOfStudents, 10) || undefined,
      tutorGender: selectedGender,
      teachingMethod: selectedMethod,
      preferredTime: selectedTime || undefined,
      division: form.division.trim() || undefined,
      district: form.district.trim() || undefined,
    });
    if (created) {
      setForm(EMPTY_FORM);
      setErrors({});
      onCreated();
    }
  }

  const [selectedGender, setSelectedGender] = useState<TutorGender>('Any');
  const [selectedMethod, setSelectedMethod] = useState<TeachingMethod>('Home Tuition');
  const [selectedTime, setSelectedTime] = useState<string>(PREFERRED_TIMES[2]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={modalStyles.safe} edges={['top', 'bottom']}>
        <View style={modalStyles.header}>
          <Text style={modalStyles.title}>Post a Requirement</Text>
          <Pressable onPress={onClose} style={modalStyles.closeBtn} accessibilityLabel="Close the form" accessibilityRole="button">
            <Ionicons name="close" size={24} color={Colors.textPrimary} />
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={40}
        >
          <ScrollView contentContainerStyle={modalStyles.scroll} keyboardShouldPersistTaps="handled">
            <FormField
              label="Post Title"
              value={form.title}
              onChangeText={(t) => set('title', t)}
              placeholder="e.g. Need Math Tutor for SSC"
              error={errors.title}
            />

            {categoriesError ? (
              <View style={pickerStyles.errorRow}>
                <Text style={pickerStyles.errorText} numberOfLines={1}>Could not load subjects and class levels.</Text>
                <Pressable onPress={retryCategories} accessibilityRole="button" accessibilityLabel="Retry loading form options">
                  <Text style={pickerStyles.retryText}>Retry</Text>
                </Pressable>
              </View>
            ) : (
              <>
                {/* Multi-select subjects */}
                <View style={pickerStyles.wrapper}>
                  <Text style={pickerStyles.label}>
                    Subject{' '}
                    <Text style={{ color: Colors.textTertiary }}>
                      (select all that apply)
                    </Text>
                  </Text>
                  {categoriesLoading ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <View style={pickerStyles.multiRow}>
                      {subjects.map((opt) => {
                        const selected = form.subjects.includes(opt);
                        return (
                          <Pressable
                            key={opt}
                            style={[pickerStyles.chip, selected && pickerStyles.chipActive]}
                            onPress={() => {
                              const next = selected
                                ? form.subjects.filter((s) => s !== opt)
                                : [...form.subjects, opt];
                              setForm((prev) => ({ ...prev, subjects: next }));
                              setErrors((prev) => ({ ...prev, subjects: undefined }));
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Subject: ${opt}`}
                            accessibilityState={{ selected }}
                          >
                            {selected && (
                              <Ionicons name="checkmark" size={12} color={Colors.primary} style={{ marginRight: 2 }} />
                            )}
                            <Text style={[pickerStyles.chipText, selected && pickerStyles.chipTextActive]}>
                              {opt}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                  {errors.subjects ? (
                    <Text style={pickerStyles.errorText}>{errors.subjects}</Text>
                  ) : null}
                </View>

                <PickerRow
                  label="Class Level"
                  options={classLevels}
                  loading={categoriesLoading}
                  value={form.classLevel}
                  onChange={(v) => set('classLevel', v)}
                />
              </>
            )}

            <PickerRow label="Tutor Gender" options={TUTOR_GENDERS} value={selectedGender} onChange={setSelectedGender} />
            <PickerRow label="Teaching Method" options={TEACHING_METHODS} value={selectedMethod} onChange={setSelectedMethod} />
            <PickerRow label="Preferred Time" options={PREFERRED_TIMES} value={selectedTime} onChange={setSelectedTime} />
            <PickerRow label="Days per Week" options={DAYS_PER_WEEK} value={form.daysPerWeek} onChange={(v) => set('daysPerWeek', v)} />

            <FormField label="Area" value={form.area} onChangeText={(t) => set('area', t)} placeholder="e.g. Dhanmondi" error={errors.area} />
            <FormField label="Division (optional)" value={form.division} onChangeText={(t) => set('division', t)} placeholder="e.g. Dhaka" />
            <FormField label="District (optional)" value={form.district} onChangeText={(t) => set('district', t)} placeholder="e.g. Dhaka" />
            <FormField
              label="Number of Students"
              value={form.numberOfStudents}
              onChangeText={(t) => set('numberOfStudents', t)}
              keyboardType="numeric"
              placeholder="e.g. 2"
            />
            <FormField
              label="Min Salary (BDT/month)"
              value={form.minSalary}
              onChangeText={(t) => set('minSalary', t)}
              keyboardType="numeric"
              placeholder="e.g. 4000"
              error={errors.minSalary}
            />
            <FormField
              label="Max Salary (BDT/month)"
              value={form.maxSalary}
              onChangeText={(t) => set('maxSalary', t)}
              keyboardType="numeric"
              placeholder="e.g. 7000"
              error={errors.maxSalary}
            />
            <FormField
              label="Description"
              value={form.description}
              onChangeText={(t) => set('description', t)}
              placeholder="Describe your requirements in detail..."
              multiline
              numberOfLines={4}
              error={errors.description}
            />

            {createError ? <Text style={createStyles.errorBanner}>{createError}</Text> : null}

            <Pressable
              style={[createStyles.submitBtn, creating && { opacity: 0.7 }]}
              onPress={handleCreate}
              disabled={creating}
              accessibilityRole="button"
              accessibilityLabel="Submit the tuition requirement"
            >
              {creating
                ? <ActivityIndicator size="small" color={Colors.textInverse} />
                : <Text style={createStyles.submitBtnText}>Post Requirement</Text>}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function PickerRow<T extends string>({
  label, options, loading, value, onChange,
}: {
  label: string;
  options: readonly T[];
  loading?: boolean;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={pickerStyles.wrapper}>
      <Text style={pickerStyles.label}>{label}</Text>
      {loading ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={pickerStyles.row}>
          {options.map((opt) => (
            <Pressable
              key={opt}
              style={[pickerStyles.chip, value === opt && pickerStyles.chipActive]}
              onPress={() => onChange(opt)}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${opt}`}
              accessibilityState={{ selected: value === opt }}
            >
              <Text style={[pickerStyles.chipText, value === opt && pickerStyles.chipTextActive]}>
                {opt}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  pageTitle: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.textPrimary },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.base },
  errorText: { fontSize: Typography.base, color: Colors.error, textAlign: 'center' },
  retryBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
  },
  retryText: { fontSize: Typography.base, color: Colors.textInverse, fontWeight: Typography.semiBold },
  emptyText: { fontSize: Typography.lg, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  emptySubText: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  createBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
  },
  createBtnText: { fontSize: Typography.base, color: Colors.textInverse, fontWeight: Typography.semiBold },
  list: { paddingHorizontal: Spacing.base, paddingBottom: Spacing['3xl'] },
});

const cardStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
    gap: Spacing.sm,
  },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  title: { flex: 1, fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 3 },
  statusText: { fontSize: Typography.xs, fontWeight: Typography.semiBold },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  salaryRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  salaryText: { fontSize: Typography.sm, color: Colors.textSecondary, fontWeight: Typography.medium },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  viewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.primarySurface,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.sm,
  },
  viewBtnText: { fontSize: Typography.sm, color: Colors.primary, fontWeight: Typography.semiBold },
  closeBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    backgroundColor: Colors.surface,
  },
  closeBtnText: { fontSize: Typography.sm, color: Colors.rejected, fontWeight: Typography.semiBold },
  deleteBtn: {
    width: 38,
    height: 38,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const chipStyles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.background,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  text: { fontSize: Typography.xs, color: Colors.textSecondary },
});

const modalStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: { flex: 1, fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textPrimary },
  closeBtn: { width: TouchTarget, height: TouchTarget, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['4xl'] },
  appCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
    gap: Spacing.sm,
  },
  appHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: Typography.sm, fontWeight: Typography.bold, color: Colors.primary },
  tutorName: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
  tutorUni: { fontSize: Typography.xs, color: Colors.textSecondary, marginTop: 1 },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: Spacing.sm, paddingVertical: 3 },
  statusText: { fontSize: Typography.xs, fontWeight: Typography.semiBold },
  message: { fontSize: Typography.sm, color: Colors.textSecondary, lineHeight: Typography.sm * 1.5 },
  time: { fontSize: Typography.xs, color: Colors.textTertiary },
  actionRow: { flexDirection: 'row', gap: Spacing.sm },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: TouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
  },
  acceptBtnText: { fontSize: Typography.sm, color: Colors.textInverse, fontWeight: Typography.semiBold },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: TouchTarget,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
  },
  rejectBtnText: { fontSize: Typography.sm, color: Colors.rejected, fontWeight: Typography.semiBold },
  reportBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    alignSelf: 'flex-end', paddingVertical: 4, paddingHorizontal: Spacing.sm,
  },
  reportBtnText: { fontSize: Typography.xs, color: Colors.rejected },
});

const pickerStyles = StyleSheet.create({
  wrapper: { marginBottom: Spacing.base, gap: Spacing.xs },
  label: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  row: { gap: Spacing.xs },
  multiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primarySurface },
  chipText: { fontSize: Typography.sm, color: Colors.textSecondary },
  chipTextActive: { color: Colors.primary, fontWeight: Typography.semiBold },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.base },
  errorText: { flex: 1, fontSize: Typography.xs, color: Colors.error },
  retryText: { fontSize: Typography.xs, fontWeight: Typography.semiBold, color: Colors.primary },
});

const createStyles = StyleSheet.create({
  errorBanner: {
    fontSize: Typography.sm,
    color: Colors.error,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  submitBtn: {
    height: TouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  submitBtnText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textInverse },
});
