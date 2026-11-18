// app/(student)/create-post.tsx — Create Tuition Post
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
    Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FormField } from '../../components/FormField';
import { SelectField } from '../../components/SelectField';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '../../constants/theme';
import { useAuth } from '../../context/AuthContext';
import { AREAS, CLASS_LEVELS, DISTRICTS, DIVISIONS, PREFERRED_TIMES, SUBJECTS, TEACHING_METHODS, TUTOR_GENDERS } from '../../mocks/options';
import { createTuitionPost } from '../../services/studentApi';
import type { TuitionPost } from '../../types';

interface FormData {
  title: string;
  subject: string;
  classLevel: string;
  numberOfStudents: string;
  tutorGender: string;
  teachingMethod: string;
  daysPerWeek: string;
  preferredTime: string;
  division: string;
  district: string;
  area: string;
  minSalary: string;
  maxSalary: string;
  description: string;
}

interface FormErrors {
  title?: string; subject?: string; classLevel?: string;
  numberOfStudents?: string; tutorGender?: string; teachingMethod?: string;
  daysPerWeek?: string; preferredTime?: string; division?: string;
  district?: string; area?: string; minSalary?: string; maxSalary?: string;
  description?: string;
}

const INITIAL: FormData = {
  title: '', subject: '', classLevel: '', numberOfStudents: '1',
  tutorGender: 'Any', teachingMethod: 'Home Tuition', daysPerWeek: '3',
  preferredTime: '', division: '', district: '', area: '',
  minSalary: '', maxSalary: '', description: '',
};

export default function CreatePostScreen() {
  const { user } = useAuth();
  const [form, setForm] = useState<FormData>(INITIAL);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  function update(field: keyof FormData, value: string) {
    setForm((p) => ({ ...p, [field]: value }));
  }

  function touch(field: keyof FormData) {
    setTouched((p) => ({ ...p, [field]: true }));
  }

  function getError(field: keyof FormErrors): string | undefined {
    return touched[field] || submitAttempted ? errors[field] : undefined;
  }

  function validate(): FormErrors {
    const e: FormErrors = {};
    if (!form.title.trim()) e.title = 'Title is required.';
    if (!form.subject) e.subject = 'Please select a subject.';
    if (!form.classLevel) e.classLevel = 'Please select a class level.';
    const nos = parseInt(form.numberOfStudents, 10);
    if (isNaN(nos) || nos < 1) e.numberOfStudents = 'Must be at least 1.';
    if (!form.tutorGender) e.tutorGender = 'Please select tutor gender preference.';
    if (!form.teachingMethod) e.teachingMethod = 'Please select a teaching method.';
    const dpw = parseInt(form.daysPerWeek, 10);
    if (isNaN(dpw) || dpw < 1 || dpw > 7) e.daysPerWeek = 'Enter a number between 1 and 7.';
    if (!form.preferredTime) e.preferredTime = 'Please select preferred time.';
    if (!form.division) e.division = 'Please select a division.';
    if (!form.district) e.district = 'Please select a district.';
    if (!form.area) e.area = 'Please select an area.';
    const min = parseInt(form.minSalary, 10);
    const max = parseInt(form.maxSalary, 10);
    if (isNaN(min) || min < 0) e.minSalary = 'Enter a valid minimum salary.';
    if (isNaN(max) || max < 0) e.maxSalary = 'Enter a valid maximum salary.';
    if (!isNaN(min) && !isNaN(max) && min > max) e.minSalary = 'Min salary cannot exceed max salary.';
    if (!form.description.trim() || form.description.trim().length < 20) e.description = 'Description must be at least 20 characters.';
    return e;
  }

  useEffect(() => {
    if (submitAttempted) setErrors(validate());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, submitAttempted]);

  async function handleSubmit() {
    setSubmitAttempted(true);
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length > 0) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    if (!user) {
      Alert.alert('Not Logged In', 'Please log in again to create a post.');
      return;
    }

    setSubmitting(true);
    try {
      await createTuitionPost({
        studentId: user.id,
        studentName: user.name,
        title: form.title.trim(),
        subject: form.subject,
        classLevel: form.classLevel,
        numberOfStudents: parseInt(form.numberOfStudents, 10),
        tutorGender: form.tutorGender as TuitionPost['tutorGender'],
        teachingMethod: form.teachingMethod as TuitionPost['teachingMethod'],
        daysPerWeek: parseInt(form.daysPerWeek, 10),
        preferredTime: form.preferredTime,
        division: form.division,
        district: form.district,
        area: form.area,
        minSalary: parseInt(form.minSalary, 10),
        maxSalary: parseInt(form.maxSalary, 10),
        description: form.description.trim(),
        status: 'open',
      });

      Alert.alert(
        'Post Created!',
        'Your tuition request has been posted. Tutors can now apply.',
        [{ text: 'View My Posts', onPress: () => router.replace('/(student)/my-posts') }],
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create post. Please try again.';
      Alert.alert('Error', message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color={Colors.textInverse} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post Tuition Request</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          <SectionHeader title="Basic Information" icon="information-circle-outline" />

          <FormField label="Tuition Title *" value={form.title} onChangeText={(v) => update('title', v)}
            onBlur={() => touch('title')} placeholder="e.g. Need Math Tutor for Class 9" error={getError('title')} />

          <SelectField label="Subject *" options={SUBJECTS} selected={form.subject}
            onSelect={(v) => update('subject', v)} error={getError('subject')} />

          <SelectField label="Class Level *" options={CLASS_LEVELS} selected={form.classLevel}
            onSelect={(v) => update('classLevel', v)} error={getError('classLevel')} />

          <FormField label="Number of Students *" value={form.numberOfStudents}
            onChangeText={(v) => update('numberOfStudents', v)} onBlur={() => touch('numberOfStudents')}
            keyboardType="numeric" placeholder="1" error={getError('numberOfStudents')} />

          <SectionHeader title="Tuition Requirements" icon="list-outline" />

          <SelectField label="Preferred Tutor Gender *" options={TUTOR_GENDERS} selected={form.tutorGender}
            onSelect={(v) => update('tutorGender', v)} error={getError('tutorGender')} />

          <SelectField label="Teaching Method *" options={TEACHING_METHODS} selected={form.teachingMethod}
            onSelect={(v) => update('teachingMethod', v)} error={getError('teachingMethod')} />

          <FormField label="Days per Week *" value={form.daysPerWeek}
            onChangeText={(v) => update('daysPerWeek', v)} onBlur={() => touch('daysPerWeek')}
            keyboardType="numeric" placeholder="e.g. 3" error={getError('daysPerWeek')} />

          <SelectField label="Preferred Time *" options={PREFERRED_TIMES} selected={form.preferredTime}
            onSelect={(v) => update('preferredTime', v)} error={getError('preferredTime')} />

          <SectionHeader title="Location" icon="location-outline" />

          <SelectField label="Division *" options={DIVISIONS} selected={form.division}
            onSelect={(v) => update('division', v)} error={getError('division')} />

          <SelectField label="District *" options={DISTRICTS} selected={form.district}
            onSelect={(v) => update('district', v)} error={getError('district')} />

          <SelectField label="Area *" options={AREAS} selected={form.area}
            onSelect={(v) => update('area', v)} error={getError('area')} />

          <SectionHeader title="Salary (BDT)" icon="cash-outline" />

          <View style={styles.salaryRow}>
            <View style={{ flex: 1 }}>
              <FormField label="Min Salary ৳ *" value={form.minSalary}
                onChangeText={(v) => update('minSalary', v)} onBlur={() => touch('minSalary')}
                keyboardType="numeric" placeholder="e.g. 3000" error={getError('minSalary')} />
            </View>
            <View style={{ flex: 1 }}>
              <FormField label="Max Salary ৳ *" value={form.maxSalary}
                onChangeText={(v) => update('maxSalary', v)} onBlur={() => touch('maxSalary')}
                keyboardType="numeric" placeholder="e.g. 6000" error={getError('maxSalary')} />
            </View>
          </View>

          <SectionHeader title="Additional Details" icon="document-text-outline" />

          <FormField label="Description *" value={form.description}
            onChangeText={(v) => update('description', v)} onBlur={() => touch('description')}
            placeholder="Describe the tuition requirements, student's strengths/weaknesses, special needs..."
            multiline error={getError('description')} />

          <Pressable style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
            onPress={handleSubmit} disabled={submitting}>
            {submitting
              ? <ActivityIndicator color={Colors.textInverse} />
              : <>
                <Ionicons name="checkmark-circle-outline" size={20} color={Colors.textInverse} />
                <Text style={styles.submitBtnText}>Create Tuition Post</Text>
              </>
            }
          </Pressable>

          <View style={{ height: Spacing['3xl'] }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SectionHeader({ title, icon }: { title: string; icon: React.ComponentProps<typeof Ionicons>['name'] }) {
  return (
    <View style={shStyles.row}>
      <Ionicons name={icon} size={16} color={Colors.primary} />
      <Text style={shStyles.text}>{title}</Text>
    </View>
  );
}

const shStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: Spacing.base, marginBottom: Spacing.sm, paddingBottom: Spacing.xs, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  text: { fontSize: Typography.base, fontWeight: Typography.bold, color: Colors.textPrimary },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, backgroundColor: Colors.primary },
  backBtn: { width: 36, height: 36, borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: Typography.lg, fontWeight: Typography.bold, color: Colors.textInverse },
  scroll: { padding: Spacing.base },
  salaryRow: { flexDirection: 'row', gap: Spacing.sm },
  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: TouchTarget + 4, backgroundColor: Colors.primary, borderRadius: Radius.lg, marginTop: Spacing.base },
  submitBtnDisabled: { backgroundColor: Colors.textTertiary },
  submitBtnText: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textInverse },
});
