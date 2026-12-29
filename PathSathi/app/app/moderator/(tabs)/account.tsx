import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useDemoAuth } from '@/context/demo-auth';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

export default function ModeratorAccountScreen() {
  const { currentUser } = useDemoAuth();

  const name = currentUser?.fullName ?? 'Moderator';
  const email = currentUser?.email ?? 'Not available';
  const role = currentUser?.role ?? 'Moderator';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.title}>My Account</Text>
      <Text style={styles.subtitle}>Your profile information</Text>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {name.charAt(0).toUpperCase()}
          </Text>
        </View>

        <Text style={styles.name}>{name}</Text>

        <View style={styles.roleBadge}>
          <Ionicons
            name="shield-checkmark-outline"
            size={17}
            color={Colors.primary}
          />
          <Text style={styles.roleText}>{role}</Text>
        </View>
      </View>

      <View style={styles.detailsCard}>
        <DetailItem icon="person-outline" label="Full Name" value={name} />
        <View style={styles.divider} />
        <DetailItem icon="mail-outline" label="Email Address" value={email} />
        <View style={styles.divider} />
        <DetailItem icon="shield-outline" label="Account Role" value={role} />
      </View>
    </ScrollView>
  );
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function DetailItem({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={22} color={Colors.textSecondary} />
      <View style={styles.detailText}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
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
  },
  title: {
    fontSize: Typography['4xl'],
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  profileCard: {
    backgroundColor: Colors.surface,
    padding: 26,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    marginBottom: 18,
  },
  avatar: {
    width: 85,
    height: 85,
    borderRadius: 26,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 38,
    fontWeight: Typography.bold,
    color: Colors.primary,
  },
  name: {
    fontSize: 23,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.base,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: Colors.primarySurface,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: Radius.full,
    marginTop: Spacing.md,
  },
  roleText: {
    fontWeight: Typography.semiBold,
    color: Colors.primary,
  },
  detailsCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    paddingVertical: Spacing.lg,
  },
  detailText: {
    flex: 1,
  },
  detailLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  detailValue: {
    color: Colors.textPrimary,
    fontSize: Typography.lg,
    fontWeight: Typography.semiBold,
    marginTop: 5,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.divider,
  },
});
