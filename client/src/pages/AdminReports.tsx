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
import { apiService, Report, ModerationAction } from "@/services/api";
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
  const [actionType, setActionType] = useState<'dismiss' | 'resolve'>('dismiss');
  const [adminNotes, setAdminNotes] = useState('');
  const [processingReportId, setProcessingReportId] = useState<number | null>(null);
  // Submit report dialog state
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [submitListingId, setSubmitListingId] = useState('');
  const [submitReason, setSubmitReason] = useState<'SPAM' | 'FRAUD' | 'INAPPROPRIATE_CONTENT' | 'OTHER' | ''>('');
  const [submitNotes, setSubmitNotes] = useState('');
  const [submitEvidenceUrl, setSubmitEvidenceUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Redirect non-admin users (wait for auth to finish loading first)
  useEffect(() => {
    if (!isLoading && !isAdmin) {
      setLocation('/dashboard');
    }
  }, [isAdmin, isLoading, setLocation]);

  const loadReports = async () => {
    try {
      setLoading(true);
      const status = filter === "ALL" ? undefined : filter;
      const reportsData = await apiService.getAllReports(status);
      setReports(reportsData);
    } catch (error) {
      console.error('Error loading reports:', error);
      toast({
        title: "Error",
        description: "Failed to load reports. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadAuditActions = async () => {
    try {
      const actions = await apiService.getModerationActions();
      setAuditActions(actions || []);
    } catch (error) {
      console.error('Error loading audit actions:', error);
      toast({ title: 'Error', description: 'Failed to load audit logs.' });
    }
  };

  useEffect(() => {
    loadReports();
  }, [filter]);

  useEffect(() => {
    if (view === 'audit') {
      loadAuditActions();
    }
  }, [view]);

  const handleReportAction = async () => {
    if (!selectedReport) return;

    let reportId = selectedReport.id as number;
    setProcessingReportId(reportId);

    try {
      if (actionType === 'dismiss') {
        await apiService.dismissReport(reportId);
        toast({
          title: "Report Dismissed",
          description: "The report has been dismissed successfully.",
        });
      } else {
        await apiService.resolveReport(reportId);
        toast({
          title: "Report Resolved",
          description: "The report has been resolved successfully.",
        });
      }

      setActionDialogOpen(false);
      setSelectedReport(null);
      setAdminNotes('');
      await loadReports(); // Refresh the list
    } catch (error) {
      console.error('Error processing report:', error);
      toast({
        title: "Error",
        description: "Failed to process report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setProcessingReportId(null);
      setActionDialogOpen(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'OPEN':
      case 'PENDING':
        return <Badge variant="destructive">Open</Badge>;
      case 'UNDER_REVIEW':
        return <Badge variant="secondary">Under Review</Badge>;
      case 'RESOLVED':
        return <Badge variant="default">Resolved</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getReasonBadge = (reason: string) => {
    const colors = {
      'SPAM': 'bg-yellow-100 text-yellow-800',
      'FRAUD': 'bg-red-100 text-red-800',
      'INAPPROPRIATE_CONTENT': 'bg-orange-100 text-orange-800',
      'OTHER': 'bg-gray-100 text-gray-800'
    };
    
    return (
      <Badge className={colors[reason as keyof typeof colors] || 'bg-gray-100 text-gray-800'}>
        {reason.replace('_', ' ')}
      </Badge>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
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
      
      <main className="pt-24 pb-12 px-4">
        <div className="max-w-7xl mx-auto">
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
                    variant={filter === "UNDER_REVIEW" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilter("UNDER_REVIEW")}
                  >
                    Under Review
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
                  {reports.map((report) => (
                    <Card key={report.id} className="border-l-4 border-l-red-500">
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
                              <p className="font-medium">Listing ID: {report.listingId}</p>
                              <p className="text-sm text-muted-foreground">Reported by User ID: {report.userId}</p>
                              {report.notes && (
                                <p className="text-sm">{report.notes}</p>
                              )}
                              {report.evidenceUrl && (
                                <a 
                                  href={report.evidenceUrl} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-sm text-blue-600 hover:underline"
                                >
                                  View Evidence
                                </a>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            {(report.status === 'OPEN' || report.status === 'PENDING') && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedReport(report);
                                    setActionType('dismiss');
                                    setActionDialogOpen(true);
                                  }}
                                  disabled={processingReportId === report.id}
                                >
                                  {processingReportId === report.id ? 'Processing...' : 'Dismiss'}
                                </Button>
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
                              </>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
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
              {actionType === 'dismiss' ? 'Dismiss Report' : 'Resolve Report'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'dismiss' 
                ? 'Are you sure you want to dismiss this report? This action cannot be undone.'
                : 'Are you sure you want to resolve this report? This will mark it as completed.'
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
                variant={actionType === 'dismiss' ? 'outline' : 'default'}
                onClick={handleReportAction}
              >
                {actionType === 'dismiss' ? 'Dismiss' : 'Resolve'}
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
                  } catch (err) {
                    console.error('Submit report failed', err);
                    toast({ title: 'Error', description: 'Failed to submit report', variant: 'destructive' });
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