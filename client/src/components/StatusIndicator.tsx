import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Wifi, WifiOff } from "lucide-react";
import { getApiBaseUrl } from "@/lib/utils";

export default function StatusIndicator() {
  const [isOnline, setIsOnline] = useState(true);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    // Check if we're online
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Check backend status
    const checkBackend = async () => {
      try {
        const apiBase = getApiBaseUrl();
        const response = await fetch(`${apiBase}/listings?page=0&size=1`, {
          method: 'GET',
          signal: AbortSignal.timeout(3000) // 3 second timeout
        });
        setBackendStatus(response.ok ? 'online' : 'offline');
      } catch (error) {
        setBackendStatus('offline');
      }
    };
    
    checkBackend();
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (backendStatus === 'checking') {
    return null;
  }

  return (
    <div className="fixed top-20 right-4 z-40">
      <Badge 
        variant={backendStatus === 'online' ? 'default' : 'secondary'}
        className="flex items-center gap-1"
      >
        {backendStatus === 'online' ? (
          <>
            <Wifi className="w-3 h-3" />
            Backend Online
          </>
        ) : (
          <>
            <WifiOff className="w-3 h-3" />
            Using Mock Data
          </>
        )}
      </Badge>
    </div>
  );
}
