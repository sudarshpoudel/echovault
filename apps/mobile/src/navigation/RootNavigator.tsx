/**
 * EchoVault — Root Navigation
 *
 * Stack navigator with tab navigator embedded at root.
 * All screens are lazy-loaded.
 */

import React from 'react';
import { createNativeStackNavigator, type NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { Text } from 'react-native';
import { Colors } from '../theme';

import { HomeScreen } from '../screens/HomeScreen';
import { RecordScreen } from '../screens/RecordScreen';
import { TimelineScreen } from '../screens/TimelineScreen';
import { MemoryDetailScreen } from '../screens/MemoryDetailScreen';

// ── Tab Param List ─────────────────────────────────────────────────────────────
// These must stay type aliases, not interfaces. React Navigation constrains param
// lists to ParamListBase, which requires an implicit index signature — type
// aliases satisfy that, interfaces do not. Narrow, load-bearing exception.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type TabParamList = {
  Home: undefined;
  Timeline: undefined;
  Record: undefined;
};

// ── Root Stack Param List ──────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type RootStackParamList = {
  Tabs: undefined;
  MemoryDetail: { memoryId: string };
  Family: undefined;
  Settings: undefined;
  Upload: undefined;
};

/**
 * Navigation prop shared by the screens.
 *
 * Screens previously declared `navigation: any`, which discarded the param lists
 * defined right above — a typo in a route name or a missing param compiled fine
 * and failed at runtime. Typing it immediately surfaced one such bug: HomeScreen
 * navigates to "Record", which lives in the tab navigator, not the stack.
 *
 * Screens rendered inside the tabs can reach both navigators, so the prop is the
 * composite of the two rather than either one alone.
 */
export type AppNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  const icons: Record<string, string> = {
    Home: '🏠',
    Timeline: '🕰',
    Record: '🎙',
  };
  return (
    <Text style={{ fontSize: focused ? 22 : 20, opacity: focused ? 1 : 0.5 }}>
      {icons[label]}
    </Text>
  );
}

function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: Colors.accentGold,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ focused }) => (
          <TabIcon label={route.name} focused={focused} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Timeline" component={TimelineScreen} />
      <Tab.Screen
        name="Record"
        component={RecordScreen}
        options={{
          tabBarLabel: 'Record',
          tabBarStyle: { display: 'none' }, // Hide tab bar on record screen
        }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={TabNavigator} />
        <Stack.Screen
          name="MemoryDetail"
          component={MemoryDetailScreen}
          options={{
            animation: 'slide_from_right',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
