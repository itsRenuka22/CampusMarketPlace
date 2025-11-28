import { useState, cloneElement, isValidElement } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertTriangle, Flag } from "lucide-react";
import { apiService, Report } from "@/services/api";
import { toast } from "@/hooks/use-toast";

interface ReportFormProps {
  listingId: string;
  listingTitle: string;
  trigger?: React.ReactNode;
}

export default function ReportForm({ listingId, listingTitle, trigger }: ReportFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    reason: '' as Report['reason'] | '',
    notes: '',
    evidenceUrl: ''
  });

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      // Reset form when dialog closes
      setFormData({ reason: '', notes: '', evidenceUrl: '' });
    }
  };

  const reportReasons = [
    { value: 'SPAM', label: 'Spam' },
    { value: 'FRAUD', label: 'Fraud' },
    { value: 'INAPPROPRIATE_CONTENT', label: 'Inappropriate Content' },
    { value: 'OTHER', label: 'Other' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.reason) {
      toast({
        title: "Error",
        description: "Please select a reason for reporting.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    
    try {
      await apiService.submitReport(listingId, {
        reason: formData.reason,
        notes: formData.notes || undefined,
        evidenceUrl: formData.evidenceUrl || undefined
      });

      toast({
        title: "Report Submitted",
        description: "Your report has been submitted successfully. We'll review it shortly.",
      });

      // Reset form and close dialog
      setFormData({ reason: '', notes: '', evidenceUrl: '' });
      setIsOpen(false);
    } catch (error) {
      console.error('Error submitting report:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleButtonClick = () => {
    console.log('Report button clicked, opening dialog');
    setIsOpen(true);
  };

  return (
    <>
      {trigger && isValidElement(trigger) ? (
        cloneElement(trigger as React.ReactElement, {
          onClick: (e: React.MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();
            handleButtonClick();
          }
        })
      ) : trigger ? (
        <div 
          onClick={handleButtonClick}
          style={{ cursor: 'pointer', display: 'inline-block' }}
        >
          {trigger}
        </div>
      ) : (
        <Button 
          variant="outline" 
          size="sm" 
          className="text-red-600 hover:text-red-700 hover:bg-red-50"
          onClick={handleButtonClick}
        >
          <Flag className="w-4 h-4 mr-2" />
          Report
        </Button>
      )}
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            Report Listing
          </DialogTitle>
          <DialogDescription>
            Report "{listingTitle}" for policy violations or inappropriate content.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="reason">Reason for Report *</Label>
            <Select value={formData.reason} onValueChange={(value) => handleInputChange('reason', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                {reportReasons.map((reason) => (
                  <SelectItem key={reason.value} value={reason.value}>
                    {reason.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Additional Details</Label>
            <Textarea
              id="notes"
              placeholder="Please provide any additional details about the issue..."
              value={formData.notes}
              onChange={(e) => handleInputChange('notes', e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="evidenceUrl">Evidence URL (Optional)</Label>
            <Input
              id="evidenceUrl"
              type="url"
              placeholder="https://example.com/evidence"
              value={formData.evidenceUrl}
              onChange={(e) => handleInputChange('evidenceUrl', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              If you have screenshots or other evidence, you can provide a link here.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !formData.reason}
              className="bg-red-600 hover:bg-red-700"
            >
              {isSubmitting ? "Submitting..." : "Submit Report"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
    </>
  );
}