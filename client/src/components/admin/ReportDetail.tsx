import React from "react";

interface ReportDetailProps {
  report: {
    id: number;
    listingId: number;
    userId: number;
    reason: string;
    notes: string;
    status: string;
  };
}

const ReportDetail: React.FC<ReportDetailProps> = ({ report }) => {
  return (
    <div>
      <h2>Report Details</h2>
      <p><strong>Reason:</strong> {report.reason}</p>
      <p><strong>Notes:</strong> {report.notes}</p>
      <p><strong>Status:</strong> {report.status}</p>
    </div>
  );
};

export default ReportDetail;