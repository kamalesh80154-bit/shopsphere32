import path from "node:path";
import multer from "multer";
import { getConfig } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const ALLOWED_MIME_TO_EXT = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export function detectImageSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function createImageUploadMiddleware() {
  let uploadInstance = null;

  function getUpload() {
    if (!uploadInstance) {
      const config = getConfig();
      uploadInstance = multer({
        storage: multer.memoryStorage(),
        limits: {
          fileSize: config.upload.maxSizeBytes,
          files: 5,
        },
        fileFilter: (_req, file, cb) => {
          const ext = path.extname(file.originalname || "").toLowerCase();
          if (!ALLOWED_MIME_TO_EXT.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
            return cb(
              AppError.badRequest(
                "Only JPEG, PNG, and WebP images are permitted",
                "INVALID_FILE_TYPE"
              )
            );
          }
          return cb(null, true);
        },
      });
    }
    return uploadInstance;
  }

  return {
    single: (fieldName) => (req, res, next) => getUpload().single(fieldName)(req, res, next),
  };
}

export function validateUploadedImageBuffer(file) {
  if (!file || !file.buffer) {
    throw AppError.badRequest("Image file is required", "FILE_REQUIRED");
  }
  const detectedMime = detectImageSignature(file.buffer);
  if (!detectedMime || !ALLOWED_MIME_TO_EXT.has(detectedMime)) {
    throw AppError.badRequest(
      "File content does not match an allowed image format (JPEG, PNG, WebP)",
      "INVALID_IMAGE_SIGNATURE"
    );
  }
  return {
    mimeType: detectedMime,
    extension: ALLOWED_MIME_TO_EXT.get(detectedMime),
  };
}
