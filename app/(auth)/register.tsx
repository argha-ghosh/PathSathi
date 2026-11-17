// app/(auth)/register.tsx
import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FormField } from '../../components/FormField';
import { useAuth } from '../../context/AuthContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '../../constants/theme';

interface Errors {
  name?: string; email?: string; phone?: string;
  password?: string; confirm?: string; general?: string;
}

export default function RegisterScreen() {
  const { register, authLoading } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  function validate(): boolean {
    const e: Errors = {};
    if (!name.trim() || name.trim().length < 3) e.name = 'Full name must be at least 3 characters.';
    if (!email.trim()) e.email = 'Email is required.';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Enter a valid email.';
    if (!phone.trim()) e.phone = 'Phone number is required.';
    else if (!/^01[3-9]\d{8}$/.test(phone.trim())) e.phone = 'Enter a valid Bangladeshi phone number.';
    if (!password) e.password = 'Password is required.';
    else if (password.length < 6) e.password = 'Password must be at least 6 characters.';
    if (password !== confirm) e.confirm = 'Passwords do not match.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleRegister() {
    if (!validate()) return;
    setErrors({});
    try {
      await register(name.trim(), email.trim(), password, phone.trim());
      router.replace('/(student)');
    } catch (err) {
      setErrors({ general: err instanceof Error ? err.message : 'Registration failed.' });
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* Header */}
          <View style={styles.topBar}>
            <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
            </Pressable>
          </View>

          {/* Branding */}
          <View style={styles.brand}>
            <View style={styles.logoBox}>
              <Text style={styles.logoText}>P</Text>
            </View>
            <Text style={styles.appName}>Join PathSathi</Text>
            <Text style={styles.tagline}>Create your student account</Text>
          </View>

          {/* Card */}
          <View style={styles.card}>
            <Text style={styles.heading}>Create Account</Text>

            {errors.general && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{errors.general}</Text>
              </View>
            )}

            <FormField label="Full Name" value={name} onChangeText={setName}
              placeholder="e.g. Rahim Uddin" error={errors.name} />

            <FormField label="Email" value={email} onChangeText={setEmail}
              placeholder="you@example.com" autoCapitalize="none"
              keyboardType="email-address" error={errors.email} />

            <FormField label="Phone Number" value={phone} onChangeText={setPhone}
              placeholder="e.g. 01712345678" keyboardType="phone-pad"
              autoCapitalize="none" error={errors.phone} />

            <FormField label="Password" value={password} onChangeText={setPassword}
              placeholder="Minimum 6 characters" secureTextEntry error={errors.password} />

            <FormField label="Confirm Password" value={confirm} onChangeText={setConfirm}
              placeholder="Re-enter your password" secureTextEntry error={errors.confirm} />

            <Pressable style={styles.registerBtn} onPress={handleRegister} disabled={authLoading}>
              {authLoading
                ? <ActivityIndicator color={Colors.textInverse} />
                : <Text style={styles.registerBtnText}>Create Account</Text>}
            </Pressable>

            <View style={styles.loginRow}>
              <Text style={styles.loginText}>Already have an account? </Text>
              <Pressable onPress={() => router.back()}>
                <Text style={styles.loginLink}>Sign In</Text>
              </Pressable>
            </View>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, padding: Spacing.base },
  topBar: { marginBottom: Spacing.sm },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: Spacing.xl, gap: 6 },
  logoBox: { width: 64, height: 64, borderRadius: Radius.xl, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  logoText: { fontSize: 30, fontWeight: Typography.bold, color: Colors.textInverse },
  appName: { fontSize: Typography['2xl'], fontWeight: Typography.bold, color: Colors.primary },
  tagline: { fontSize: Typography.sm, color: Colors.textSecondary },
  card: { backgroundColor: Colors.surface, borderRadius: Radius['2xl'], padding: Spacing.xl, gap: 2, marginBottom: Spacing['2xl'] },
  heading: { fontSize: Typography.xl, fontWeight: Typography.bold, color: Colors.textPrimary, marginBottom: Spacing.sm },
  errorBanner: { backgroundColor: Colors.errorSurface, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.rejectedBorder },
  errorBannerText: { fontSize: Typography.sm, color: Colors.error },
  registerBtn: { height: TouchTarget, backgroundColor: Colors.primary, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.sm },
  registerBtnText: { fontSize: Typography.md, fontWeight: Typography.bold, color: Colors.textInverse },
  loginRow: { flexDirection: 'row', justifyContent: 'center', marginTop: Spacing.md },
  loginText: { fontSize: Typography.sm, color: Colors.textSecondary },
  loginLink: { fontSize: Typography.sm, fontWeight: Typography.semiBold, color: Colors.primary },
});
