import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getConfig } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export async function saveProductImage({ buffer, extension, mimeType, folder = "products" }) {
  const config = getConfig();
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "");
  const fileKey = `${safeFolder}/${crypto.randomUUID()}${extension}`;

  if (config.upload.driver === "s3") {
    if (!config.upload.s3.bucket || !config.upload.s3.publicBaseUrl) {
      throw AppError.serviceUnavailable(
        "Cloud S3 storage is selected but S3_BUCKET / S3_PUBLIC_BASE_URL are not configured",
        "STORAGE_NOT_CONFIGURED"
      );
    }
    throw AppError.serviceUnavailable(
      "S3 upload adapter requires @aws-sdk/client-s3 installation; use UPLOAD_DRIVER=local in development",
      "S3_ADAPTER_UNAVAILABLE"
    );
  }

  const targetPath = path.join(config.upload.dir, fileKey);
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, buffer);

  const baseUrl = config.appUrl.replace(/\/$/, "");
  return {
    storageProvider: "local",
    storageKey: fileKey,
    mimeType,
    url: `${baseUrl}/uploads/${fileKey}`,
  };
}

export async function deleteStoredFile({ storageProvider, storageKey }) {
  if (storageProvider !== "local" || !storageKey) {
    return;
  }
  const config = getConfig();
  const resolved = path.resolve(config.upload.dir, storageKey);
  const uploadRoot = path.resolve(config.upload.dir);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    return;
  }
  await fs.unlink(resolved).catch(() => {});
}
