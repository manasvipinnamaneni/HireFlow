
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(
    localStorage.getItem("hireflow_token")
  );

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore the logged-in user's profile after refreshing the page.
  useEffect(() => {
    const restoreSession = async () => {
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");
        setUser(response.data);
      } catch (error) {
        localStorage.removeItem("hireflow_token");
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, [token]);

  // Centralized login for all three roles.
  const login = async (email, password, role) => {
    const formData = new URLSearchParams();

    formData.append("username", email);
    formData.append("password", password);
    formData.append("role", role);

    const response = await api.post(
      "/auth/login",
      formData,
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    const accessToken = response.data.access_token;

    localStorage.setItem("hireflow_token", accessToken);
    setToken(accessToken);

    const profile = await api.get("/auth/me");
    setUser(profile.data);

    return profile.data;
  };

  // Public registration for recruiters and candidates only.
  const register = async (data, role) => {
    if (role === "recruiter") {
      return api.post("/recruiters/register", data);
    }

    if (role === "candidate") {
      return api.post("/candidates/register", {
        full_name: data.full_name,
        email: data.email,
        password: data.password,
      });
    }

    throw new Error("Invalid registration role.");
  };

  const logout = () => {
    localStorage.removeItem("hireflow_token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        setUser,
        loading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
