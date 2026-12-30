// app/(admin)/_layout.tsx
// Bottom-tab navigator for the Admin module.
// Five tabs: Dashboard, Users, Moderators, Categories, Escalations.

import React, { useEffect } from 'react';
import { Tabs, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography } from '../../constants/theme';
import { EscalationCountProvider, useEscalationCount } from '../../context/escalationCount';

export default function AdminLayout() {
  return (
    <EscalationCountProvider>
      <AdminTabs />
    </EscalationCountProvider>
  );
}

function AdminTabs() {
  const { openCount, refreshCount } = useEscalationCount();

  // Count again whenever the admin moves to another screen.
  const pathname = usePathname();
  useEffect(() => { refreshCount(); }, [pathname, refreshCount]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: Typography.xs,
          fontWeight: Typography.semiBold,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bar-chart-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="users"
        options={{
          title: 'Users',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="moderators"
        options={{
          title: 'Moderators',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="shield-checkmark-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Categories',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="list-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="escalations"
        options={{
          title: 'Escalations',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="warning-outline" size={size} color={color} />
          ),
          // Number of open cases; no badge when there are none
          tabBarBadge: openCount > 0 ? openCount : undefined,
          tabBarAccessibilityLabel: `Escalations, ${openCount} open`,
        }}
      />
      {/* announcements is not a tab — it opens from the Dashboard button */}
      <Tabs.Screen
        name="announcements"
        options={{ href: null }}
      />
    </Tabs>
  );
}

