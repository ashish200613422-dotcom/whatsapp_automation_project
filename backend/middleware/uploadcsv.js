import multer from "multer";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: MAX_FILE_SIZE,
        files: 1
    },

    // Browsers on Windows often send CSV as "application/vnd.ms-excel",
    // so the file extension is checked instead of the MIME type.
    fileFilter: (req, file, cb) => {

        if (/\.csv$/i.test(file.originalname)) {
            return cb(null, true);
        }

        cb(new Error("Only .csv files are allowed"));
    }
});

// Wrapped so upload errors come back as clear JSON. Without this they would
// reach the global errorMiddleware and be reported as a generic 500.
export const uploadCsv = (req, res, next) => {

    upload.single("file")(req, res, (error) => {

        if (!error) {
            return next();
        }

        if (error.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({
                success: false,
                message: "File is too large. The maximum size is 5 MB"
            });
        }

        if (error.code === "LIMIT_UNEXPECTED_FILE") {
            return res.status(400).json({
                success: false,
                message: "Upload the CSV in a form field named \"file\""
            });
        }

        return res.status(400).json({
            success: false,
            message: error.message
        });
    });
};