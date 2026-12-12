/**
 * Security Hardened Authentication Service for JDI Financial Manager
 *
 * Security Features:
 * - NO JWT token stored in localStorage (immune to XSS token theft)
 * - In-memory short-lived access token (15 mins)
 * - HttpOnly SameSite=Strict cookie for refresh token (7 days)
 * - Automatic refresh token rotation & reuse detection
 * - Multi-Factor Authentication (MFA/TOTP) support
 * - Server-side session revocation on logout
 */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

// In-Memory Token & User Storage (Never exposed to localStorage/sessionStorage)
let inMemoryAccessToken = null;
let inMemoryUser = null;
let tokenExpiresAt = 0;
let refreshPromise = null;

// Clean up legacy localStorage tokens
if (typeof window !== "undefined") {
  localStorage.removeItem("jdi_auth_token");
  localStorage.removeItem("jdi_auth_expires_at");
}

/**
 * Decode JWT payload
 */
function parseJwt(token) {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch (_) {
    return null;
  }
}

/**
 * Set in-memory session context
 */
export function setAuthContext(accessToken, user) {
  inMemoryAccessToken = accessToken;
  inMemoryUser = user;

  const decoded = parseJwt(accessToken);
  tokenExpiresAt = decoded?.exp ? decoded.exp * 1000 : Date.now() + 24 * 60 * 60 * 1000;

  if (typeof window !== "undefined") {
    // Only store safe display metadata in localStorage (username/role)
    // NEVER store secret tokens in localStorage!
    localStorage.setItem(
      "jdi_auth_user",
      JSON.stringify({
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        isMfaEnabled: user.isMfaEnabled,
      })
    );
  }
}

/**
 * Clear in-memory session context
 */
export function clearAuthContext() {
  inMemoryAccessToken = null;
  inMemoryUser = null;
  tokenExpiresAt = 0;
  if (typeof window !== "undefined") {
    localStorage.removeItem("jdi_auth_token");
    localStorage.removeItem("jdi_auth_user");
    localStorage.removeItem("jdi_auth_expires_at");
    localStorage.removeItem("jdi_admin_session");
  }
}

/**
 * Attempt silent refresh using HttpOnly cookie
 */
export async function refreshAuthSession() {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include", // Sends HttpOnly refreshToken cookie automatically
      });

      if (!res.ok) {
        clearAuthContext();
        return null;
      }

      const data = await res.json();
      setAuthContext(data.accessToken, data.user);
      return data;
    } catch (_) {
      clearAuthContext();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Get active session context
 */
export async function getAuthSession() {
  // If we already have a valid in-memory token, return it
  if (inMemoryAccessToken && Date.now() < tokenExpiresAt - 30000) {
    return {
      token: inMemoryAccessToken,
      user: inMemoryUser,
      role: inMemoryUser?.role,
    };
  }

  // Attempt silent refresh via HttpOnly cookie
  const refreshed = await refreshAuthSession();
  if (refreshed) {
    return {
      token: refreshed.accessToken,
      user: refreshed.user,
      role: refreshed.user?.role,
    };
  }

  return null;
}

/**
 * Step 1: Login with username/password
 */
export async function login(usernameOrEmail, password) {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        usernameOrEmail: usernameOrEmail.trim(),
        password,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: data.message || "Invalid credentials or login failed.",
      };
    }

    // Check if MFA is required
    if (data.mfaRequired) {
      return {
        success: true,
        mfaRequired: true,
        tempToken: data.tempToken,
        username: data.username,
        role: data.role,
      };
    }

    // Login complete: store access token in memory
    setAuthContext(data.accessToken, data.user);

    return {
      success: true,
      mfaRequired: false,
      user: data.user,
      token: data.accessToken,
    };
  } catch (err) {
    console.error("Network or server error during login:", err);
    return {
      success: false,
      error:
        "Unable to connect to the backend server. Please ensure the NestJS backend is running.",
    };
  }
}

/**
 * Step 2: Verify MFA TOTP code
 */
export async function verifyMfaLogin(tempToken, totpCode) {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/verify-mfa`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({
        tempToken,
        totpCode: totpCode.trim(),
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return {
        success: false,
        error: data.message || "Invalid authenticator code.",
      };
    }

    setAuthContext(data.accessToken, data.user);

    return {
      success: true,
      user: data.user,
      token: data.accessToken,
    };
  } catch (err) {
    return {
      success: false,
      error: "MFA verification failed.",
    };
  }
}

/**
 * Server-Side Logout: Revokes session in DB and clears HttpOnly cookie
 */
export async function logout() {
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      credentials: "include",
    });
  } catch (_) {}

  clearAuthContext();
}

/**
 * Authenticated API Fetch Wrapper with Automatic In-Memory Refresh
 */
export async function authFetch(endpoint, options = {}) {
  let session = await getAuthSession();

  if (!session || !session.token) {
    clearAuthContext();
    if (typeof window !== "undefined") {
      window.location.assign("/adminlogin?reason=session_expired");
    }
    throw new Error("Session expired. Please sign in again.");
  }

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${session.token}`,
    ...(options.headers || {}),
  };

  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  let res = await fetch(url, { ...options, headers, credentials: "include" });

  // If access token expired during request, attempt silent refresh once
  if (res.status === 401) {
    const refreshed = await refreshAuthSession();
    if (refreshed && refreshed.accessToken) {
      headers.Authorization = `Bearer ${refreshed.accessToken}`;
      res = await fetch(url, { ...options, headers, credentials: "include" });
    } else {
      clearAuthContext();
      if (typeof window !== "undefined") {
        window.location.assign("/adminlogin?reason=session_timeout");
      }
      throw new Error("Session timed out. Please sign in again.");
    }
  }

  return res;
}

/**
 * Super Admin & Admin API Operations
 */
export async function fetchAllUsers() {
  const res = await authFetch("/auth/users");
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to fetch users");
  }
  return res.json();
}

export async function createNewUser(userData) {
  const res = await authFetch("/auth/create-user", {
    method: "POST",
    body: JSON.stringify(userData),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to create user");
  }
  return data;
}

export async function deleteUser(userId) {
  const res = await authFetch(`/auth/users/${userId}`, {
    method: "DELETE",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to delete user");
  }
  return data;
}

export async function fetchUserLogs(limit = 50) {
  const res = await authFetch(`/auth/logs?limit=${limit}`);
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || "Failed to fetch logs");
  }
  return res.json();
}

export async function generateMfa() {
  const res = await authFetch("/auth/mfa/generate", {
    method: "POST",
  });
  if (!res.ok) {
    throw new Error("Failed to generate MFA secret");
  }
  return res.json();
}

export async function enableMfa(secret, totpCode) {
  const res = await authFetch("/auth/mfa/enable", {
    method: "POST",
    body: JSON.stringify({ secret, totpCode }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || "Failed to enable MFA");
  }
  return data;
}
