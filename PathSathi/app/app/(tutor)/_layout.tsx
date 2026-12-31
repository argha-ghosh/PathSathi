import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import AcceptedBanner from '../../components/tutor/AcceptedBanner';
import { Colors, Spacing, Typography } from '../../constants/theme';
import { useAcceptNotifications } from '../../hooks/useAcceptNotifications';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface TabConfig {
  name: string;
  title: string;
  icon: IoniconsName;
  iconActive: IoniconsName;
}

const TABS: TabConfig[] = [
  {
    name: 'board',
    title: 'Board',
    icon: 'grid-outline',
    iconActive: 'grid',
  },
  {
    name: 'applications',
    title: 'Applications',
    icon: 'document-text-outline',
    iconActive: 'document-text',
  },
  {
    name: 'profile',
    title: 'Profile',
    icon: 'person-outline',
    iconActive: 'person',
  },
];

export default function TutorTabLayout() {
  const { items: accepted, markAllSeen } = useAcceptNotifications();

  const handleView = () => {
    router.navigate('/(tutor)/applications' as never);
    void markAllSeen();
  };

  return (
    <View style={styles.container}>
      <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 84 : 60,
          paddingBottom: Platform.OS === 'ios' ? 28 : Spacing.xs,
          paddingTop: Spacing.xs,
        },
        tabBarLabelStyle: {
          fontSize: Typography.xs,
          fontWeight: Typography.medium,
          marginTop: 2,
        },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          listeners={
            tab.name === 'applications'
              ? { tabPress: () => { void markAllSeen(); } }
              : undefined
          }
          options={{
            title: tab.title,
            tabBarBadge:
              tab.name === 'applications' && accepted.length > 0
                ? accepted.length
                : undefined,
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons
                name={focused ? tab.iconActive : tab.icon}
                size={size}
                color={color}
                accessibilityLabel={tab.title}
              />
            ),
          }}
        />
      ))}
    </Tabs>

      {/* Floats over the screens, so it is placed after <Tabs>. */}
      <AcceptedBanner
        items={accepted}
        onView={handleView}
        onDismiss={() => { void markAllSeen(); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
