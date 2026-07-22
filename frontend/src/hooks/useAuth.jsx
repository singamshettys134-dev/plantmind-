import { createContext, useContext, useState, useCallback } from "react";
import { api, setToken, getToken } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);

  const enterDemo = useCallback(async () => {
    setError(null);
    try {
      const { token, user } = await api.demoLogin();
      setToken(token);
      setUser(user);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  const login = useCallback(async (email, password) => {
    setError(null);
    try {
      const { token, user } = await api.login({ email, password });
      setToken(token);
      setUser(user);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);

  const register = useCallback(async (payload) => {
    setError(null);
    try {
      const { token, user } = await api.register(payload);
      setToken(token);
      setUser(user);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, setReady, error, enterDemo, login, register, logout, isAuthed: Boolean(getToken()) && Boolean(user) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
