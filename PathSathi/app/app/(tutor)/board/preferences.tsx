// app/(tutor)/board/preferences.tsx
// Recommendation preferences: subjects (required), class levels, areas and a
// minimum salary. Opened from the Recommended list.
//
// - Subjects and class levels come from GET /api/categories (useCategories).
// - Areas are the fixed list shared with the filter sheet.
// - Saved values are loaded first; a saved value that is no longer in the
//   server's list still shows as selected so it can be removed (withSelected).
// - After saving we go back; the Recommended list refreshes on focus.

import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoriesStatus } from '../../../components/tutor/CategoriesStatus';
import { ChipSelect } from '../../../components/tutor/ChipSelect';
import { ErrorState } from '../../../components/tutor/ErrorState';
import { LoadingState } from '../../../components/tutor/LoadingState';
import {
    Colors,
    Radius,
    Shadow,
    Spacing,
    TouchTarget,
    Typography,
} from '../../../constants/theme';
import { useCategories, withSelected } from '../../../hooks/useCategories';
import { useKeyboardHeight } from '../../../hooks/useKeyboardHeight';
import { usePreferences } from '../../../hooks/usePreferences';
import { AREAS } from '../../../mocks/options'; // fixed list of areas
import type { TutorPreferences } from '../../../types/tutor';

const MAX_SALARY = 10_000_000; // same limit as the server

interface FormValues {
  subjects: string[];
  classLevels: string[];
  areas: string[];
  minSalaryText: string; // what is typed; '' = no minimum
}

const EMPTY_FORM: FormValues = { subjects: [], classLevels: [], areas: [], minSalaryText: '' };

function toForm(prefs: TutorPreferences | null): FormValues {
  if (!prefs) return EMPTY_FORM;
  return {
    subjects:      [...prefs.subjects],
    classLevels:   [...prefs.classLevels],
    areas:         [...prefs.areas],
    minSalaryText: prefs.minSalary !== null ? String(prefs.minSalary) : '',
  };
}

interface FormErrors {
  subjects?: string;
  minSalary?: string;
}

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (values.subjects.length === 0) {
    errors.subjects = 'Choose at least one subject.';
  }
  const text = values.minSalaryText.trim();
  if (text !== '') {
    if (!/^\d+$/.test(text)) {
      errors.minSalary = 'Enter a whole number, or leave it empty.';
    } else if (Number(text) > MAX_SALARY) {
      errors.minSalary = `Must not be more than ${MAX_SALARY.toLocaleString()}.`;
    }
  }
  return errors;
}

export default function PreferencesScreen() {
  const prefs = usePreferences();
  const categories = useCategories();

  const [values, setValues] = useState<FormValues | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  // Fill the form once, when the saved preferences arrive.
  useEffect(() => {
    if (!prefs.loading && !prefs.error && values === null) {
      setValues(toForm(prefs.data));
    }
  }, [prefs.loading, prefs.error, prefs.data, values]);

  // Keyboard: add its height as space at the bottom and scroll so the salary
  // box and the Save button stay above it.
  const scrollRef = useRef<ScrollView>(null);
  const keyboardHeight = useKeyboardHeight();
  useEffect(() => {
    if (keyboardHeight > 0) {
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  }, [keyboardHeight]);

  if (prefs.loading || (values === null && !prefs.error)) {
    return <LoadingState message="Loading your preferences…" />;
  }
  if (prefs.error || values === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ErrorState message={prefs.error ?? 'Failed to load your preferences.'} onRetry={prefs.retry} />
      </SafeAreaView>
    );
  }

  const form = values;

  function toggle(field: 'subjects' | 'classLevels' | 'areas', item: string) {
    const list = form[field];
    const next = list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
    setValues({ ...form, [field]: next });
    if (field === 'subjects' && errors.subjects) setErrors({ ...errors, subjects: undefined });
  }

  async function handleSave() {
    if (prefs.saving) return;
    const found = validate(form);
    setErrors(found);
    if (found.subjects || found.minSalary) return;

    const text = form.minSalaryText.trim();
    const ok = await prefs.save({
      subjects:    form.subjects,
      classLevels: form.classLevels,
      areas:       form.areas,
      minSalary:   text === '' ? null : Number(text),
    });
    // The Recommended list reloads itself when the Board comes back into focus.
    if (ok) router.back();
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          keyboardHeight > 0 && { paddingBottom: keyboardHeight + Spacing.base },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.intro}>
          We recommend open tuitions in your subjects and rank them by how many of
          these preferences they match.
        </Text>

        <View style={styles.card}>
          {categories.loading || categories.error ? (
            <CategoriesStatus
              loading={categories.loading}
              error={categories.error}
              onRetry={categories.retry}
            />
          ) : (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>
                  Subjects <Text style={styles.required}>*</Text>
                </Text>
                <ChipSelect
                  options={withSelected(categories.subjects, form.subjects)}
                  selected={form.subjects}
                  onToggle={(v) => toggle('subjects', v)}
                  error={errors.subjects}
                  accessibilityHint="Choose one or more subjects you want to teach"
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Class levels</Text>
                <Text style={styles.hint}>Optional. Leave empty for any class.</Text>
                <ChipSelect
                  options={withSelected(categories.classLevels, form.classLevels)}
                  selected={form.classLevels}
                  onToggle={(v) => toggle('classLevels', v)}
                  accessibilityHint="Choose the class levels you prefer"
                />
              </View>
            </>
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Areas</Text>
            <Text style={styles.hint}>Optional. Leave empty for any area.</Text>
            <ChipSelect
              options={withSelected(AREAS, form.areas)}
              selected={form.areas}
              onToggle={(v) => toggle('areas', v)}
              accessibilityHint="Choose the areas you can travel to"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Minimum salary (BDT / month)</Text>
            <Text style={styles.hint}>Optional. Leave empty for no minimum.</Text>
            <View style={[styles.salaryBox, errors.minSalary ? styles.salaryBoxError : null]}>
              <Text style={styles.salaryPrefix}>৳</Text>
              <TextInput
                style={styles.salaryInput}
                value={form.minSalaryText}
                onChangeText={(t) => {
                  setValues({ ...form, minSalaryText: t });
                  if (errors.minSalary) setErrors({ ...errors, minSalary: undefined });
                }}
                placeholder="e.g. 3000"
                placeholderTextColor={Colors.textTertiary}
                keyboardType="number-pad"
                maxLength={9}
                returnKeyType="done"
                editable={!prefs.saving}
                accessibilityLabel="Minimum salary in taka per month"
                accessibilityHint="Optional. Leave empty for no minimum"
              />
            </View>
            {errors.minSalary ? (
              <Text style={styles.errorText} accessibilityRole="alert">{errors.minSalary}</Text>
            ) : null}
          </View>
        </View>

        {prefs.saveError ? (
          <Text style={[styles.errorText, styles.saveError]} accessibilityRole="alert">
            {prefs.saveError}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.saveButton, prefs.saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={prefs.saving}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Save preferences"
          accessibilityState={{ disabled: prefs.saving, busy: prefs.saving }}
        >
          {prefs.saving ? (
            <ActivityIndicator size="small" color={Colors.textInverse} />
          ) : (
            <Text style={styles.saveButtonText}>Save preferences</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:          { flex: 1, backgroundColor: Colors.background },
  scroll:        { flex: 1 },
  scrollContent: { padding: Spacing.base, paddingBottom: Spacing['3xl'], gap: Spacing.base },
  intro:         { fontSize: Typography.sm, color: Colors.textSecondary },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.base,
    gap: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  field:    { gap: Spacing.xs },
  label:    { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  required: { color: Colors.rejected },
  hint:     { fontSize: Typography.xs, color: Colors.textTertiary },
  salaryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  salaryBoxError: { borderColor: Colors.rejected },
  salaryPrefix:   { fontSize: Typography.base, color: Colors.textSecondary, marginRight: Spacing.xs },
  salaryInput:    { flex: 1, fontSize: Typography.base, color: Colors.textPrimary, paddingVertical: Spacing.sm },
  errorText:      { fontSize: Typography.sm, color: Colors.error },
  saveError:      { textAlign: 'center' },
  saveButton: {
    minHeight: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText:     { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textInverse },
});
