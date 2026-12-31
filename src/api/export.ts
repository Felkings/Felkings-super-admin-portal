import { z } from "zod";
import { authenticated } from "@/auth";
import { ApiError } from "./client";
import { withParams } from "./paged";

export type ExportFormat = "csv" | "pdf";

/** Saves a list as a file, with the filters on screen. A plain link couldn't send the login. */
export async function download(path: string, filters: object, format: ExportFormat, name: string) {
  const file = await authenticated(withParams(path, { ...filters, format }), z.instanceof(Blob), {
    file: true,
  });
  // A list that can't be exported answers with its normal reply. Don't save that as a file.
  if (file.type.includes("json")) {
    throw new ApiError(
      200,
      "not_exported",
      `The server can't make a ${format.toUpperCase()} of this yet.`,
    );
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
