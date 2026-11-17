// app/(tabs)/_layout.tsx — template tab layout (not used by PathSathi student module)
// PathSathi uses (auth) and (student) route groups instead.
import { Tabs } from 'expo-router';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Home', href: null }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore', href: null }} />
    </Tabs>
  );
}
