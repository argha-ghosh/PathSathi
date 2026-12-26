import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import AnnouncementBanner from '../../components/AnnouncementBanner';
import AcceptedBanner from '../../components/tutor/AcceptedBanner';
import { Colors, Spacing, Typography } from '../../constants/theme';
import { useAcceptNotifications } from '../../hooks/useAcceptNotifications';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

interface TabConfig {
  name: string;         // must match the file/folder name inside (tutor)/
  title: string;        // label shown in the tab bar
  icon: IoniconsName;   // outline icon when the tab is inactive
  iconActive: IoniconsName; // filled icon when the tab is active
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

// ---------------------------------------------------------------------------
// Layout component
// ---------------------------------------------------------------------------
// Expo Router calls this as the layout for app/(tutor)/*.
// <Tabs> renders the bottom tab bar; <Tabs.Screen> registers each screen.
// headerShown: false here because each nested Stack supplies its own header.

export default function TutorTabLayout() {
  // "Your application was accepted" notifications (banner + tab badge).
  const { items: accepted, markAllSeen } = useAcceptNotifications();

  // "View" on the banner: open the Applications tab and mark as seen.
  const handleView = () => {
    router.navigate('/(tutor)/applications' as never);
    void markAllSeen();
  };

  return (
    <View style={styles.container}>
      <AnnouncementBanner role="tutor" />
      <Tabs
      screenOptions={{
        // Hide the default Tabs header — each Stack inside a tab has its own
        headerShown: false,
        // Active (selected) tab tint colour
        tabBarActiveTintColor: Colors.primary,
        // Inactive tab icon/label colour
        tabBarInactiveTintColor: Colors.textTertiary,
        // Tab bar appearance — taller on iOS because of the home indicator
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
          // Opening the Applications tab also counts as "seen".
          listeners={
            tab.name === 'applications'
              ? { tabPress: () => { void markAllSeen(); } }
              : undefined
          }
          options={{
            title: tab.title,
            // Red number on the Applications tab while there are unseen
            // acceptances; undefined hides the badge.
            tabBarBadge:
              tab.name === 'applications' && accepted.length > 0
                ? accepted.length
                : undefined,
            // tabBarIcon receives { focused, color, size } from Expo Router.
            // We switch between the outline and filled icon based on `focused`.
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
