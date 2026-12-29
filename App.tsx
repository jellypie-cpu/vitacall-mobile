import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { COLORS } from './src/constants/theme';

function ResponsiveShell() {
  const { width } = useWindowDimensions();
  const isWideViewport = width > 520;

  if (Platform.OS === 'web' || isWideViewport) {
    return (
      <View style={styles.wideBackdrop}>
        <View style={[styles.appFrame, isWideViewport && styles.appFrameElevated]}>
          <RootNavigator />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.mobileFull}>
      <RootNavigator />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <ResponsiveShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  mobileFull: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  wideBackdrop: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: COLORS.bg,
    overflow: 'hidden',
  },
  appFrameElevated: {
    shadowColor: '#0B162C',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 28,
    elevation: 10,
  },
});
