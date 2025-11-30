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

