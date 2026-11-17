// components/TutorFilterSheet.tsx — modal filter for tutor list
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Keyboard, Modal, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, TouchableWithoutFeedback, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '../constants/theme';
import type { TutorFilters } from '../types';
import { SUBJECTS, CLASS_LEVELS, AREAS, TEACHING_METHODS } from '../mocks/options';

interface Props {
  visible: boolean;
  filters: TutorFilters;
  onApply: (f: Omit<TutorFilters, 'search'>) => void;
  onClose: () => void;
}

type Draft = Omit<TutorFilters, 'search'>;

export function TutorFilterSheet({ visible, filters, onApply, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Draft>({});
  const [minText, setMinText] = useState('');
  const [maxText, setMaxText] = useState('');
  const slideAnim = useRef(new Animated.Value(500)).current;

  useEffect(() => {
    if (visible) {
      setDraft({ subject: filters.subject, classLevel: filters.classLevel, area: filters.area, teachingMethod: filters.teachingMethod, minSalary: filters.minSalary, maxSalary: filters.maxSalary });
      setMinText(filters.minSalary !== undefined ? String(filters.minSalary) : '');
      setMaxText(filters.maxSalary !== undefined ? String(filters.maxSalary) : '');
      Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    } else {
      Animated.timing(slideAnim, { toValue: 500, duration: 200, useNativeDriver: true }).start();
    }
  }, [visible, filters, slideAnim]);

  function toggle(key: keyof Draft, value: string) {
    setDraft((p) => ({ ...p, [key]: p[key] === value ? undefined : value }));
  }

  function handleApply() {
    Keyboard.dismiss();
    const min = parseInt(minText, 10);
    const max = parseInt(maxText, 10);
    onApply({ ...draft, minSalary: isNaN(min) ? undefined : min, maxSalary: isNaN(max) ? undefined : max });
    onClose();
  }

  function handleReset() { setDraft({}); setMinText(''); setMaxText(''); }

  const activeCount = [draft.subject, draft.classLevel, draft.area, draft.teachingMethod, minText, maxText].filter(Boolean).length;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <TouchableWithoutFeedback onPress={onClose}><View style={styles.backdrop} /></TouchableWithoutFeedback>
      <Animated.View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.base, transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>Filters{activeCount > 0 ? ` (${activeCount})` : ''}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Section title="Subject">
            <ChipRow options={SUBJECTS} selected={draft.subject} onSelect={(v) => toggle('subject', v)} />
          </Section>
          <Section title="Class Level">
            <ChipRow options={CLASS_LEVELS} selected={draft.classLevel} onSelect={(v) => toggle('classLevel', v)} />
          </Section>
          <Section title="Teaching Method">
            <ChipRow options={TEACHING_METHODS} selected={draft.teachingMethod} onSelect={(v) => toggle('teachingMethod', v)} />
          </Section>
          <Section title="Area">
            <ChipRow options={AREAS} selected={draft.area} onSelect={(v) => toggle('area', v)} />
          </Section>
          <Section title="Salary Range (BDT / month)">
            <View style={styles.salaryRow}>
              {(['Min', 'Max'] as const).map((label, i) => (
                <View key={label} style={styles.salaryInput}>
                  <Text style={styles.salaryPrefix}>৳</Text>
                  <TextInput
                    value={i === 0 ? minText : maxText}
                    onChangeText={i === 0 ? setMinText : setMaxText}
                    keyboardType="number-pad"
                    placeholder={label}
                    placeholderTextColor={Colors.textTertiary}
                    style={styles.salaryField}
                    returnKeyType="done"
                  />
                </View>
              ))}
            </View>
          </Section>
          <View style={{ height: Spacing['2xl'] }} />
        </ScrollView>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.7}>
            <Text style={styles.resetText}>Reset</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.applyBtn} onPress={handleApply} activeOpacity={0.85}>
            <Text style={styles.applyText}>Apply Filters</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <View style={{ paddingTop: Spacing.base, gap: Spacing.sm }}><Text style={{ fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.textPrimary }}>{title}</Text>{children}</View>;
}

function ChipRow({ options, selected, onSelect }: { options: string[]; selected?: string; onSelect: (v: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs }}>
      {options.map((opt) => {
        const active = selected === opt;
        return (
          <TouchableOpacity key={opt} onPress={() => onSelect(opt)} activeOpacity={0.75}
            style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full, borderWidth: 1.5, borderColor: active ? Colors.primary : Colors.border, backgroundColor: active ? Colors.primary : Colors.surface }}>
            <Text style={{ fontSize: Typography.sm, fontWeight: Typography.medium, color: active ? Colors.textInverse : Colors.textSecondary }}>{opt}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: Colors.modalBackdrop },
  sheet: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Colors.surface, borderTopLeftRadius: Radius['2xl'], borderTopRightRadius: Radius['2xl'], maxHeight: '88%', ...Shadow.lg },
  handle: { width: 36, height: 4, borderRadius: Radius.full, backgroundColor: Colors.border, alignSelf: 'center', marginTop: Spacing.sm, marginBottom: Spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.base, paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.divider },
  title: { fontSize: Typography.lg, fontWeight: Typography.semiBold, color: Colors.textPrimary },
  scroll: { flex: 1, paddingHorizontal: Spacing.base },
  salaryRow: { flexDirection: 'row', gap: Spacing.sm },
  salaryInput: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: Colors.border, borderRadius: Radius.md, paddingHorizontal: Spacing.sm, height: 44 },
  salaryPrefix: { fontSize: Typography.base, color: Colors.textSecondary, marginRight: 4 },
  salaryField: { flex: 1, fontSize: Typography.base, color: Colors.textPrimary, height: 44, padding: 0 },
  actions: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.base, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.divider },
  resetBtn: { flex: 1, height: TouchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg, borderWidth: 1.5, borderColor: Colors.border },
  resetText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textSecondary },
  applyBtn: { flex: 2, height: TouchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.lg, backgroundColor: Colors.primary },
  applyText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.textInverse },
});
