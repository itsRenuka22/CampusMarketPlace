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
  const [errors, setErrors] = useState<{ siteTitle?: string; allowedDomains?: string }>({});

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

  useEffect(() => {
    let mounted = true;
    const safeLoad = async () => {
      if (!isLoading && isAdmin) {
        try {
          await load();
        } catch (e) {
          console.error('Settings load failed', e);
        }
      }
    };

    safeLoad();
    return () => { mounted = false; };
  }, [isAdmin, isLoading]);

  const isValidDomain = (d: string) => {
    // basic domain validation: allow subdomains like email.sjsu.edu and multi-part tlds
    const re = /^[a-z0-9]+([.-][a-z0-9]+)*(\.[a-z]{2,})+$/i;
    return re.test(d);
  };

  const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

  const handleSave = async () => {
    setErrors({});

    // Client-side validation
    const newErrors: { siteTitle?: string; allowedDomains?: string } = {};
    if (!siteTitle || !siteTitle.trim()) {
      newErrors.siteTitle = 'Site title cannot be empty';
    }

    const domains = allowedDomains.split(',').map(s => s.trim()).filter(Boolean);
    if (domains.length === 0) {
      newErrors.allowedDomains = 'At least one allowed domain is required';
    } else {
      const invalid = domains.filter(d => !isValidDomain(d));
      if (invalid.length > 0) {
        newErrors.allowedDomains = `Invalid domain(s): ${invalid.join(', ')}`;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      // show friendly toast and stop
      toast({ title: 'Validation error', description: Object.values(newErrors).join('. '), variant: 'destructive' });
      return;
    }

    setSaving(true);

    // Use batch update to avoid partial saves
    const items = [
      { key: 'site.title', value: siteTitle },
      { key: 'site.maintenance', value: { enabled: maintenanceEnabled, message: maintenanceMessage } },
      { key: 'auth.allowedDomains', value: domains },
    ];

    const maxAttempts = 2;
    let attempt = 0;
    let lastErr: any = null;

    while (attempt < maxAttempts) {
      attempt += 1;
      try {
  await apiService.batchUpdateSettings(items);
  toast({ title: 'Settings saved', description: 'Settings saved successfully.' });
        await load();
        lastErr = null;
        break;
      } catch (err: any) {
        lastErr = err;
        console.error(`Save attempt ${attempt} failed`, err);

        // Determine if we should retry: network errors (no status) or 5xx
        const status = err?.status;
        const isNetwork = !status;
        const isServerError = status >= 500;

        if (attempt < maxAttempts && (isNetwork || isServerError)) {
          // small backoff before retrying
          await sleep(500 * attempt);
          continue;
        }

        // final failure: map to the requested user-friendly messages
        let message = 'Server error. Please try again later.';
        if (status === 400) {
          message = 'Invalid input. Please review your entries.';
        } else if (status === 403) {
          message = 'Permission denied.';
        } else if (!status) {
          // network/fetch failure — treat as server error per requirements
          message = 'Server error. Please try again later.';
        }

        // Log full error details for debugging (do not expose stack to users)
        console.error('Settings save failed (final):', err);

        // Show the user-friendly message
        toast({ title: 'Error', description: message, variant: 'destructive' });
      }
    }

    setSaving(false);
    if (lastErr) {
      // Keep the form state so the admin doesn't lose their changes
      setErrors((e) => ({ ...e }));
      return;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <Toaster />
      <main className="pt-24 pb-12">
        <div className="max-w-4xl 2xl:max-w-5xl 3xl:max-w-6xl 4xl:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
                  {errors.siteTitle && <p className="text-sm text-destructive mt-1">{errors.siteTitle}</p>}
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
                  {errors.allowedDomains && <p className="text-sm text-destructive mt-1">{errors.allowedDomains}</p>}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

