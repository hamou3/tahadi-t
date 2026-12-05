import { getSupabase } from "@/lib/supabase-client";

const supabase = () => getSupabase();

export async function signInWithPassword(email, password) {
  const { data, error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail({ email, password, displayName }) {
  const { data, error } = await supabase().auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { display_name: displayName.trim() },
      emailRedirectTo: new URL("/login", window.location.origin).toString(),
    },
  });
  if (error) throw error;
  return data;
}

export async function verifySignUpOtp(email, token) {
  const { data, error } = await supabase().auth.verifyOtp({
    email: email.trim(),
    token: token.trim(),
    type: "signup",
  });
  if (error) throw error;
  return data;
}

export async function resendSignUpOtp(email) {
  const { data, error } = await supabase().auth.resend({
    type: "signup",
    email: email.trim(),
  });
  if (error) throw error;
  return data;
}

export async function signInWithGoogle(returnTo = window.location.origin) {
  const redirectTo = new URL("/login", window.location.origin);
  redirectTo.searchParams.set("returnTo", returnTo);
  const { data, error } = await supabase().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: redirectTo.toString() },
  });
  if (error) throw error;
  return data;
}

export async function requestPasswordReset(email) {
  const redirectTo = new URL("/reset-password", window.location.origin).toString();
  const { data, error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo });
  if (error) throw error;
  return data;
}

export async function updatePassword(password) {
  const { data, error } = await supabase().auth.updateUser({ password });
  if (error) throw error;
  return data;
}

export async function enrollTotpFactor(friendlyName = "Tahadi-T authenticator") {
  const { data, error } = await supabase().auth.mfa.enroll({
    factorType: "totp",
    friendlyName,
  });
  if (error) throw error;
  return data;
}

/**
 * Enroll a phone as an MFA factor. Supabase sends the verification SMS only
 * after challengeMfaFactor() is called; successful verification activates it.
 * The project must have a phone/SMS provider configured in Supabase Auth.
 */
export async function enrollPhoneFactor(phone, friendlyName = "Tahadi-T phone") {
  const normalizedPhone = String(phone || "").trim();
  if (!/^\+[1-9]\d{6,14}$/.test(normalizedPhone)) {
    throw new Error("Enter a valid phone number in international E.164 format.");
  }

  const { data, error } = await supabase().auth.mfa.enroll({
    factorType: "phone",
    friendlyName,
    phone: normalizedPhone,
  });
  if (error) throw error;
  return data;
}

export async function challengeMfaFactor(factorId, channel) {
  const { data, error } = await supabase().auth.mfa.challenge({
    factorId,
    ...(channel ? { channel } : {}),
  });
  if (error) throw error;
  return data;
}

/** Starts (or resends) an SMS challenge for a phone MFA factor. */
export async function challengePhoneFactor(factorId) {
  return challengeMfaFactor(factorId, "sms");
}

/** Verifies a phone MFA challenge; success upgrades the session to AAL2. */
export async function verifyPhoneFactor(factorId, challengeId, code) {
  return verifyMfaFactor(factorId, challengeId, code);
}

export async function verifyMfaFactor(factorId, challengeId, code) {
  const { data, error } = await supabase().auth.mfa.verify({
    factorId,
    challengeId,
    code: code.trim(),
  });
  if (error) throw error;
  return data;
}

export async function listMfaFactors() {
  const { data, error } = await supabase().auth.mfa.listFactors();
  if (error) throw error;
  return data;
}

export async function unenrollMfaFactor(factorId) {
  const { data, error } = await supabase().auth.mfa.unenroll({ factorId });
  if (error) throw error;
  return data;
}

export async function getMfaAssuranceLevel() {
  const { data, error } = await supabase().auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data;
}
