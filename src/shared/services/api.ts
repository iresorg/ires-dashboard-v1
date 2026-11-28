import axios from "axios";
import Cookies from "js-cookie";

declare module "axios" {
  export interface AxiosRequestConfig {
    /** Keep for callers that still set it; session expiry always redirects. */
    skipAuthRedirect?: boolean;
  }
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = Cookies.get("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/** Login / password flows where 401 means bad input, not a dead session. */
const isCredentialAuthUrl = (url = "") =>
  /\/auth\/(login|register|forgot-password|reset-password|change-password)(\/|\?|$)/.test(
    url
  );

const readErrorMessage = (error: {
  response?: { data?: { message?: string | string[] } };
}): string => {
  const message = error.response?.data?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) return message.join(" ");
  return "";
};

const isSessionExpiredMessage = (message: string) => {
  const text = message.toLowerCase();
  return (
    text.includes("token has expired") ||
    text.includes("please login again") ||
    text.includes("session has ended") ||
    text.includes("token not found in header") ||
    text.includes("invalid or expired token")
  );
};

const redirectToLogin = () => {
  Cookies.remove("token");
  if (window.location.pathname !== "/login") {
    window.location.href = "/login";
  }
};

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url || "");
    const message = readErrorMessage(error);

    // 403 is "not allowed" — stay on the page.
    // 401 (or an expired-session message) on app APIs → login.
    const shouldLogin =
      !isCredentialAuthUrl(url) &&
      (status === 401 || isSessionExpiredMessage(message));

    if (shouldLogin) {
      redirectToLogin();
    }

    return Promise.reject(error);
  }
);

export default api;
