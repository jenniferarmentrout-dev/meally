import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, ScrollView, Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { ThemeColors } from '@/constants/themes';
import { useColors } from '@/hooks/use-app-theme';

export default function LoginScreen() {
  const router = useRouter();
  const { login, isLoading, error, clearError } = useAuthStore();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    clearError();
    try {
      await login(email.trim().toLowerCase(), password);
      // Navigation handled automatically by root layout
    } catch {
      // Error is set in store
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        {/* Logo / Branding */}
        <View style={styles.branding}>
          <Text style={styles.logo}>🌿</Text>
          <Text style={styles.appName}>Meally</Text>
          <Text style={styles.tagline}>Smart meal planning, simplified</Text>
        </View>

        {/* Form */}
        <View style={styles.card}>
          <Text style={styles.title}>Welcome back</Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Your password"
            placeholderTextColor={colors.textSecondary}
            secureTextEntry
            autoComplete="password"
          />

          <TouchableOpacity
            onPress={() => router.push('/(auth)/forgot-password')}
            style={styles.forgotLink}
          >
            <Text style={styles.forgotText}>Forgot password?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, isLoading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.textLight} />
            ) : (
              <Text style={styles.buttonText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Register link */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
            <Text style={styles.footerLink}>Sign up free</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    content: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: Spacing.lg,
    },
    branding: {
      alignItems: 'center',
      marginBottom: Spacing.xl,
    },
    logo: {
      fontSize: 56,
      marginBottom: Spacing.sm,
    },
    appName: {
      ...Typography.h1,
      color: c.primary,
      fontSize: 36,
    },
    tagline: {
      ...Typography.body,
      color: c.textSecondary,
      marginTop: Spacing.xs,
    },
    card: {
      backgroundColor: c.surface,
      borderRadius: Radius.xl,
      padding: Spacing.lg,
      ...Shadows.md,
    },
    title: {
      ...Typography.h2,
      color: c.text,
      marginBottom: Spacing.lg,
    },
    errorBox: {
      backgroundColor: '#FDECEA',
      borderRadius: Radius.sm,
      padding: Spacing.sm,
      marginBottom: Spacing.md,
      borderLeftWidth: 3,
      borderLeftColor: c.error,
    },
    errorText: {
      ...Typography.small,
      color: c.error,
    },
    label: {
      ...Typography.smallBold,
      color: c.text,
      marginBottom: Spacing.xs,
    },
    input: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: Radius.md,
      padding: Spacing.sm,
      ...Typography.body,
      color: c.text,
      backgroundColor: c.background,
      marginBottom: Spacing.md,
    },
    forgotLink: {
      alignSelf: 'flex-end',
      marginBottom: Spacing.lg,
      marginTop: -Spacing.sm,
    },
    forgotText: {
      ...Typography.small,
      color: c.primary,
    },
    button: {
      backgroundColor: c.primary,
      borderRadius: Radius.full,
      padding: Spacing.md,
      alignItems: 'center',
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    buttonText: {
      ...Typography.bodyBold,
      color: c.textLight,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'center',
      marginTop: Spacing.lg,
    },
    footerText: {
      ...Typography.body,
      color: c.textSecondary,
    },
    footerLink: {
      ...Typography.bodyBold,
      color: c.primary,
    },
  });
}
