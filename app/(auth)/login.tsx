// app/(auth)/login.tsx
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FormField } from '../../components/FormField';
import { useAuth } from '../../context/AuthContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '../../constants/theme';

export default function LoginScreen() {
  const { login, authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});

  function validate(): boolean {
    const e: typeof errors = {};
    if (!email.trim()) e.email = 'Email is required.';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Enter a valid email.';
    if (!password) e.password = 'Password is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleLogin() {
    if (!validate()) return;
    setErrors({});
    try {
      await login(email.trim(), password);
      router.replace('/(student)');
    } catch (err) {
      setErrors({ general: err instanceof Error ? err.message : 'Login failed.' });
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Logo / branding */}
          <View style={styles.brand}>
            <View style={styles.logoBox}>
              <Text style={styles.logoText}>P</Text>
            </View>
            <Text style={styles.appName}>PathSathi</Text>
            <Text style={styles.tagline}>Your trusted tutor-matching platform</Text>
          </View>

          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.subheading}>Sign in to your student account</Text>

            {errors.general && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{errors.general}</Text>
              </View>
            )}

            <FormField label="Email" value={email} onChangeText={setEmail}
              placeholder="you@example.com" autoCapitalize="none"
              keyboardType="email-address" error={errors.email} />

            <FormField label="Password" value={password} onChangeText={setPassword}
              placeholder="Your password" secureTextEntry error={errors.password} />

            <Pressable style={styles.loginBtn} onPress={handleLogin} disabled={authLoading}>
              {authLoading
                ? <ActivityIndicator color={Colors.textInverse} />
                : <Text style={styles.loginBtnText}>Sign In</Text>}
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>or</Text>
              <View style={styles.divider} />
            </View>

            <Pressable style={styles.registerBtn} onPress={() => router.push('/(auth)/register')}>
              <Text style={styles.registerBtnText}>Create a new account</Text>
            </Pressable>
          </View>

          {/* Demo hint */}
          <View style={styles.demoHint}>
            <Text style={styles.demoText}>Demo: rahim@example.com / password123</Text>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, padding: Spacing.base, justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: Spacing['2xl'], gap: 8 },
  logoBox: { width: 72, height: 72, borderRadius: Radius.xl, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 36, fontWeight: Typography.bold, color: Colors.textInverse },
  appName: { fontSize: Typography['3xl'], fontWeight: Typography.bold, color: Colors.primary },
  tagline: { fontSize: Typography.sm, color: Colors.textSecondary, textAlign: 'center' },
  card: { backgroundColor: Colors.surface, borderRadius: Radius['2xl'], padding: Spacing.xl, gap: 4 },
  heading: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.textPrimary, marginBottom: 2 },
  subheading: { fontSize: Typography.base, color: Colors.textSecondary, marginBottom: Spacing.base },
  errorBanner: { backgroundColor: Colors.errorSurface, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.rejectedBorder },
  errorBannerText: { fontSize: Typography.sm, color: Colors.error },
  loginBtn: { height: TouchTarget, backgroundColor: Colors.primary, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.sm },
  loginBtnText: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textInverse },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginVertical: Spacing.sm },
  divider: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: { fontSize: Typography.sm, color: Colors.textTertiary },
  registerBtn: { height: TouchTarget, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Colors.primary },
  registerBtnText: { fontSize: Typography.base, fontWeight: Typography.semiBold, color: Colors.primary },
  demoHint: { marginTop: Spacing.lg, alignItems: 'center' },
  demoText: { fontSize: Typography.xs, color: Colors.textTertiary },
});
