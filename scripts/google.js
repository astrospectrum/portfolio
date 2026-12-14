import { createRemoteJWKSet, jwtVerify } from "jose";
import { randomBytes, createHash } from "node:crypto";
import { digest } from "./database.js";

const allowed = new Set([
  "c74715bf61d41176dd07eea02fddb6fb42fac548565382f6d2438ee3a0f552f1",
  "16a3f85d8be445bd4a12eef93e660b255f8f527c4328eedb36875ccf765272bc",
]);
export const isAllowed = (account) => allowed.has(account);
export const random = () => randomBytes(32).toString("base64url");
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
  { timeoutDuration: 10000 },
);
const getClientId = () =>
  process.env.GOOGLE_CLIENT_ID?.trim() ||
  "210623201179-2pr01htndhrms3nq4u1sd3aebqcmqenr.apps.googleusercontent.com";
export function authorization(callback, state, nonce, verifier) {
  const clientId = getClientId();
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: callback,
    response_type: "code",
    scope: "openid email",
    prompt: "select_account",
    state,
    nonce,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + query;
}
export function verifiedAccount(payload, nonce) {
  if (
    !payload.sub ||
    payload.nonce !== nonce ||
    payload.email_verified !== true ||
    typeof payload.email !== "string"
  )
    return;
  const hash = digest(payload.email.toLowerCase());
  return isAllowed(hash) ? hash : undefined;
}
export async function googleAccount(callback, code, nonce, verifier) {
  const clientId = getClientId();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: process.env.GOOGLE_CLIENT_SECRET?.trim(),
      redirect_uri: callback,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10000),
  });
  const result = await response.json();
  if (!response.ok || !result.id_token) {
    // Never forward a provider response, authorization code or token to logs.
    const reason = [
      "invalid_client",
      "invalid_grant",
      "redirect_uri_mismatch",
    ].includes(result.error)
      ? result.error
      : "exchange";
    throw Object.assign(new Error("Google authorization failed"), {
      code: reason,
    });
  }
  const { id_token } = result;
  const { payload } = await jwtVerify(id_token, keys, {
    algorithms: ["RS256"],
    issuer: ["accounts.google.com", "https://accounts.google.com"],
    audience: clientId,
    requiredClaims: ["exp", "iat", "sub", "nonce"],
  });
  if (payload.azp && payload.azp !== clientId) return;
  return verifiedAccount(payload, nonce);
}
