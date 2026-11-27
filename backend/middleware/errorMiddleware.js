const errorMiddleware = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.code === 11000 ? 409 : err.statusCode || err.response?.status || (["ValidationError", "CastError", "SyntaxError"].includes(err.name) ? 400 : 500);
    if (statusCode >= 500) console.error(JSON.stringify({ level: "error", requestId: req.requestId, message: err.message, path: req.originalUrl }));

    return res.status(statusCode).json({
        success: false,
        requestId: req.requestId,
        message:
            statusCode >= 500
                ? "An internal server error occurred"
                : err.code === 11000
                    ? "A record with these details already exists"
                    : err.response?.data?.error?.message || err.message
    });
};

export default errorMiddleware;
