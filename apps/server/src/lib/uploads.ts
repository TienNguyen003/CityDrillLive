import multer from "multer";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { config } from "../config.js";

const ALLOWED = new Map<string, string>([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/webp", ".webp"],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadsDir),
  filename: (_req, file, cb) => {
    const ext = ALLOWED.get(file.mimetype) ?? ".bin";
    cb(null, `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}${ext}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      cb(new Error("Chỉ chấp nhận ảnh PNG, JPEG hoặc WebP."));
      return;
    }
    cb(null, true);
  },
});

export const publicUrlFor = (file: Express.Multer.File): string =>
  `/uploads/${path.basename(file.filename)}`;
