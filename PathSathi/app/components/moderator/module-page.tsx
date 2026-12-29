// components/moderator/module-page.tsx

import { Colors, Radius, Shadow, Spacing, TouchTarget, Typography } from '@/constants/theme';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type Item = {
  title: string;
  description: string;
};

type Props = {
  title: string;
  subtitle: string;
  items: Item[];
  actionLabel?: string;
  onAction?: () => void;
};

export default function ModulePage({
  title,
  subtitle,
  items,
  actionLabel,
  onAction,
}: Props) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <View style={styles.wrapper}>
        <Text style={styles.title}>{title}</Text>

        <Text style={styles.subtitle}>{subtitle}</Text>

        {onAction && (
          <Pressable
            style={styles.actionButton}
            onPress={onAction}
            accessibilityRole="button"
            accessibilityLabel={actionLabel ?? 'Action'}
          >
            <Text style={styles.actionText}>
              {actionLabel ?? 'Action'}
            </Text>
          </Pressable>
        )}

        {items.map((item, index) => (
          <View key={index} style={styles.card}>
            <Text style={styles.cardTitle}>{item.title}</Text>

            <Text style={styles.cardDescription}>
              {item.description}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingTop: Spacing['2xl'],
    paddingBottom: Spacing['3xl'],
    alignItems: 'center',
  },
  wrapper: {
    width: '100%',
    maxWidth: 650,
  },
  title: {
    fontSize: Typography['4xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: Typography.md,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  actionButton: {
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.base,
    minHeight: TouchTarget,
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  actionText: {
    color: Colors.error,
    fontSize: Typography.base,
    fontWeight: Typography.semiBold,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.sm,
  },
  cardTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  cardDescription: {
    fontSize: Typography.base,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    lineHeight: 21,
  },
});
