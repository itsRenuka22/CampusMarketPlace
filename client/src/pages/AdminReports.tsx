import { useState, useEffect } from "react";
import Navigation from "@/components/Navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Shield, AlertTriangle, CheckCircle, Clock, FileText, Plus, Filter } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "wouter";
import { apiService, Report, ModerationAction, Listing, User } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";
import { Input } from "@/components/ui/input";

export default function AdminReports() {
  const { user, isAdmin, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("ALL");
  const [view, setView] = useState<'reports' | 'audit'>('reports');
  const [auditActions, setAuditActions] = useState<ModerationAction[]>([]);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'resolve' | 'remove'>('resolve');
  const [adminNotes, setAdminNotes] = useState('');
  const [processingReportId, setProcessingReportId] = useState<number | null>(null);
  // Submit report dialog state
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [submitListingId, setSubmitListingId] = useState('');
  const [submitReason, setSubmitReason] = useState<'SPAM' | 'FRAUD' | 'INAPPROPRIATE_CONTENT' | 'OTHER' | ''>('');
  const [submitNotes, setSubmitNotes] = useState('');
  const [submitEvidenceUrl, setSubmitEvidenceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Store listing and user details for reports
  const [reportDetails, setReportDetails] = useState<Record<number, { listing?: Listing; reporter?: User }>>({});

  // Redirect non-admin users (wait for auth to finish loading first)
  useEffect(() => {
    if (!isLoading && !isAdmin) {
      setLocation('/dashboard');
    }
  }, [isAdmin, isLoading, setLocation]);

  const loadReports = async () => {
    let mounted = true;
    setLoading(true);
    try {
      const status = filter === "ALL" ? undefined : filter;
      // try once, with a single retry on transient failure
      try {
  const reportsData = await apiService.getAllReports(status);
  if (mounted) setReports((reportsData || []).slice().sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      } catch (err) {
        // retry once after small delay
        await new Promise((r) => setTimeout(r, 300));
  const reportsData = await apiService.getAllReports(status);
  if (mounted) setReports((reportsData || []).slice().sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      }
    } catch (error: any) {
      console.error('Error loading reports:', error);
      toast({ title: "Error", description: error?.message || 'Failed to load reports. Please try again.' });
      if (mounted) setReports([]);
    } finally {
      if (mounted) setLoading(false);
    }
    return () => { mounted = false; };
  };

  const loadAuditActions = async () => {
    let mounted = true;
    try {
      const actions = await apiService.getModerationActions();
      if (mounted) setAuditActions(actions || []);
    } catch (error: any) {
      console.error('Error loading audit actions:', error);
      toast({ title: 'Error', description: error?.message || 'Failed to load audit logs.' });
    }
    return () => { mounted = false; };
  };

  useEffect(() => {
    // Only load reports when auth is resolved and user is admin
    if (!isLoading && isAdmin) {
      loadReports();
    }
    // when filter changes and user is admin, reload
  }, [filter, isAdmin, isLoading]);

  useEffect(() => {
    if (!isLoading && isAdmin && view === 'audit') {
      loadAuditActions();
    }
  }, [view, isAdmin, isLoading]);

  // Fetch listing and user details for reports
  useEffect(() => {
    const loadReportDetails = async () => {
      if (!reports || reports.length === 0) return;

      const details: Record<number, { listing?: Listing; reporter?: User }> = {};
      
      // Fetch details for all reports in parallel
      const promises = reports.map(async (report) => {
        const reportDetail: { listing?: Listing; reporter?: User } = {};
        
        // Fetch listing details
        if (report.listingId) {
          try {
            const listing = await apiService.getListingById(String(report.listingId));
            reportDetail.listing = listing;
          } catch (err) {
            console.warn(`Failed to load listing ${report.listingId}:`, err);
          }
        }
        
        // Fetch reporter details
        if (report.userId) {
          try {
            const reporter = await apiService.getUserById(String(report.userId));
            reportDetail.reporter = reporter;
          } catch (err) {
            console.warn(`Failed to load user ${report.userId}:`, err);
          }
        }
        
        return { reportId: report.id, detail: reportDetail };
      });

      const results = await Promise.all(promises);
      results.forEach(({ reportId, detail }) => {
        details[reportId] = detail;
      });

      setReportDetails(details);
    };

    if (!isLoading && isAdmin && reports.length > 0) {
      loadReportDetails();
    }
  }, [reports, isAdmin, isLoading]);

  const handleReportAction = async () => {
    if (!selectedReport) return;

    let reportId = selectedReport.id as number;
    setProcessingReportId(reportId);

    try {
      if (actionType === 'resolve') {
        await apiService.resolveReport(reportId);
        toast({ title: "Report Resolved", description: "The report has been resolved successfully." });
      } else if (actionType === 'remove') {
        // call the generic moderation action endpoint for REMOVE_POSTING
        // include listingId explicitly to avoid ambiguity between UUID/string/long ids
        await apiService.performModerationAction({ reportId, action: 'REMOVE_POSTING', notes: adminNotes || '', listingId: selectedReport?.listingId });
        toast({ title: 'Listing removed successfully.', description: 'The listing associated with this report has been removed.' });
      }

      setActionDialogOpen(false);
      setSelectedReport(null);
      setAdminNotes('');
      await loadReports(); // Refresh the list
    } catch (error: any) {
        console.error('Error processing report:', error);
        const status = error?.status || error?.response?.status;
        let msg = 'Failed to process report. Please try again.';
        if (status === 400) msg = 'Invalid request. Please check the listing ID.';
        else if (status === 403) msg = 'Permission denied. Admin access required.';
        else if (status === 500 || !status) msg = 'Server error while performing moderation action.';
        toast({ title: 'Error', description: msg, variant: 'destructive' });
    } finally {
      setProcessingReportId(null);
      setActionDialogOpen(false);
    }
  };

  const getStatusBadge = (status: string) => {
    // custom colored status tags for clearer visual indicators
    const base = 'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium';
    switch (status) {
      case 'OPEN':
      case 'PENDING':
        return <span className={`${base} bg-red-100 text-red-800`}>Open</span>;
      case 'UNDER_REVIEW':
        return <span className={`${base} bg-yellow-100 text-yellow-800`}>Under Review</span>;
      case 'RESOLVED':
        return <span className={`${base} bg-green-100 text-green-800`}>Resolved</span>;
      default:
        return <span className={`${base} bg-gray-100 text-gray-800`}>{status}</span>;
    }
  };

  const getReasonBadge = (reason: string) => {
    const colors = {
      'SPAM': 'bg-yellow-100 text-yellow-800',
      'FRAUD': 'bg-red-100 text-red-800',
      'INAPPROPRIATE_CONTENT': 'bg-orange-100 text-orange-800',
      'OTHER': 'bg-gray-100 text-gray-800'
    };
    
    const label = reason ? String(reason).replace(/_/g, ' ') : 'UNKNOWN';
    const cls = reason ? (colors[reason as keyof typeof colors] || 'bg-gray-100 text-gray-800') : 'bg-gray-100 text-gray-800';
    return (
      <Badge className={cls}>
        {label}
      </Badge>
    );
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Unknown date';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return 'Invalid date';
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <Toaster />
      
      <main className="pt-24 pb-12">
        <div className="max-w-7xl 2xl:max-w-8xl 3xl:max-w-9xl 4xl:max-w-10xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <Shield className="w-8 h-8 text-primary" />
              <div>
                <h1 className="text-3xl font-bold">Admin Dashboard</h1>
                <p className="text-muted-foreground">Reports & Moderation System</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Admin User</span>
              <div className="text-right">
                <p className="font-medium">{user?.fullName || 'Administrator'}</p>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mb-6">
            <Button
              variant={view === 'reports' ? 'default' : 'outline'}
              onClick={() => setView('reports')}
            >
              <AlertTriangle className="w-4 h-4 mr-2" />
              Reports
            </Button>
            <Button
              variant={view === 'audit' ? 'default' : 'outline'}
              onClick={() => setView('audit')}
            >
              <FileText className="w-4 h-4 mr-2" />
              Audit Logs
            </Button>
            <Button variant="destructive" className="ml-auto" onClick={() => setSubmitDialogOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Submit Report
            </Button>
          </div>

          {/* Filter Section */}
          <Card className="mb-6">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <Filter className="w-5 h-5 text-muted-foreground" />
                <div className="flex items-center gap-2">
                  <Button
                    variant={filter === "ALL" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilter("ALL")}
                  >
                    All Reports
                  </Button>
                  <Button
                    variant={filter === "OPEN" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilter("OPEN")}
                  >
                    Open
                  </Button>
                  <Button
                    variant={filter === "RESOLVED" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilter("RESOLVED")}
                  >
                    Resolved
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Reports List or Audit Logs */}
          {view === 'reports' ? (
            <Card>
            <CardHeader>
              <CardTitle>Reports</CardTitle>
              <CardDescription>
                {loading ? "Loading reports..." : `${reports.length} report(s) found`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4 animate-spin" />
                    <p className="text-muted-foreground">Loading reports...</p>
                  </div>
                </div>
              ) : reports.length === 0 ? (
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No reports found</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {reports.map((report) => {
                    const details = reportDetails[report.id];
                    const listingName = details?.listing?.title || `Listing ${report.listingId}`;
                    const reporterName = details?.reporter?.fullName || details?.reporter?.email || `User ${report.userId}`;
                    
                    return (
                    <Card key={report.id} className="border-l-4 border-l-red-500 transition-opacity duration-200 ease-in-out">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              {getStatusBadge(report.status)}
                              {getReasonBadge(report.reason)}
                              <span className="text-sm text-muted-foreground">
                                {formatDate(report.createdAt)}
                              </span>
                            </div>
                            <div className="space-y-1">
                              <p className="font-medium">Listing: {listingName}</p>
                              <p className="text-sm text-muted-foreground">Reported by: {reporterName}</p>
                              {report.notes && (
                                <p className="text-sm">{report.notes}</p>
                              )}
                              {report.listingId ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      // validate the listing exists before opening
                                      await apiService.getListingById(String(report.listingId));
                                      const url = `${window.location.origin}/listing/${report.listingId}`;
                                      // open in new tab
                                      window.open(url, '_blank', 'noopener');
                                      // optional audit log (console for now)
                                      console.info(`Admin viewed evidence for report ${report.id}, listing ${report.listingId}`);
                                    } catch (err: any) {
                                      // If the backend returned a 404 or the fetch failed, inform the admin
                                      const status = err?.status || err?.response?.status;
                                      if (status === 404) {
                                        toast({ title: 'This listing is no longer available.', open: true });
                                      } else {
                                        console.error('Failed to open listing for evidence', err);
                                        toast({ title: 'Unable to open listing', description: 'Please try again later.', open: true });
                                      }
                                    }
                                  }}
                                  className="text-sm text-blue-600 hover:underline inline-block evidence-link"
                                  style={{ cursor: 'pointer', zIndex: 30, position: 'relative', background: 'transparent', border: 'none', padding: 0 }}
                                >
                                  View Evidence
                                </button>
                              ) : report.evidenceUrl && /^https?:\/\//i.test(report.evidenceUrl) ? (
                                <a
                                  href={report.evidenceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-sm text-blue-600 hover:underline inline-block evidence-link"
                                  style={{ cursor: 'pointer', zIndex: 30, position: 'relative' }}
                                >
                                  View Evidence
                                </a>
                              ) : null}
                            </div>
                          </div>
                          <div className="flex gap-2 flex-wrap items-center" style={{ minWidth: 180 }}>
                            {(report.status === 'OPEN' || report.status === 'PENDING') && (
                              <>
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedReport(report);
                                    setActionType('resolve');
                                    setActionDialogOpen(true);
                                  }}
                                  disabled={processingReportId === report.id}
                                >
                                  {processingReportId === report.id ? 'Processing...' : 'Resolve'}
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedReport(report);
                                    setActionType('remove');
                                    setActionDialogOpen(true);
                                  }}
                                  disabled={processingReportId === report.id}
                                >
                                  {processingReportId === report.id ? 'Processing...' : 'Remove Posting'}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Audit Logs</CardTitle>
                <CardDescription>
                  {`${auditActions.length} action(s) found`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {auditActions.length === 0 ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <p className="text-muted-foreground">No audit logs found</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {auditActions.map((a) => (
                      <Card key={a.id} className="p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">{a.action}</p>
                            <p className="text-xs text-muted-foreground">By Admin: {a.adminId}</p>
                            {a.reportId && <p className="text-xs">Report ID: {a.reportId}</p>}
                            {a.listingId && <p className="text-xs">Listing ID: {a.listingId}</p>}
                            {a.notes && <p className="text-sm mt-1">{a.notes}</p>}
                          </div>
                          <div className="text-xs text-muted-foreground">{formatDate(a.createdAt)}</div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Action Dialog */}
      <Dialog open={actionDialogOpen} onOpenChange={setActionDialogOpen}>
        <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {actionType === 'resolve' ? 'Resolve Report' : 'Remove Posting'}
              </DialogTitle>
              <DialogDescription>
                {actionType === 'resolve' ? 'Are you sure you want to resolve this report? This will mark it as completed.'
                  : 'Are you sure you want to remove the associated listing? This will mark the listing as deleted.'
                }
              </DialogDescription>
            </DialogHeader>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="adminNotes">Admin Notes (Optional)</Label>
              <Textarea
                id="adminNotes"
                placeholder="Add any notes about this action..."
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                rows={3}
              />
            </div>
            
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setActionDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant={actionType === 'remove' ? 'destructive' : 'default'}
                onClick={handleReportAction}
                disabled={processingReportId === selectedReport?.id}
              >
                {processingReportId === selectedReport?.id ? 'Processing...' : (actionType === 'resolve' ? 'Resolve' : 'Remove Posting')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Submit Report Dialog */}
      <Dialog open={submitDialogOpen} onOpenChange={setSubmitDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Report</DialogTitle>
            <DialogDescription>
              Create a new report for a listing. Listing ID and reason are required.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="listingId">Listing ID</Label>
              <Input
                id="listingId"
                placeholder="e.g. 12345"
                value={submitListingId}
                onChange={(e) => setSubmitListingId(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="reason">Reason</Label>
              <Select value={submitReason} onValueChange={(v) => setSubmitReason(v as any)}>
                <SelectTrigger id="reason">
                  <SelectValue placeholder="Select reason" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SPAM">SPAM</SelectItem>
                  <SelectItem value="FRAUD">FRAUD</SelectItem>
                  <SelectItem value="INAPPROPRIATE_CONTENT">INAPPROPRIATE_CONTENT</SelectItem>
                  <SelectItem value="OTHER">OTHER</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea id="notes" value={submitNotes} onChange={(e) => setSubmitNotes(e.target.value)} rows={4} />
            </div>

            <div>
              <Label htmlFor="evidence">Evidence URL (optional)</Label>
              <Input id="evidence" placeholder="https://example.com/image.jpg" value={submitEvidenceUrl} onChange={(e) => setSubmitEvidenceUrl(e.target.value)} />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSubmitDialogOpen(false)}>Cancel</Button>
              <Button
                onClick={async () => {
                  // Validate
                  if (!submitListingId.trim()) {
                    toast({ title: 'Validation', description: 'Listing ID is required' });
                    return;
                  }
                  if (!submitReason) {
                    toast({ title: 'Validation', description: 'Reason is required' });
                    return;
                  }
                  // Validate evidence URL if present
                  if (submitEvidenceUrl && submitEvidenceUrl.trim()) {
                    try {
                      const parsed = new URL(submitEvidenceUrl.trim());
                      if (!['http:', 'https:'].includes(parsed.protocol)) {
                        toast({ title: 'Validation', description: 'Evidence URL must use http or https' });
                        return;
                      }
                    } catch (e) {
                      toast({ title: 'Validation', description: 'Evidence URL is not a valid URL' });
                      return;
                    }
                  }

                  setSubmitting(true);
                  try {
                    await apiService.submitReport(submitListingId.trim(), {
                      reason: submitReason as any,
                      notes: submitNotes || undefined,
                      evidenceUrl: submitEvidenceUrl || undefined,
                    });

                    toast({ title: 'Success', description: 'Report submitted successfully.' });
                    setSubmitDialogOpen(false);
                    setSubmitListingId('');
                    setSubmitReason('');
                    setSubmitNotes('');
                    setSubmitEvidenceUrl('');
                    // refresh reports
                    setFilter('ALL');
                    await loadReports();
                  } catch (err: any) {
                    console.error('Submit report failed', err);
                    const msg = err?.message || (err?.body?.message) || 'Failed to submit report';
                    toast({ title: 'Error', description: msg, variant: 'destructive' });
                  } finally {
                    setSubmitting(false);
                  }
                }}
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}