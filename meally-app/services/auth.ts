import { Amplify } from 'aws-amplify';
import {
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp as amplifySignUp,
  confirmSignUp as amplifyConfirmSignUp,
  resendSignUpCode,
  resetPassword,
  confirmResetPassword,
  getCurrentUser,
  fetchAuthSession,
} from 'aws-amplify/auth';
import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAuthToken, clearAuthToken } from './api';

// ─── CONFIGURE AMPLIFY ─────────────────────────────────────────────────────────

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId:       'us-east-1_pKKwVYWEp',
      userPoolClientId: 'krs36msr9m3ra5cnbad32ockq',
    }
  }
});

// Tell Amplify to use AsyncStorage for token persistence in React Native
cognitoUserPoolsTokenProvider.setKeyValueStorage(AsyncStorage);

// ─── SIGN UP ───────────────────────────────────────────────────────────────────

export async function signUp(email: string, password: string, name: string): Promise<void> {
  await amplifySignUp({
    username: email,
    password,
    options: {
      userAttributes: { email, name }
    }
  });
}

// ─── CONFIRM SIGN UP ───────────────────────────────────────────────────────────

export async function confirmSignUp(email: string, code: string): Promise<void> {
  await amplifyConfirmSignUp({ username: email, confirmationCode: code });
}

// ─── RESEND CONFIRMATION CODE ──────────────────────────────────────────────────

export async function resendConfirmationCode(email: string): Promise<void> {
  await resendSignUpCode({ username: email });
}

// ─── SIGN IN ───────────────────────────────────────────────────────────────────

export async function signIn(email: string, password: string): Promise<void> {
  try {
    const result = await amplifySignIn({
      username: email,
      password,
      options: { authFlowType: 'USER_PASSWORD_AUTH' }
    });
    console.log('Sign in result:', JSON.stringify(result));
    const token = await getIdToken();
    console.log('Token retrieved:', token ? 'yes' : 'no');
    if (token) await setAuthToken(token);
  } catch (e: any) {
    console.error('Sign in error:', e?.name, e?.message, JSON.stringify(e));
    throw e;
  }
}

// ─── SIGN OUT ──────────────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  await amplifySignOut();
  await clearAuthToken();
}

// ─── FORGOT PASSWORD ───────────────────────────────────────────────────────────

export async function forgotPassword(email: string): Promise<void> {
  await resetPassword({ username: email });
}

// ─── CONFIRM NEW PASSWORD ──────────────────────────────────────────────────────

export async function confirmNewPassword(
  email: string,
  code: string,
  newPassword: string
): Promise<void> {
  await confirmResetPassword({ username: email, confirmationCode: code, newPassword });
}

// ─── GET ID TOKEN ──────────────────────────────────────────────────────────────

export async function getIdToken(): Promise<string | null> {
  try {
    const session = await fetchAuthSession();
    return session.tokens?.idToken?.toString() ?? null;
  } catch {
    return null;
  }
}

// ─── REFRESH SESSION ───────────────────────────────────────────────────────────

export async function refreshSession(): Promise<string | null> {
  try {
    const session = await fetchAuthSession({ forceRefresh: true });
    const token = session.tokens?.idToken?.toString() ?? null;
    if (token) await setAuthToken(token);
    return token;
  } catch {
    return null;
  }
}

// ─── IS AUTHENTICATED ──────────────────────────────────────────────────────────

export async function isAuthenticated(): Promise<boolean> {
  try {
    await getCurrentUser();
    const token = await getIdToken();
    if (token) await setAuthToken(token);
    return true;
  } catch {
    return false;
  }
}
