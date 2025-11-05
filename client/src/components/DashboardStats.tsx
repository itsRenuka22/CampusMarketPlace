import React from 'react';
import { useQuery } from '@tanstack/react-query';
import apiService from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';

function NumberFmt({ value }: { value?: number | null }) {
  const [flash, setFlash] = React.useState(false);
  const prev = React.useRef<number | undefined>();

  React.useEffect(() => {
    if (prev.current !== undefined && value !== prev.current) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 600);
      return () => clearTimeout(t);
    }
    // only set prev.current when value is a number (avoid assigning null)
    if (typeof value === 'number') prev.current = value;
  }, [value]);

  if (value == null) return <span className="text-muted-foreground">—</span>;

  return (
    <span className={`inline-block transition-transform duration-500 ${flash ? 'scale-105 text-green-600' : ''}`}>
      {new Intl.NumberFormat().format(value)}
    </span>
  );
}

export default function DashboardStats() {
  const { isAdmin } = useAuth();

  // Only query admin stats for admin users. Regular users should not trigger
  // requests to /api/admin/stats (would cause 403 responses).
  if (!isAdmin) return null;

  const { data, isLoading, error, isFetching } = useQuery<{
    totalUsers?: number;
    activeListings?: number;
    messagesToday?: number;
    systemStatus?: string;
  }>({
    queryKey: ['dashboardStats'],
    queryFn: () => apiService.getDashboardStats(),
    refetchInterval: 30_000, // refresh every 30s
  });

  // Separate query for the live total users count — this allows the Total
  // Users card to reflect the true registered user count in real time.
  const {
    data: userCountData,
    isLoading: isUserCountLoading,
    isError: isUserCountError,
    error: userCountError,
    isFetching: isUserCountFetching,
    } = useQuery<{ totalUsers: number }>(
    {
      queryKey: ['dashboardUserCount'],
      queryFn: () => apiService.getUserCount(),
      refetchInterval: 30_000,
    }
  );

  React.useEffect(() => {
    if (isUserCountError) {
      console.error('Failed to fetch total users count:', userCountError);
    }
  }, [isUserCountError, userCountError]);

  // keep the last successful response locally so we can continue showing
  // values if a refresh fails (the UI will show a small warning below).
  const [lastData, setLastData] = React.useState<typeof data | null>(null);
  const [sseData, setSseData] = React.useState<{
    totalUsers?: number;
    activeListings?: number;
    messagesToday?: number;
    systemStatus?: string;
  } | null>(null);
  React.useEffect(() => {
    if (data && !error) setLastData(data);
  }, [data, error]);

  // Subscribe to SSE stream for real-time updates (falls back to polling above)
  React.useEffect(() => {
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
    let es: EventSource | null = null;
    try {
      es = new EventSource(`${base}/admin/dashboard/stats/stream`);
      es.addEventListener('stats', (e: MessageEvent) => {
        try {
          const parsed = JSON.parse(e.data);
          setSseData(parsed);
          setLastData(parsed);
        } catch (err) {
          console.error('Failed to parse stats SSE payload', err);
        }
      });
      es.onerror = (err) => {
        console.warn('SSE connection error for dashboard stats', err);
        // close on error to allow retry by browser
        try { es && es.close(); } catch (_) {}
      };
    } catch (e) {
      // EventSource not supported or network error; nothing to do — polling remains active
      console.warn('Unable to open SSE for dashboard stats', e);
    }

    return () => { if (es) es.close(); };
  }, []);

  if (isLoading && !data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1,2,3,4].map(i => (
          <div key={i} className="p-6 bg-white rounded-lg shadow-sm animate-pulse h-28" />
        ))}
      </div>
    );
  }

  // If there was an error but we have previous data, show a small warning
  // and continue displaying the last-known values. If there's no data at
  // all, show an error message.
  if (error && !data) {
    return <div className="text-sm text-muted-foreground">Unable to load stats</div>;
  }

  return (
    <div className="mb-6">
      {error && data && (
        <div className="mb-3 text-xs text-yellow-800 bg-yellow-100 px-3 py-1 rounded">Unable to refresh; showing last known values.</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="p-6 bg-white rounded-lg shadow-sm">
          <div className="text-sm text-muted-foreground">Total Users</div>
          <div className="text-2xl font-bold">
            {/* If the dedicated user-count API fails, show explicit "N/A" as a
                fallback and ensure the error is logged (see onError above). */}
            {isUserCountError ? (
              <span className="text-muted-foreground">N/A</span>
            ) : (
              <NumberFmt value={userCountData?.totalUsers ?? (data ?? lastData)?.totalUsers ?? null} />
            )}
            {(isUserCountFetching || isFetching) && <span className="ml-2 text-sm text-muted-foreground">⟳</span>}
          </div>
        </div>

        <div className="p-6 bg-white rounded-lg shadow-sm">
          <div className="text-sm text-muted-foreground">Active Listings</div>
          <div className="text-2xl font-bold">
            <NumberFmt value={(data ?? lastData)?.activeListings ?? null} />
            {isFetching && <span className="ml-2 text-sm text-muted-foreground">⟳</span>}
          </div>
        </div>

        <div className="p-6 bg-white rounded-lg shadow-sm">
          <div className="text-sm text-muted-foreground">Messages Today</div>
          <div className="text-2xl font-bold">
            <NumberFmt value={(data ?? lastData)?.messagesToday ?? null} />
            {isFetching && <span className="ml-2 text-sm text-muted-foreground">⟳</span>}
          </div>
        </div>

        <div className="p-6 bg-white rounded-lg shadow-sm">
          <div className="text-sm text-muted-foreground">System Status</div>
          <div className="text-2xl font-bold">{(data ?? lastData)?.systemStatus ?? '—'}</div>
        </div>
      </div>
    </div>
  );
}
