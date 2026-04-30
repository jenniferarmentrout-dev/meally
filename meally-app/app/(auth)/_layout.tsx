import { Stack } from 'expo-router';
import { useColors } from '@/hooks/use-app-theme';

export default function AuthLayout() {
  const colors = useColors();
  return (
    <Stack
      screenOptions={{
        headerShown:  false,
        contentStyle: { backgroundColor: colors.background },
        animation:    'slide_from_right',
      }}
    >
      <Stack.Screen name="login"            />
      <Stack.Screen name="register"         />
      <Stack.Screen name="verify"           />
      <Stack.Screen name="forgot-password"  />
    </Stack>
  );
}
