import { getSupabase } from "@/lib/supabase-client";

const supabase = () => getSupabase();
const CODE_PATTERN = /^\d{6}$/;
const E164_PATTERN = /^\+[1-9]\d{6,14}$/;

function requireId(value, label) {
  const id = String(value || "").trim();
  if (!id) throw new Error(`A valid ${label} is required.`);
  return id;
}

function requireCode(value) {
  const code = String(value || "").trim();
  if (!CODE_PATTERN.test(code)) throw new Error("Enter the complete 6-digit verification code.");
  return code;
}

function factorList(data) {
  if (Array.isArray(data?.all)) return data.all;
  return [...(data?.totp || []), ...(data?.phone || [])];
}

/** Read enrolled factors and the current/next Supabase Auth assurance levels. */
export async function getSupabaseMfaState() {
  const client = supabase();
  const [{ data: factors, error: factorsError }, { data: assurance, error: assuranceError }] =
    await Promise.all([
      client.auth.mfa.listFactors(),
      client.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);

  if (factorsError) throw factorsError;
  if (assuranceError) throw assuranceError;

  return {
    factors: factorList(factors).map((factor) => ({
      id: factor.id,
      type: factor.factor_type,
      status: factor.status,
      friendlyName: factor.friendly_name || "",
      phone: factor.phone || null,
      createdAt: factor.created_at || null,
      updatedAt: factor.updated_at || null,
    })),
    currentLevel: assurance?.currentLevel || "aal1",
    nextLevel: assurance?.nextLevel || "aal1",
  };
}

/** Start TOTP enrollment. The returned QR/secret must only be shown to the signed-in user. */
export async function beginSupabaseTotpEnrollment(friendlyName = "Tahadi-T authenticator") {
  const { data, error } = await supabase().auth.mfa.enroll({
    factorType: "totp",
    friendlyName,
  });
  if (error) throw error;
  return data;
}

/** Start phone enrollment; Supabase sends SMS when the returned factor is challenged. */
export async function beginSupabasePhoneEnrollment(phone, friendlyName = "Tahadi-T phone") {
  const normalizedPhone = String(phone || "").trim();
  if (!E164_PATTERN.test(normalizedPhone)) {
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

/** Start a sign-in or enrollment challenge. Calling again starts/resends a fresh SMS. */
export async function startSupabaseMfaChallenge(factorId, factorType) {
  const id = requireId(factorId, "MFA factor ID");
  if (factorType !== "totp" && factorType !== "phone") {
    throw new Error("Unsupported MFA factor type.");
  }
  const { data, error } = await supabase().auth.mfa.challenge({
    factorId: id,
    ...(factorType === "phone" ? { channel: "sms" } : {}),
  });
  if (error) throw error;
  return data;
}

/** Verify a challenge. Supabase updates the active session to AAL2 on success. */
export async function verifySupabaseMfaChallenge(factorId, challengeId, code) {
  const { data, error } = await supabase().auth.mfa.verify({
    factorId: requireId(factorId, "MFA factor ID"),
    challengeId: requireId(challengeId, "MFA challenge ID"),
    code: requireCode(code),
  });
  if (error) throw error;

  const { data: assurance, error: assuranceError } =
    await supabase().auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError) throw assuranceError;
  if (assurance?.currentLevel !== "aal2") {
    throw new Error("MFA verification did not establish an AAL2 session. Please sign in again.");
  }
  return { ...data, assurance };
}

/** Reject sensitive factor-management operations unless the current session is AAL2. */
export async function requireSupabaseAal2() {
  const { data, error } = await supabase().auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  if (data?.currentLevel !== "aal2") {
    const err = new Error("A fresh AAL2 verification is required for this security change.");
    err.code = "AAL2_REQUIRED";
    err.currentLevel = data?.currentLevel || "aal1";
    err.nextLevel = data?.nextLevel || "aal1";
    throw err;
  }
  return data;
}

/** Remove only a factor belonging to the current authenticated account, after AAL2. */
export async function removeSupabaseMfaFactor(factorId) {
  const id = requireId(factorId, "MFA factor ID");
  await requireSupabaseAal2();

  const { data: factors, error: listError } = await supabase().auth.mfa.listFactors();
  if (listError) throw listError;
  const factor = factorList(factors).find((item) => item.id === id);
  if (!factor || factor.status !== "verified") {
    throw new Error("The requested verified MFA factor was not found on this account.");
  }

  const { data, error } = await supabase().auth.mfa.unenroll({ factorId: id });
  if (error) throw error;
  return data;
}
