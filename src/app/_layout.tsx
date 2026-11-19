import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// The app intentionally uses a single screen so it behaves consistently on phones and desktop browsers.
export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
