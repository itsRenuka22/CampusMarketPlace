import { useEffect, useState } from 'react';
import Navigation from '@/components/Navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Toaster } from '@/components/ui/toaster';
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'wouter';
import { apiService } from '@/services/api';
import { toast } from '@/hooks/use-toast';

export default function AdminSettings() {
  const { isAdmin, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  const [loading, setLoading] = useState(true);
  const [siteTitle, setSiteTitle] = useState('');
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [allowedDomains, setAllowedDomains] = useState('sjsu.edu,email.sjsu.edu');
  const [saving, setSaving] = useState(false);

  // Don't redirect until auth context finishes loading; otherwise users may be
  // bounced unintentionally on initial app load.
  useEffect(() => {
    if (!isLoading && !isAdmin) {
      setLocation('/dashboard');
    }
  }, [isAdmin, isLoading, setLocation]);

  const load = async () => {
    try {
      setLoading(true);
      const all = await apiService.getAllSettings();
      // map known keys
      const map: Record<string, any> = {};
      all.forEach((s: any) => { map[s.key] = s.value; });

      setSiteTitle(map['site.title'] || 'Campus Marketplace');
      const maintenance = map['site.maintenance'] || { enabled: false, message: '' };
      setMaintenanceEnabled(!!maintenance.enabled);
      setMaintenanceMessage(maintenance.message || '');
      const auth = map['auth.allowedDomains'] || ['sjsu.edu','email.sjsu.edu'];
      setAllowedDomains(Array.isArray(auth) ? auth.join(',') : String(auth));
    } catch (err) {
      console.error('Failed loading settings', err);
      toast({ title: 'Error', description: 'Failed to load settings' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      // Update a few keys
      await apiService.updateSetting('site.title', siteTitle);
      await apiService.updateSetting('site.maintenance', { enabled: maintenanceEnabled, message: maintenanceMessage });
      const domains = allowedDomains.split(',').map(s => s.trim()).filter(Boolean);
      await apiService.updateSetting('auth.allowedDomains', domains);

      toast({ title: 'Saved', description: 'Settings saved successfully.' });
      await load();
    } catch (err) {
      console.error('Save failed', err);
      toast({ title: 'Error', description: 'Failed to save settings', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <Toaster />
      <main className="pt-24 pb-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold">System Settings</h1>
              <p className="text-muted-foreground">Manage global platform settings</p>
            </div>
            <div>
              <Button onClick={handleSave} disabled={saving || loading}>{saving ? 'Saving...' : 'Save Changes'}</Button>
            </div>
          </div>

          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Platform</CardTitle>
              <CardDescription>Basic site-wide settings</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="siteTitle">Site Title</Label>
                  <Input id="siteTitle" value={siteTitle} onChange={(e) => setSiteTitle(e.target.value)} />
                </div>

                <div>
                  <Label htmlFor="maintenanceMessage">Maintenance Message</Label>
                  <Textarea id="maintenanceMessage" value={maintenanceMessage} onChange={(e) => setMaintenanceMessage(e.target.value)} rows={3} />
                </div>

                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={maintenanceEnabled} onChange={(e) => setMaintenanceEnabled(e.target.checked)} />
                    <span className="text-sm">Maintenance Mode</span>
                  </label>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Authentication</CardTitle>
              <CardDescription>Signup and domain restrictions</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="allowedDomains">Allowed Email Domains (comma separated)</Label>
                  <Input id="allowedDomains" value={allowedDomains} onChange={(e) => setAllowedDomains(e.target.value)} />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

