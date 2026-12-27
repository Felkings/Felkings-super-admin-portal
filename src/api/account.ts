import { z } from "zod";
import { applyProfile, authenticated, profile, session } from "@/auth";
import { empty, request } from "./client";
export const forgotPassword = (email: string) =>
  request("/portal/auth/forgot-password", empty, { method: "POST", body: { email } });
export const setPassword = (body: { token: string; password: string }) =>
  request("/portal/auth/set-password", empty, { method: "POST", body });
export async function updateMe(body: {
  name?: string;
  currentPassword?: string;
  newPassword?: string;
}) {
  return applyProfile(await authenticated("/portal/me", profile, { method: "PATCH", body }));
}
const path = "/portal/me/two-factor";
export const startTwoFactor = () =>
  authenticated(path, z.object({ secret: z.string(), otpauthUrl: z.string() }), {
    method: "POST",
    body: {},
  });
function setFactor(twoFactorEnabled: boolean) {
  const user = session.getUser();
  if (user) applyProfile({ user, twoFactorEnabled });
}
export async function confirmTwoFactor(code: string) {
  const result = await authenticated(path, z.object({ recoveryCodes: z.array(z.string()) }), {
    method: "POST",
    body: { code },
  });
  setFactor(true);
  return result;
}
export async function disableTwoFactor(password: string) {
  await authenticated(path, empty, { method: "DELETE", body: { password } });
  setFactor(false);
}
