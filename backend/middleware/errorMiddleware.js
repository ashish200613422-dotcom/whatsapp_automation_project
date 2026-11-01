const errorMiddleware = (err, req, res, next) => {
    console.error(err);

    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.response?.status || 500;

    return res.status(statusCode).json({
        success: false,
        message:
            statusCode >= 500
                ? "An internal server error occurred"
                : err.response?.data?.error?.message || err.message
    });
};

export default errorMiddleware;