import { createContext, useContext, useEffect, useState } from 'react';
import { authService } from '../services/auth.service';
import { storage } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(storage.getUser());
  // While a stored token is being verified we don't know yet if the user is logged in
  const [loading, setLoading] = useState(Boolean(storage.getToken()));

  useEffect(() => {
    if (!storage.getToken()) return;
    authService
      .me()
      .then((profile) => {
        storage.saveUser(profile);
        setUser(profile);
      })
      .catch(() => {
        storage.clear();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(credentials) {
    const { accessToken, user: loggedUser } = await authService.login(credentials);
    storage.save(accessToken, loggedUser);
    setUser(loggedUser);
  }

  async function logout() {
    try {
      await authService.logout();
    } catch {
      // The token may already be invalid, we still want to log out locally
    }
    storage.clear();
    setUser(null);
  }

  function updateUser(data) {
    const updated = { ...user, ...data };
    storage.saveUser(updated);
    setUser(updated);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
