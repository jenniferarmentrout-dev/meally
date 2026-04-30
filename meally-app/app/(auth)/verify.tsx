import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { ThemeColors } from '@/constants/themes';
import { useColors } from '@/hooks/use-app-theme';

export default function VerifyScreen() {
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email: string }>();
  const { verify, isLoading, error, clearError } = useAuthStore();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [code, setCode] = useState('');

  const handleVerify = async () => {
    if (!code.trim()) {
      Alert.alert('Missing code', 'Please enter the verification code.');
      return;
    }
    clearError();
    try {
      await verify(email, code.trim());
      Alert.alert('Email verified!', 'You can now sign in.', [
        { text: 'Sign In', onPress: () => router.replace('/(auth)/login') }
      ]);
    } catch {
      // Error set in store
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text style={styles.logo}>📧</Text>
        <Text style={styles.title}>Check your email</Text>
        <Text style={styles.subtitle}>
          We sent a verification code to{'\n'}{email}
        </Text>

        <View style={styles.card}>
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Verification Code</Text>
          <TextInput
            style={styles.input}
            value={code}
            onChangeText={setCode}
            placeholder="Enter 6-digit code"
            placeholderTextColor={colors.textSecondary}
            keyboardType="number-pad"
            maxLength={6}
          />

          <TouchableOpacity
            style={[styles.button, isLoading && styles.buttonDisabled]}
            onPress={handleVerify}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={colors.textLight} />
            ) : (
              <Text style={styles.buttonText}>Verify Email</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container:      { flex: 1, backgroundColor: c.background },
    content:        { flex: 1, justifyContent: 'center', padding: Spacing.lg, alignItems: 'center' },
    logo:           { fontSize: 56, marginBottom: Spacing.md },
    title:          { ...Typography.h2, color: c.text, marginBottom: Spacing.sm },
    subtitle:       { ...Typography.body, color: c.textSecondary, textAlign: 'center', marginBottom: Spacing.xl },
    card:           { backgroundColor: c.surface, borderRadius: Radius.xl, padding: Spacing.lg, ...Shadows.md, width: '100%' },
    errorBox:       { backgroundColor: '#FDECEA', borderRadius: Radius.sm, padding: Spacing.sm, marginBottom: Spacing.md, borderLeftWidth: 3, borderLeftColor: c.error },
    errorText:      { ...Typography.small, color: c.error },
    label:          { ...Typography.smallBold, color: c.text, marginBottom: Spacing.xs },
    input:          { borderWidth: 1, borderColor: c.border, borderRadius: Radius.md, padding: Spacing.sm, ...Typography.body, color: c.text, backgroundColor: c.background, marginBottom: Spacing.md, textAlign: 'center', letterSpacing: 4 },
    button:         { backgroundColor: c.primary, borderRadius: Radius.full, padding: Spacing.md, alignItems: 'center' },
    buttonDisabled: { opacity: 0.6 },
    buttonText:     { ...Typography.bodyBold, color: c.textLight },
  });
}
