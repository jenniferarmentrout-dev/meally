import { Tabs, useRouter } from 'expo-router';
import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { Fonts } from '@/constants/theme';
import { useColors } from '@/hooks/use-app-theme';
import { CustomTabBar } from '@/components/CustomTabBar';

export default function TabLayout() {
  const router = useRouter();
  const colors = useColors();

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerStyle:         { backgroundColor: colors.surface },
        headerTintColor:     colors.text,
        headerTitleStyle:    { fontFamily: Fonts.sansBold, fontSize: 18 },
        headerShadowVisible: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/settings')}
              style={{ marginRight: 16 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={{ fontSize: 22 }}>👤</Text>
            </TouchableOpacity>
          ),
        }}
      />
      <Tabs.Screen name="meal-plan" options={{ title: 'Meal Plan' }} />
      <Tabs.Screen name="recipes"   options={{ title: 'Recipes'   }} />
      <Tabs.Screen name="shopping"  options={{ title: 'Shopping'  }} />
      <Tabs.Screen name="kitchen"   options={{ title: 'Kitchen'   }} />
    </Tabs>
  );
}
