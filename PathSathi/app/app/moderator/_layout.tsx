import { Colors } from '@/constants/theme';
import { useDemoAuth } from '@/context/demo-auth';
import { ModerationProvider } from '@/context/moderation';
import { ReportsProvider } from '@/context/reports';
import { Redirect, Stack } from 'expo-router';

export default function ModeratorLayout() {
  const { currentRole } = useDemoAuth();

  if (currentRole !== 'Moderator') {
    return <Redirect href="/login" />;
  }

  return (
    <ModerationProvider>
      <ReportsProvider>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: Colors.surface },
            headerTintColor: Colors.textPrimary,
            headerTitleStyle: { fontWeight: '700' },
          }}
        >
          <Stack.Screen
            name="(tabs)"
            options={{ headerShown: false }}
          />

          <Stack.Screen
            name="verify/[id]"
            options={{ title: 'Review Tutor' }}
          />

          <Stack.Screen
            name="reports/[id]"
            options={{ title: 'Report Details' }}
          />

          <Stack.Screen
            name="reports/[id]/action"
            options={{ title: 'Moderation Action' }}
          />

          <Stack.Screen
            name="users/[id]"
            options={{ title: 'User Warnings' }}
          />

          <Stack.Screen
            name="documents/index"
            options={{ title: 'Document Review' }}
          />

          <Stack.Screen
            name="documents/[id]"
            options={{ title: 'Review Document' }}
          />
        </Stack>
      </ReportsProvider>
    </ModerationProvider>
  );
}
