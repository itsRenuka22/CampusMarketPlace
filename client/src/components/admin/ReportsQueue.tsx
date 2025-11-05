import React from "react";

import { useEffect, useState } from "react";
import { getListingById, deleteListingAsAdmin } from "../../services/moderationApi";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../hooks/use-toast";

interface ReportsQueueProps {
  reports: Array<any>;
  onSelectReport: (reportId: number) => void;
  onRefresh?: () => Promise<void>;
}

const ReportsQueue: React.FC<ReportsQueueProps> = ({ reports, onSelectReport, onRefresh }) => {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const [expanded, setExpanded] = useState<Record<number, any>>({});
  const [deleting, setDeleting] = useState<Record<number, boolean>>({});

  // Fetch listing details for displayed reports (cached in `expanded` map)
  useEffect(() => {
    const loadDetails = async () => {
      const toLoad = reports.filter((r: any) => r.listingId && !expanded[r.id]);
      for (const report of toLoad) {
        try {
          const listing = await getListingById(report.listingId);
          setExpanded((prev) => ({ ...prev, [report.id]: listing }));
        } catch (err) {
          // ignore individual listing fetch errors but keep console info
          console.warn(`Failed to load listing ${report.listingId}:`, err);
        }
      }
    };

    if (reports && reports.length) loadDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports]);

  const handleDelete = async (report: any) => {
    if (!isAdmin) {
      toast({ title: "Forbidden", description: "You do not have permission to delete posts.", open: true });
      return;
    }

    const ok = window.confirm("Are you sure you want to delete this post? This action is permanent.");
    if (!ok) return;

    setDeleting((s) => ({ ...s, [report.id]: true }));
    try {
      await deleteListingAsAdmin(report.listingId);
      toast({ title: "✅ Post deleted successfully.", open: true });
      // refresh parent list if provided
      if (onRefresh) await onRefresh();
    } catch (err: any) {
      console.error('Delete failed', err);
      const status = err?.response?.status;
      if (status === 403) {
        toast({ title: "Permission denied", description: "You are not authorized to delete this post.", open: true });
      } else if (status === 404) {
        toast({ title: "Not found", description: "The post was not found (already removed).", open: true });
      } else if (!err?.response) {
        // network error (no response)
        toast({ title: "Network error", description: "Unable to connect to the server. Please try again.", open: true });
      } else {
        toast({ title: "Error", description: "An error occurred while deleting the post. Please try again later.", open: true });
      }
    } finally {
      setDeleting((s) => ({ ...s, [report.id]: false }));
    }
  };

  return (
    <div>
      <h2>Reports Queue</h2>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', padding: 8 }}>Title</th>
            <th style={{ textAlign: 'left', padding: 8 }}>Author</th>
            <th style={{ textAlign: 'left', padding: 8 }}>Reason</th>
            <th style={{ textAlign: 'left', padding: 8 }}>Date</th>
            <th style={{ textAlign: 'left', padding: 8 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {reports.map((report) => {
            const listing = expanded[report.id];
            return (
              <tr key={report.id} style={{ borderTop: '1px solid #eee' }}>
                <td style={{ padding: 8 }}>{listing ? listing.title : `Listing ${report.listingId}`}</td>
                <td style={{ padding: 8 }}>{listing ? (listing.seller?.fullName || listing.seller?.email || listing.sellerId) : report.userId}</td>
                <td style={{ padding: 8 }}>{report.reason}</td>
                <td style={{ padding: 8 }}>{new Date(report.createdAt).toLocaleString()}</td>
                <td style={{ padding: 8 }}>
                  <button onClick={() => onSelectReport(report.id)}>View</button>
                  {isAdmin && (
                    <button
                      onClick={() => handleDelete(report)}
                      style={{ marginLeft: 8, background: 'red', color: 'white' }}
                      disabled={!!deleting[report.id]}
                    >
                      {deleting[report.id] ? 'Deleting...' : 'Delete Post'}
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default ReportsQueue;