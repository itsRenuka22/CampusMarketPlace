import React from "react";

interface ReportsQueueProps {
  reports: Array<{
    id: number;
    reason: string;
    status: string;
  }>;
  onSelectReport: (reportId: number) => void;
}

const ReportsQueue: React.FC<ReportsQueueProps> = ({ reports, onSelectReport }) => {
  return (
    <div>
      <h2>Reports Queue</h2>
      <ul>
        {reports.map((report) => (
          <li key={report.id}>
            <span>{report.reason} - {report.status}</span>
            <button onClick={() => onSelectReport(report.id)}>View</button>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ReportsQueue;