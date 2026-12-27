import { z } from "zod";

export const newPassword = z.string().min(10, "Use at least 10 characters.");

/** A new password typed twice. */
export const newPasswordFields = { password: newPassword, repeat: z.string() };

export const passwordsMatch = (values: { password: string; repeat: string }) =>
  values.password === values.repeat;
export const passwordsDiffer = { path: ["repeat"], message: "The two passwords don't match." };
