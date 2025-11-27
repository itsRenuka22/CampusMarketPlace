import { useState, useEffect } from "react";
import { fetchReports, performModerationAction } from "../services/moderationApi";

export const useModeration = () => {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadReports = async () => {
      setLoading(true);
      const data = await fetchReports();
      setReports(data);
      setLoading(false);
    };

    loadReports();
  }, []);

  const handleAction = async (reportId: number, action: string, notes: string) => {
    await performModerationAction(reportId, action, notes);
    setReports((prev) => prev.filter((report) => report.id !== reportId));
  };

  const refresh = async () => {
    setLoading(true);
    try {
      const data = await fetchReports();
      setReports(data);
    } finally {
      setLoading(false);
    }
  };

  return { reports, loading, handleAction, refresh };
};