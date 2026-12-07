import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NeuroQuestScreen } from './src/screens/NeuroQuestScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <NeuroQuestScreen />
    </SafeAreaProvider>
  );
}
