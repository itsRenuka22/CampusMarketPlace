import React from "react";
import { useModeration } from "../hooks/useModeration";
import ReportsQueue from "../components/admin/ReportsQueue";
import ReportDetail from "../components/admin/ReportDetail";
import ModerationActions from "../components/admin/ModerationActions";

const ModerationDashboard: React.FC = () => {
  const { reports, loading, handleAction, refresh } = useModeration();
  const [selectedReport, setSelectedReport] = React.useState<any | null>(null);

  if (loading) return <p>Loading...</p>;

  return (
    <div>
      <h1>Moderation Dashboard</h1>
      <ReportsQueue
        reports={reports}
        onSelectReport={(id) => setSelectedReport(reports.find((r) => r.id === id))}
        onRefresh={refresh}
      />
      {selectedReport && (
        <>
          <ReportDetail report={selectedReport} />
          <ModerationActions onAction={(action, notes) => handleAction(selectedReport.id, action, notes)} />
        </>
      )}
    </div>
  );
};

export default ModerationDashboard;