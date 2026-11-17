// app/index.tsx — redirect to login
import { Redirect } from 'expo-router';

export default function Root() {
  return <Redirect href="/(auth)/login" />;
}
