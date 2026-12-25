// components/tutor/MatchBadge.tsx
// "3 of 4 match" plus small chips for what matched (Subject, Class, Area,
// Salary). Shown inside a PostCard on the Recommended list.
// Green when every preference I set matches.

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Typography } from '../../constants/theme';
import type { MatchKey } from '../../types/tutor';

export const MATCH_LABELS: Record<MatchKey, string> = {
  subject:    'Subject',
  classLevel: 'Class',
  area:       'Area',
  salary:     'Salary',
};

/** Text used both on screen and for screen readers. */
export function matchSummary(score: number, maxScore: number): string {
  return `${score} of ${maxScore} match`;
}

interface MatchBadgeProps {
  score: number;
  maxScore: number;
  matched: MatchKey[];
}

export function MatchBadge({ score, maxScore, matched }: MatchBadgeProps) {
  const perfect = score >= maxScore;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${matchSummary(score, maxScore)}: ${matched.map((m) => MATCH_LABELS[m]).join(', ')}`}
    >
      <View style={[styles.scorePill, perfect && styles.scorePillPerfect]}>
        <Ionicons
          name={perfect ? 'star' : 'star-half-outline'}
          size={12}
          color={perfect ? Colors.accepted : Colors.primary}
        />
        <Text style={[styles.scoreText, perfect && styles.scoreTextPerfect]}>
          {matchSummary(score, maxScore)}
        </Text>
      </View>
      {matched.map((key) => (
        <View key={key} style={styles.matchChip}>
          <Ionicons name="checkmark" size={11} color={Colors.textSecondary} />
          <Text style={styles.matchChipText}>{MATCH_LABELS[key]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    backgroundColor: Colors.primarySurface,
  },
  scorePillPerfect: {
    borderColor: Colors.acceptedBorder,
    backgroundColor: Colors.acceptedSurface,
  },
  scoreText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
  scoreTextPerfect: {
    color: Colors.accepted,
  },
  matchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    backgroundColor: Colors.divider,
  },
  matchChipText: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
  },
});
