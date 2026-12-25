// components/tutor/FilterSheet.tsx
// Modal bottom-sheet filter panel for the Tuition Board.
//
// Subjects and class levels are loaded from GET /api/categories.
// Areas stay a fixed list (not in the categories table).
// Salary: shows the server's error message when min > max.

import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Keyboard,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    Colors,
    Radius,
    Shadow,
    Spacing,
    TouchTarget,
    Typography,
} from '../../constants/theme';
import { AREAS } from '../../mocks/options';
import { apiClient } from '../../services/api';
import type { PostFilters } from '../../types/tutor';

// ── Category shape returned by GET /api/categories ───────────────────────
interface Category {
  id: string;
  type: 'subject' | 'class_level';
  name: string;
}

// ── Hook: load subjects + class levels from the API ──────────────────────
function useCategories() {
  const [subjects,     setSubjects]     = useState<string[]>([]);
  const [classLevels,  setClassLevels]  = useState<string[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await apiClient.get<Category[]>('/api/categories');
      if (!mountedRef.current) return;
      setSubjects(
        data.filter((c) => c.type === 'subject').map((c) => c.name),
      );
      setClassLevels(
        data.filter((c) => c.type === 'class_level').map((c) => c.name),
      );
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Failed to load categories.');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchCategories(); }, [fetchCategories]);

  return { subjects, classLevels, loading, error, retry: fetchCategories };
}

// ── Component ─────────────────────────────────────────────────────────────

interface FilterSheetProps {
  visible: boolean;
  filters: PostFilters;
  onApply: (filters: Omit<PostFilters, 'search'>) => void;
  onClose: () => void;
}

type LocalFilters = Omit<PostFilters, 'search'>;
const EMPTY: LocalFilters = {};

export function FilterSheet({ visible, filters, onApply, onClose }: FilterSheetProps) {
  const insets = useSafeAreaInsets();
  const { subjects, classLevels, loading: catLoading, error: catError, retry } = useCategories();

  const [draft,    setDraft]    = useState<LocalFilters>(EMPTY);
  const [minText,  setMinText]  = useState('');
  const [maxText,  setMaxText]  = useState('');
  const [salaryErr,setSalaryErr]= useState<string | null>(null);

  const slideAnim = useRef(new Animated.Value(400)).current;

  useEffect(() => {
    if (visible) {
      setDraft({
        subject:    filters.subject,
        classLevel: filters.classLevel,
        area:       filters.area,
        minSalary:  filters.minSalary,
        maxSalary:  filters.maxSalary,
      });
      setMinText(filters.minSalary !== undefined ? String(filters.minSalary) : '');
      setMaxText(filters.maxSalary !== undefined ? String(filters.maxSalary) : '');
      setSalaryErr(null);
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    } else {
      Animated.timing(slideAnim, { toValue: 400, duration: 200, useNativeDriver: true }).start();
    }
  }, [visible, filters, slideAnim]);

  function selectSingle(key: 'subject' | 'classLevel' | 'area', value: string) {
    setDraft((prev) => ({ ...prev, [key]: prev[key] === value ? undefined : value }));
  }

  function handleApply() {
    Keyboard.dismiss();
    const min = parseInt(minText, 10);
    const max = parseInt(maxText, 10);

    // Client-side salary guard — mirrors the server's 400 message exactly
    if (!isNaN(min) && !isNaN(max) && min > max) {
      setSalaryErr('minSalary must not be greater than maxSalary.');
      return;
    }
    setSalaryErr(null);
    onApply({
      ...draft,
      minSalary: isNaN(min) ? undefined : min,
      maxSalary: isNaN(max) ? undefined : max,
    });
    onClose();
  }

  function handleReset() {
    setDraft(EMPTY);
    setMinText('');
    setMaxText('');
    setSalaryErr(null);
  }

  const activeCount = [draft.subject, draft.classLevel, draft.area, minText, maxText]
    .filter(Boolean).length;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <TouchableWithoutFeedback onPress={onClose} accessibilityLabel="Close filter sheet">
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <Animated.View
        style={[
          styles.sheet,
          { paddingBottom: insets.bottom + Spacing.base },
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        <View style={styles.handle} />

        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>
            Filters{activeCount > 0 ? ` (${activeCount})` : ''}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Close filters"
            accessibilityRole="button"
          >
            <Ionicons name="close" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

          {/* ── Category loading / error states ─────────────────── */}
          {catLoading ? (
            <View style={styles.catLoadingRow}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.catLoadingText}>Loading filters…</Text>
            </View>
          ) : catError ? (
            <View style={styles.catErrorRow}>
              <Text style={styles.catErrorText}>{catError}</Text>
              <TouchableOpacity
                onPress={retry}
                accessibilityLabel="Retry loading categories"
                accessibilityRole="button"
              >
                <Text style={styles.catRetryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Subject */}
              <FilterSection title="Subject">
                <ChipRow options={subjects} selected={draft.subject} onSelect={(v) => selectSingle('subject', v)} />
              </FilterSection>

              {/* Class Level */}
              <FilterSection title="Class Level">
                <ChipRow options={classLevels} selected={draft.classLevel} onSelect={(v) => selectSingle('classLevel', v)} />
              </FilterSection>
            </>
          )}

          {/* Area — fixed list, always shown */}
          <FilterSection title="Area">
            <ChipRow options={AREAS} selected={draft.area} onSelect={(v) => selectSingle('area', v)} />
          </FilterSection>

          {/* Salary range */}
          <FilterSection title="Salary Range (BDT / month)">
            <View style={styles.salaryRow}>
              <View style={[styles.salaryInput, salaryErr ? styles.salaryInputError : null]}>
                <Text style={styles.salaryPrefix}>৳</Text>
                <TextInput
                  value={minText}
                  onChangeText={(t) => { setMinText(t); setSalaryErr(null); }}
                  keyboardType="number-pad"
                  placeholder="Min"
                  placeholderTextColor={Colors.textTertiary}
                  style={styles.salaryField}
                  accessibilityLabel="Minimum salary"
                  returnKeyType="done"
                />
              </View>
              <Text style={styles.salarySep}>–</Text>
              <View style={[styles.salaryInput, salaryErr ? styles.salaryInputError : null]}>
                <Text style={styles.salaryPrefix}>৳</Text>
                <TextInput
                  value={maxText}
                  onChangeText={(t) => { setMaxText(t); setSalaryErr(null); }}
                  keyboardType="number-pad"
                  placeholder="Max"
                  placeholderTextColor={Colors.textTertiary}
                  style={styles.salaryField}
                  accessibilityLabel="Maximum salary"
                  returnKeyType="done"
                />
              </View>
            </View>
            {salaryErr ? (
              <Text style={styles.salaryError} accessibilityRole="alert">{salaryErr}</Text>
            ) : null}
          </FilterSection>

          <View style={{ height: Spacing['2xl'] }} />
        </ScrollView>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.resetButton}
            onPress={handleReset}
            activeOpacity={0.7}
            accessibilityLabel="Reset all filters"
            accessibilityRole="button"
          >
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.applyButton}
            onPress={handleApply}
            activeOpacity={0.85}
            accessibilityLabel="Apply filters"
            accessibilityRole="button"
          >
            <Text style={styles.applyText}>Apply Filters</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
}

// ── Internal sub-components ───────────────────────────────────────────────

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={sectionStyles.wrapper}>
      <Text style={sectionStyles.title}>{title}</Text>
      {children}
    </View>
  );
}

function ChipRow({
  options,
  selected,
  onSelect,
}: {
  options: string[];
  selected: string | undefined;
  onSelect: (v: string) => void;
}) {
  return (
    <View style={chipRowStyles.row}>
      {options.map((option) => {
        const active = selected === option;
        return (
          <TouchableOpacity
            key={option}
            style={[chipRowStyles.chip, active && chipRowStyles.chipActive]}
            onPress={() => onSelect(option)}
            activeOpacity={0.75}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={option}
          >
            <Text style={[chipRowStyles.label, active && chipRowStyles.labelActive]}>
              {option}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.modalBackdrop,
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    maxHeight: '85%',
    ...Shadow.lg,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  sheetTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
  },
  scrollArea: {
    flex: 1,
    paddingHorizontal: Spacing.base,
  },
  // Category loading / error
  catLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.base,
  },
  catLoadingText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
  },
  catErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Colors.errorSurface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.rejectedBorder,
    marginTop: Spacing.base,
  },
  catErrorText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.error,
  },
  catRetryText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
  // Salary
  salaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  salaryInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.sm,
    height: 44,
    backgroundColor: Colors.surface,
  },
  salaryInputError: {
    borderColor: Colors.error,
    backgroundColor: Colors.errorSurface,
  },
  salaryPrefix: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    marginRight: 4,
  },
  salaryField: {
    flex: 1,
    fontSize: Typography.base,
    color: Colors.textPrimary,
    height: 44,
    padding: 0,
  },
  salarySep: {
    fontSize: Typography.md,
    color: Colors.textTertiary,
  },
  salaryError: {
    marginTop: Spacing.xs,
    fontSize: Typography.xs,
    color: Colors.error,
  },
  // Actions
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  resetButton: {
    flex: 1,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  resetText: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
  },
  applyButton: {
    flex: 2,
    height: TouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    backgroundColor: Colors.primary,
  },
  applyText: {
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
    color: Colors.textInverse,
  },
});

const sectionStyles = StyleSheet.create({
  wrapper: {
    paddingTop: Spacing.base,
    gap: Spacing.sm,
  },
  title: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    letterSpacing: 0.2,
  },
});

const chipRowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  chip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  label: {
    fontSize: Typography.sm,
    fontWeight: Typography.medium,
    color: Colors.textSecondary,
  },
  labelActive: {
    color: Colors.textInverse,
    fontWeight: Typography.semiBold,
  },
});
