import { Router } from "express";
import { requireAdmin, requireRole } from "../lib/auth.js";
import { publicUrlFor, upload } from "../lib/uploads.js";
import { asyncHandler, badRequest } from "../lib/http.js";

const router = Router();

router.post(
  "/",
  requireAdmin,
  requireRole("owner", "operator"),
  upload.single("file"),
  asyncHandler((req, res) => {
    if (!req.file) throw badRequest("Chưa chọn tệp ảnh.");
    res.json({ url: publicUrlFor(req.file), size: req.file.size, mime: req.file.mimetype });
  }),
);

export const uploadsRouter = router;
