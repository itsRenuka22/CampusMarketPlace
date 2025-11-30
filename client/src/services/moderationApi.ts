import axios from "axios";
import { getApiBaseUrl } from "@/lib/utils";

const API_BASE_URL = getApiBaseUrl().replace(/\/api$/, '');

export const fetchReports = async () => {
  const token = localStorage.getItem('authToken');
  const response = await axios.get(`${API_BASE_URL}/api/admin/moderation/reports`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return response.data;
};

export const performModerationAction = async (reportId: number, action: string, notes: string) => {
  const token = localStorage.getItem('authToken');
  const response = await axios.post(`${API_BASE_URL}/api/admin/moderation/action`, {
    reportId,
    action,
    notes,
  }, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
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

export const getListingById = async (listingId: string) => {
  const token = localStorage.getItem('authToken');
  const response = await axios.get(`${API_BASE_URL}/api/listings/${encodeURIComponent(listingId)}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return response.data;
};

export const deleteListingAsAdmin = async (listingId: string) => {
  // Admin deletion - requires auth on backend. Caller should ensure admin auth token is present.
  const token = localStorage.getItem('authToken');
  // Call the admin-specific endpoint which enforces admin permissions
  const response = await axios.delete(`${API_BASE_URL}/api/admin/listings/${encodeURIComponent(listingId)}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return response.data;
};