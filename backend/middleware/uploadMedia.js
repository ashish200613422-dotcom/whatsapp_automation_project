import multer from "multer";

const MAX_MEDIA_SIZE = 16 * 1024 * 1024;
const MEDIA_TYPES = new Set([
  "image/jpeg", "image/png", "video/mp4", "video/3gpp",
  "audio/aac", "audio/amr", "audio/mpeg", "audio/mp4", "audio/ogg",
  "application/pdf", "text/plain", "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MEDIA_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => callback(null, MEDIA_TYPES.has(file.mimetype)),
});

export const uploadMedia = (req, res, next) => upload.single("file")(req, res, (error) => {
  if (!error) {
    if (!req.file) return res.status(400).json({ success: false, message: "Choose a supported image, video, audio, or document file" });
    return next();
  }
  if (error.code === "LIMIT_FILE_SIZE") return res.status(413).json({ success: false, message: "Media files must be 16 MB or smaller" });
  if (error.code === "LIMIT_UNEXPECTED_FILE") return res.status(400).json({ success: false, message: "Upload one media file in the file field" });
  return res.status(400).json({ success: false, message: error.message || "Unsupported media file" });
});
