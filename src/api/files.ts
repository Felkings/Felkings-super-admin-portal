// docs/portal-api.md, section 4.
import { z } from "zod";
import { authenticated } from "@/auth";
import { adapted } from "./paged";

export const uploadedFile = adapted(
  (raw) => ({ name: raw.name ?? raw.originalName }),
  z.object({ id: z.string(), name: z.string() }),
);
export type UploadedFile = z.infer<typeof uploadedFile>;

export function fileForm(file: File, purpose: "company_document" | "logo") {
  const body = new FormData();
  body.set("file", file);
  body.set("purpose", purpose);
  return body;
}

export const uploadFile = (file: File, purpose: "company_document" | "logo") =>
  authenticated("/portal/files", uploadedFile, { method: "POST", body: fileForm(file, purpose) });

/** A private link that works for 5 minutes, so ask for one on each click and never keep it. */
export const fileLink = async (fileId: string) =>
  (await authenticated(`/portal/files/${fileId}`, z.object({ url: z.url() }))).url;
