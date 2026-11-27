import { getDashboardAnalytics } from "../services/analytics.js";
import { getWorkspaceReport } from "../services/reports.js";

export const dashboardAnalytics = async (req, res, next) => {
  try {
    const data = await getDashboardAnalytics(req.user.id, { from: req.query.from, to: req.query.to });
    return res.json({ success: true, data });
  } catch (error) { return next(error); }
};

export const workspaceReport = async (req, res, next) => {
  try {
    const data = await getWorkspaceReport(req.user.id, req.params.reportType, req.query);
    return res.json({ success: true, data });
  } catch (error) { return next(error); }
};
