import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { useDemoAuth } from '@/context/demo-auth';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DRAWER_WIDTH = Math.min(
  Dimensions.get('window').width * 0.82,
  320,
);

type Destination =
  | '/moderator'
  | '/moderator/verify'
  | '/moderator/reports'
  | '/moderator/history'
  | '/moderator/account'
  | '/moderator/documents';

const TAB_PATHS: Destination[] = [
  '/moderator',
  '/moderator/verify',
  '/moderator/reports',
  '/moderator/history',
  '/moderator/account',
];

type MenuItem = {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  path: Destination;
};

const MENU_ITEMS: MenuItem[] = [
  {
    title: 'Home',
    icon: 'home-outline',
    path: '/moderator',
  },
  {
    title: 'Verify',
    icon: 'checkmark-circle-outline',
    path: '/moderator/verify',
  },
  {
    title: 'Documents',
    icon: 'document-attach-outline',
    path: '/moderator/documents',
  },
  {
    title: 'Reports',
    icon: 'flag-outline',
    path: '/moderator/reports',
  },
  {
    title: 'History',
    icon: 'time-outline',
    path: '/moderator/history',
  },
];

export default function ModeratorTabsLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const tabHistory = useRef<Destination[]>(['/moderator']);

  const isDashboard =
    pathname === '/moderator' || pathname === '/moderator/';

  const insets = useSafeAreaInsets();
  const { currentUser, logout } = useDemoAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const slideX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;

  useEffect(() => {
    if (drawerOpen) {
      slideX.setValue(-DRAWER_WIDTH);
      Animated.timing(slideX, {
        toValue: 0,
        duration: 230,
        useNativeDriver: true,
      }).start();
    }
  }, [drawerOpen, slideX]);

  const closeDrawer = (callback?: () => void) => {
    Animated.timing(slideX, {
      toValue: -DRAWER_WIDTH,
      duration: 190,
      useNativeDriver: true,
    }).start(() => {
      setDrawerOpen(false);
      callback?.();
    });
  };

  const navigateTo = (path: Destination) => {
    closeDrawer(() => router.navigate(path));
  };

  const handleLogout = () => {
    closeDrawer(() => {
      void logout();
      router.replace('/login');
    });
  };

  useEffect(() => {
    if (!TAB_PATHS.includes(pathname as Destination)) {
      return;
    }

    const currentTab = pathname as Destination;
    const history = tabHistory.current;

    if (history[history.length - 1] !== currentTab) {
      history.push(currentTab);
    }
  }, [pathname]);

  const handleBack = useCallback(() => {
    const history = tabHistory.current;

    if (history.length > 1) {
      history.pop();
    }

    const previous = history[history.length - 1] ?? '/moderator';
    router.navigate(previous);
  }, [router]);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!TAB_PATHS.includes(pathname as Destination)) {
          return false;
        }
        if (isDashboard) {
          return true;
        }
        handleBack();
        return true;
      },
    );

    return () => subscription.remove();
  }, [pathname, isDashboard, handleBack]);

  return (
    <>
      <Tabs
        backBehavior="none"
        screenOptions={{
          header: () => (
            <View
              style={[
                styles.header,
                { paddingTop: insets.top + 6 },
              ]}
            >
              <View style={styles.headerLeft}>
                {!isDashboard && (
                  <Pressable
                    style={styles.headerButton}
                    onPress={handleBack}
                    accessibilityRole="button"
                    accessibilityLabel="Go back"
                  >
                    <Ionicons
                      name="arrow-back-outline"
                      size={25}
                      color={Colors.textPrimary}
                    />
                  </Pressable>
                )}

                <Pressable
                  style={styles.headerButton}
                  onPress={() => setDrawerOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Open menu"
                >
                  <Ionicons
                    name="menu-outline"
                    size={28}
                    color={Colors.textPrimary}
                  />
                </Pressable>
              </View>

              <Text style={styles.brandName}>PathSathi</Text>

              <Pressable
                style={styles.headerButton}
                onPress={() => router.navigate('/moderator/account')}
                accessibilityRole="button"
                accessibilityLabel="Open my account"
              >
                <Ionicons
                  name="person-circle-outline"
                  size={29}
                  color={Colors.primary}
                />
              </Pressable>
            </View>
          ),
          tabBarActiveTintColor: Colors.primary,
          tabBarInactiveTintColor: Colors.textTertiary,
          tabBarLabelStyle: {
            fontSize: 10,
            fontWeight: Typography.semiBold,
          },
          tabBarStyle: {
            height: 59 + Math.max(insets.bottom, 8),
            paddingTop: 8,
            paddingBottom: Math.max(insets.bottom, 8),
            backgroundColor: Colors.surface,
            borderTopColor: Colors.border,
          },
        }}
      >
        <Tabs.Screen
          name="account"
          options={{
            title: 'Account',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="person-circle-outline" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home-outline" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="verify"
          options={{
            title: 'Verify',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="checkmark-circle-outline" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="reports"
          options={{
            title: 'Reports',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="flag-outline" size={size} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="history"
          options={{
            title: 'History',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="time-outline" size={size} color={color} />
            ),
          }}
        />
      </Tabs>

      <Modal
        visible={drawerOpen}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => closeDrawer()}
      >
        <View style={styles.overlay}>
          <Animated.View
            style={[
              styles.drawer,
              {
                width: DRAWER_WIDTH,
                paddingTop: insets.top + 22,
                paddingBottom: Math.max(insets.bottom, 14) + 12,
                transform: [{ translateX: slideX }],
              },
            ]}
          >
            <View style={styles.drawerHeader}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {(currentUser?.fullName ?? 'M').charAt(0).toUpperCase()}
                </Text>
              </View>

              <Text style={styles.userName}>
                {currentUser?.fullName ?? 'Moderator'}
              </Text>

              <Text style={styles.userEmail}>
                {currentUser?.email ?? ''}
              </Text>
            </View>

            <View style={styles.menuList}>
              {MENU_ITEMS.map((item) => (
                <Pressable
                  key={item.path}
                  style={styles.menuItem}
                  onPress={() => navigateTo(item.path)}
                  accessibilityRole="button"
                  accessibilityLabel={`Go to ${item.title}`}
                >
                  <Ionicons name={item.icon} size={23} color={Colors.textSecondary} />
                  <Text style={styles.menuText}>{item.title}</Text>
                  <Ionicons name="chevron-forward" size={17} color={Colors.textTertiary} />
                </Pressable>
              ))}
            </View>

            <View style={styles.drawerFooter}>
              <Pressable
                style={styles.menuItem}
                onPress={() => navigateTo('/moderator/account')}
                accessibilityRole="button"
                accessibilityLabel="Go to My Account"
              >
                <Ionicons name="person-outline" size={23} color={Colors.textSecondary} />
                <Text style={styles.menuText}>My Account</Text>
              </Pressable>

              <Pressable
                style={styles.logoutButton}
                onPress={handleLogout}
                accessibilityRole="button"
                accessibilityLabel="Log out"
              >
                <Ionicons name="log-out-outline" size={23} color={Colors.error} />
                <Text style={styles.logoutText}>Log Out</Text>
              </Pressable>
            </View>
          </Animated.View>

          <Pressable
            style={styles.backdrop}
            onPress={() => closeDrawer()}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingBottom: 10,
    backgroundColor: Colors.background,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerButton: {
    width: TouchTarget,
    height: TouchTarget,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 19,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  overlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: Colors.overlay,
  },
  drawer: {
    height: '100%',
    backgroundColor: Colors.surface,
  },
  backdrop: {
    flex: 1,
  },
  drawerHeader: {
    paddingHorizontal: 22,
    paddingBottom: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: Colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarText: {
    color: Colors.primary,
    fontSize: 25,
    fontWeight: Typography.bold,
  },
  userName: {
    fontSize: 19,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
  },
  userEmail: {
    color: Colors.textSecondary,
    fontSize: Typography.sm,
    marginTop: 5,
  },
  menuList: {
    paddingHorizontal: 13,
    paddingTop: 18,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 13,
    paddingVertical: 15,
    minHeight: TouchTarget,
    borderRadius: Radius.lg,
  },
  menuText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
  },
  drawerFooter: {
    marginTop: 'auto',
    paddingHorizontal: 13,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: Colors.errorSurface,
    paddingHorizontal: 13,
    paddingVertical: Spacing.base,
    minHeight: TouchTarget,
    borderRadius: Radius.lg,
    marginTop: 7,
  },
  logoutText: {
    fontSize: Typography.md,
    fontWeight: Typography.bold,
    color: Colors.error,
  },
});
