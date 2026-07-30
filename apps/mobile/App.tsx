/**
 * EchoVault Mobile App — Entry Point
 *
 * Initialises:
 *  - Status bar
 *  - Navigation container
 *  - Safe area context
 */

import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor="#0d0d0d" />
      <RootNavigator />
    </SafeAreaProvider>
  );
}
