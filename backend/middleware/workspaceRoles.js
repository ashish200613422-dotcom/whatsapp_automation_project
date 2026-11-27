export const requireWorkspaceRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: "Your workspace role cannot perform this action" });
  }
  return next();
};
