import 'react-native-get-random-values';
import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { ActivityIndicator, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  PlayfairDisplay_500Medium,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { useAuthStore } from '@/store/authStore';
import { Fonts } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { ToastProvider } from '@/components/Toast';
import { setupAndroidChannel, requestNotificationPermission } from '@/utils/notifications';

// Hold the splash screen until fonts are loaded
SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const {
    isAuthenticated, isLoading, initialize, user,
    pendingOnboardingCheck, clearPendingOnboardingCheck,
  } = useAuthStore();
  const router   = useRouter();
  const segments = useSegments();
  const colors   = useColors();

  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_500Medium,
    PlayfairDisplay_700Bold,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });

  // Release splash screen once fonts are ready (or failed — don't block forever)
  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  // Initialize auth state on app launch
  useEffect(() => {
    initialize();
  }, []);

  // Set up notifications once on mount (Android channel + permission request)
  useEffect(() => {
    setupAndroidChannel();
    requestNotificationPermission();
  }, []);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';

    // Not authenticated and not already on the login screen → send to login
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/login');
      return;
    }

    // Just logged in — decide once whether onboarding is needed, then clear the flag.
    // Using pendingOnboardingCheck (set by login action) instead of segments means
    // this block only fires after a real login, not on hot-reloads or app restarts.
    if (isAuthenticated && pendingOnboardingCheck) {
      clearPendingOnboardingCheck();
      const needsOnboarding = !user?.preferences?.cookingSkillLevel;
      const needsTutorial   = !needsOnboarding && !user?.tutorialCompletedAt;
      router.replace(
        needsOnboarding ? '/(onboarding)' :
        needsTutorial   ? '/tutorial'      :
        '/(tabs)'
      );
      return;
    }

    // Fallback: authenticated but still sitting on an auth screen
    // (e.g. fast Expo reload that lands on the auth stack before anchor kicks in)
    if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
      return;
    }
  }, [isAuthenticated, isLoading, segments, pendingOnboardingCheck]);

  // Show a loading spinner while checking session
  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ToastProvider>
      <Stack>
        <Stack.Screen name="(tabs)"        options={{ headerShown: false }} />
        <Stack.Screen name="(auth)"        options={{ headerShown: false }} />
        <Stack.Screen name="(onboarding)"  options={{ headerShown: false }} />
        <Stack.Screen
          name="settings"
          options={{
            presentation:     'modal',
            title:            'Settings',
            headerStyle:      { backgroundColor: colors.surface },
            headerTintColor:  colors.text,
            headerTitleStyle: { fontFamily: Fonts.sansBold, fontSize: 18 },
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="privacy-policy"
          options={{
            title:            'Privacy Policy',
            headerStyle:      { backgroundColor: colors.surface },
            headerTintColor:  colors.text,
            headerTitleStyle: { fontFamily: Fonts.sansBold, fontSize: 18 },
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="terms"
          options={{
            title:            'Terms of Service',
            headerStyle:      { backgroundColor: colors.surface },
            headerTintColor:  colors.text,
            headerTitleStyle: { fontFamily: Fonts.sansBold, fontSize: 18 },
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="what-to-make"
          options={{ presentation: 'modal', headerShown: false }}
        />
        <Stack.Screen
          name="tutorial"
          options={{ headerShown: false, gestureEnabled: false }}
        />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack>
      <StatusBar style="auto" />
    </ToastProvider>
  );
}
