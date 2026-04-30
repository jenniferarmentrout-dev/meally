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

export default function RegisterScreen() {
  const router = useRouter();
  const { register, isLoading, error, clearError } = useAuthStore();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [confirm,  setConfirm]  = useState('');

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please fill in all fields.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Password mismatch', 'Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Weak password', 'Password must be at least 8 characters.');
      return;
    }
    clearError();
    try {
      await register(email.trim().toLowerCase(), password, name.trim());
      router.push({ pathname: '/(auth)/verify', params: { email: email.trim().toLowerCase() } });
    } catch {
      // Error set in store
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

        <View style={styles.branding}>
          <Text style={styles.logo}>🌿</Text>
          <Text style={styles.appName}>Meally</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Create your account</Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="words"
            autoComplete="name"
          />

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
            placeholder="Min. 8 characters"
            placeholderTextColor={colors.textSecondary}
            secureTextEntry
          />

          <Text style={styles.label}>Confirm Password</Text>
          <TextInput
            style={styles.input}
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Repeat your password"
            placeholderTextColor={colors.textSecondary}
            secureTextEntry
          />

          <TouchableOpacity
            style={[styles.button, isLoading && styles.buttonDisabled]}
            onPress={handleRegister}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.textLight} />
            ) : (
              <Text style={styles.buttonText}>Create Account</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.footerLink}>Sign in</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container:      { flex: 1, backgroundColor: c.background },
    content:        { flexGrow: 1, justifyContent: 'center', padding: Spacing.lg },
    branding:       { alignItems: 'center', marginBottom: Spacing.xl },
    logo:           { fontSize: 56, marginBottom: Spacing.sm },
    appName:        { ...Typography.h1, color: c.primary, fontSize: 36 },
    card:           { backgroundColor: c.surface, borderRadius: Radius.xl, padding: Spacing.lg, ...Shadows.md },
    title:          { ...Typography.h2, color: c.text, marginBottom: Spacing.lg },
    errorBox:       { backgroundColor: '#FDECEA', borderRadius: Radius.sm, padding: Spacing.sm, marginBottom: Spacing.md, borderLeftWidth: 3, borderLeftColor: c.error },
    errorText:      { ...Typography.small, color: c.error },
    label:          { ...Typography.smallBold, color: c.text, marginBottom: Spacing.xs },
    input:          { borderWidth: 1, borderColor: c.border, borderRadius: Radius.md, padding: Spacing.sm, ...Typography.body, color: c.text, backgroundColor: c.background, marginBottom: Spacing.md },
    button:         { backgroundColor: c.primary, borderRadius: Radius.full, padding: Spacing.md, alignItems: 'center' },
    buttonDisabled: { opacity: 0.6 },
    buttonText:     { ...Typography.bodyBold, color: c.textLight },
    footer:         { flexDirection: 'row', justifyContent: 'center', marginTop: Spacing.lg },
    footerText:     { ...Typography.body, color: c.textSecondary },
    footerLink:     { ...Typography.bodyBold, color: c.primary },
  });
}
