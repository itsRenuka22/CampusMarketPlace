import axios from "axios";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:8080";

export const fetchReports = async () => {
  const response = await axios.get(`${API_BASE_URL}/api/admin/moderation/reports`);
  return response.data;
};

export const performModerationAction = async (reportId: number, action: string, notes: string) => {
  const response = await axios.post(`${API_BASE_URL}/api/admin/moderation/action`, {
    reportId,
    action,
    notes,
  });
  return response.data;
};

export const performSuspendAction = async (reportId: number, notes: string) => {
  return performModerationAction(reportId, "SUSPEND", notes);
};

export const performEscalateAction = async (reportId: number, notes: string) => {
  return performModerationAction(reportId, "ESCALATE", notes);
};

export const performCloseAction = async (reportId: number, notes: string) => {
  return performModerationAction(reportId, "CLOSE", notes);
};