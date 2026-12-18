export interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

export interface FriendlyAuthError {
  message: string;
  emailUnconfirmed?: boolean;
}

/**
 * Convert raw Supabase Auth errors into short, user-actionable messages.
 * Never echo raw provider payloads that can be confusing or expose internals.
 */
export function describeAuthError(error: AuthErrorLike): FriendlyAuthError {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").trim();
  const lower = message.toLowerCase();

  if (
    lower.includes("invalid login credentials") ||
    code === "invalid_credentials"
  ) {
    return {
      message:
        "Invalid email or password. If you are new here, switch to \"Create account\" above first.",
    };
  }

  if (
    lower.includes("email not confirmed") ||
    code === "email_not_confirmed"
  ) {
    return {
      message:
        "Your email address is not confirmed yet. Send a new confirmation link below and open it to activate your account.",
      emailUnconfirmed: true,
    };
  }

  if (
    code === "user_already_exists" ||
    lower.includes("already registered") ||
    lower.includes("already been registered")
  ) {
    return {
      message:
        "An account with this email already exists. Sign in with your password or reset it using \"Forgot password?\".",
    };
  }

  if (
    code === "email_address_invalid" ||
    /email address .* is invalid/i.test(message) ||
    /invalid email address/i.test(message)
  ) {
    return {
      message:
        "Please use a real, active email address. Reserved test domains (like example.com) are not accepted.",
    };
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    lower.includes("rate limit") ||
    lower.includes("security purposes, you can only request this")
  ) {
    return {
      message:
        "Too many email requests. Please wait a minute before trying again.",
    };
  }

  if (code === "weak_password" || lower.includes("password should be")) {
    return {
      message:
        "Please choose a stronger password (at least 8 characters, mixing letters and numbers).",
    };
  }

  if (code === "signup_disabled" || lower.includes("signups not allowed")) {
    return {
      message: "New sign-ups are currently disabled for this app.",
    };
  }

  if (
    code === "provider_disabled" ||
    lower.includes("provider is not enabled")
  ) {
    return {
      message:
        "Google sign-in is disabled right now. Use email and password instead.",
    };
  }

  if (
    code === "session_not_found" ||
    lower.includes("auth session missing") ||
    lower.includes("session missing")
  ) {
    return {
      message:
        "Your reset or sign-in link has expired. Request a new link and try again.",
    };
  }

  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed")
  ) {
    return {
      message:
        "Unable to reach the authentication service. Check your internet connection and try again.",
    };
  }

  return { message: message || "Something went wrong. Please try again." };
}
