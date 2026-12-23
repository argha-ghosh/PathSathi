import { useAuth } from './AuthContext';

// Connects the moderator screens to the shared login.
export function useDemoAuth() {
  const { user, logout } = useAuth();
  const isModerator = user?.role === 'moderator';
  return {
    currentRole: isModerator ? 'Moderator' : null,
    currentUser: isModerator
      ? { fullName: user.name, email: user.email, role: 'Moderator' }
      : null,
    logout,
  };
}
