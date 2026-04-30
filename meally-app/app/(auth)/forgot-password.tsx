import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { forgotPassword, confirmNewPassword } from '@/services/auth';
import { Spacing, Radius, Typography, Shadows } from '@/constants/theme';
import { ThemeColors } from '@/constants/themes';
import { useColors } from '@/hooks/use-app-theme';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [step,        setStep]        = useState<'email' | 'reset'>('email');
  const [email,       setEmail]       = useState('');
  const [code,        setCode]        = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isLoading,   setIsLoading]   = useState(false);

  const handleSendCode = async () => {
    if (!email.trim()) return;
    setIsLoading(true);
    try {
      await forgotPassword(email.trim().toLowerCase());
      setStep('reset');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send reset code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = async () => {
    if (!code.trim() || !newPassword.trim()) return;
    if (newPassword.length < 8) {
      Alert.alert('Weak password', 'Password must be at least 8 characters.');
      return;
    }
    setIsLoading(true);
    try {
      await confirmNewPassword(email, code.trim(), newPassword);
      Alert.alert('Password reset!', 'You can now sign in with your new password.', [
        { text: 'Sign In', onPress: () => router.replace('/(auth)/login') }
      ]);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to reset password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text style={styles.logo}>🔐</Text>
        <Text style={styles.title}>
          {step === 'email' ? 'Reset your password' : 'Enter new password'}
        </Text>

        <View style={styles.card}>
          {step === 'email' ? (
            <>
              <Text style={styles.label}>Email address</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.textSecondary}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TouchableOpacity style={[styles.button, isLoading && styles.buttonDisabled]} onPress={handleSendCode} disabled={isLoading}>
                {isLoading ? <ActivityIndicator color={colors.textLight} /> : <Text style={styles.buttonText}>Send Reset Code</Text>}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.label}>Verification Code</Text>
              <TextInput style={styles.input} value={code} onChangeText={setCode} placeholder="6-digit code" placeholderTextColor={colors.textSecondary} keyboardType="number-pad" maxLength={6} />
              <Text style={styles.label}>New Password</Text>
              <TextInput style={styles.input} value={newPassword} onChangeText={setNewPassword} placeholder="Min. 8 characters" placeholderTextColor={colors.textSecondary} secureTextEntry />
              <TouchableOpacity style={[styles.button, isLoading && styles.buttonDisabled]} onPress={handleReset} disabled={isLoading}>
                {isLoading ? <ActivityIndicator color={colors.textLight} /> : <Text style={styles.buttonText}>Reset Password</Text>}
              </TouchableOpacity>
            </>
          )}
        </View>

        <TouchableOpacity onPress={() => router.back()} style={styles.backLink}>
          <Text style={styles.backText}>← Back to sign in</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function createStyles(c: ThemeColors) {
  return StyleSheet.create({
    container:      { flex: 1, backgroundColor: c.background },
    content:        { flex: 1, justifyContent: 'center', padding: Spacing.lg, alignItems: 'center' },
    logo:           { fontSize: 56, marginBottom: Spacing.md },
    title:          { ...Typography.h2, color: c.text, marginBottom: Spacing.xl, textAlign: 'center' },
    card:           { backgroundColor: c.surface, borderRadius: Radius.xl, padding: Spacing.lg, ...Shadows.md, width: '100%' },
    label:          { ...Typography.smallBold, color: c.text, marginBottom: Spacing.xs },
    input:          { borderWidth: 1, borderColor: c.border, borderRadius: Radius.md, padding: Spacing.sm, ...Typography.body, color: c.text, backgroundColor: c.background, marginBottom: Spacing.md },
    button:         { backgroundColor: c.primary, borderRadius: Radius.full, padding: Spacing.md, alignItems: 'center' },
    buttonDisabled: { opacity: 0.6 },
    buttonText:     { ...Typography.bodyBold, color: c.textLight },
    backLink:       { marginTop: Spacing.lg },
    backText:       { ...Typography.body, color: c.primary },
  });
}
