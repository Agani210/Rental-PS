import { createContext, useContext, ReactNode } from "react";
import { Employee, useGetMe, useLogout } from "@workspace/api-client-react";

interface AuthContextType {
  user: Employee | null;
  isLoading: boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function clearToken() {
  localStorage.removeItem("auth_token");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const hasToken = Boolean(localStorage.getItem("auth_token"));

  const { data: user, isLoading } = useGetMe({
    query: {
      enabled: hasToken,
      retry: false,
      onError: () => {
        clearToken();
        window.location.href = "/login";
      },
    },
  });

  const logoutMutation = useLogout({
    mutation: {
      onSuccess: () => {
        clearToken();
        window.location.href = "/login";
      },
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        isLoading: hasToken ? isLoading : false,
        logout: () => logoutMutation.mutate(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
