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
import { apiService, Report } from "@/services/api";
import { toast } from "@/hooks/use-toast";
import { Toaster } from "@/components/ui/toaster";

export default function AdminReports() {
  const { user, isAdmin } = useAuth();
  const [, setLocation] = useLocation();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("ALL");
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'dismiss' | 'resolve'>('dismiss');
  const [adminNotes, setAdminNotes] = useState('');

  // Redirect non-admin users
  if (!isAdmin) {
    setLocation("/dashboard");
    return null;
  }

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
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [filter]);

  const handleReportAction = async () => {
    if (!selectedReport) return;

    try {
      if (actionType === 'dismiss') {
        await apiService.dismissReport(selectedReport.id);
        toast({
          title: "Report Dismissed",
          description: "The report has been dismissed successfully.",
        });
      } else {
        await apiService.resolveReport(selectedReport.id);
        toast({
          title: "Report Resolved",
          description: "The report has been resolved successfully.",
        });
      }

      setActionDialogOpen(false);
      setSelectedReport(null);
      setAdminNotes('');
      loadReports(); // Refresh the list
    } catch (error) {
      console.error('Error processing report:', error);
      toast({
        title: "Error",
        description: "Failed to process report. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'OPEN':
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
            <Button variant="default" className="bg-blue-600 hover:bg-blue-700">
              <AlertTriangle className="w-4 h-4 mr-2" />
              Reports
            </Button>
            <Button variant="outline">
              <FileText className="w-4 h-4 mr-2" />
              Audit Logs
            </Button>
            <Button variant="destructive" className="ml-auto">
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

          {/* Reports List */}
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
                            {report.status === 'OPEN' && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedReport(report);
                                    setActionType('dismiss');
                                    setActionDialogOpen(true);
                                  }}
                                >
                                  Dismiss
                                </Button>
                                <Button
                                  variant="default"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedReport(report);
                                    setActionType('resolve');
                                    setActionDialogOpen(true);
                                  }}
                                >
                                  Resolve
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
    </div>
  );
}