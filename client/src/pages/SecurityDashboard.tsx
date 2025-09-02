import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Shield, 
  Lock, 
  AlertTriangle,
  Activity,
  Ban,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  Trash2,
  Plus
} from "lucide-react";

interface SecurityLog {
  timestamp: string;
  event: string;
  details: any;
}

interface BlacklistedIP {
  ip: string;
  reason: string;
  timestamp: string;
}

export default function SecurityDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [securityLogs, setSecurityLogs] = useState<SecurityLog[]>([]);
  const [blacklist, setBlacklist] = useState<string[]>([]);
  const [newIP, setNewIP] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [stats, setStats] = useState({
    totalRequests: 0,
    blockedRequests: 0,
    suspiciousActivity: 0,
    activeConnections: 0
  });

  useEffect(() => {
    const authStatus = sessionStorage.getItem('securityDashboardAuth');
    if (authStatus === 'true') {
      setIsAuthenticated(true);
      loadSecurityData();
    }
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === 'security2024') {
      setIsAuthenticated(true);
      sessionStorage.setItem('securityDashboardAuth', 'true');
      loadSecurityData();
    } else {
      setError('Invalid password');
    }
  };

  const loadSecurityData = async () => {
    try {
      const response = await fetch('/api/admin/security/stats');
      if (response.ok) {
        const data = await response.json();
        setStats(data.stats || stats);
        setSecurityLogs(data.logs || []);
        setBlacklist(data.blacklist || []);
      }
    } catch (error) {
      console.error('Error loading security data:', error);
    }
  };

  const addToBlacklist = async () => {
    if (!newIP) return;
    
    try {
      const response = await fetch('/api/admin/security/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: newIP })
      });
      
      if (response.ok) {
        setBlacklist([...blacklist, newIP]);
        setNewIP('');
      }
    } catch (error) {
      console.error('Error adding to blacklist:', error);
    }
  };

  const removeFromBlacklist = async (ip: string) => {
    try {
      const response = await fetch('/api/admin/security/blacklist', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip })
      });
      
      if (response.ok) {
        setBlacklist(blacklist.filter(item => item !== ip));
      }
    } catch (error) {
      console.error('Error removing from blacklist:', error);
    }
  };

  const getEventColor = (event: string) => {
    if (event.includes('BLOCKED') || event.includes('DENIED')) return 'text-red-500';
    if (event.includes('SUSPICIOUS')) return 'text-yellow-500';
    if (event.includes('LOGIN_SUCCESS')) return 'text-green-500';
    return 'text-blue-500';
  };

  const filteredLogs = securityLogs.filter(log => 
    JSON.stringify(log).toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-4 max-w-md mt-20">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Güvenlik Paneli Girişi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Güvenlik şifresini girin"
                autoFocus
              />
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" className="w-full">
                <Lock className="w-4 h-4 mr-2" />
                Giriş Yap
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Shield /> Güvenlik Kontrol Paneli
        </h1>
        <p className="text-muted-foreground mt-2">
          Sistem güvenliğini izleyin ve yönetin
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Toplam İstek</p>
                <p className="text-2xl font-bold">{stats.totalRequests}</p>
              </div>
              <Activity className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Engellenen</p>
                <p className="text-2xl font-bold">{stats.blockedRequests}</p>
              </div>
              <Ban className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Şüpheli Aktivite</p>
                <p className="text-2xl font-bold">{stats.suspiciousActivity}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Aktif Bağlantı</p>
                <p className="text-2xl font-bold">{stats.activeConnections}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Blacklist Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>IP Kara Listesi</span>
              <Badge variant="secondary">{blacklist.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={newIP}
                  onChange={(e) => setNewIP(e.target.value)}
                  placeholder="IP adresi ekle (örn: 192.168.1.1)"
                />
                <Button onClick={addToBlacklist} size="icon">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              
              <ScrollArea className="h-[300px]">
                <div className="space-y-2">
                  {blacklist.map((ip) => (
                    <div key={ip} className="flex items-center justify-between p-2 rounded border">
                      <span className="font-mono text-sm">{ip}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeFromBlacklist(ip)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  ))}
                  {blacklist.length === 0 && (
                    <p className="text-muted-foreground text-center py-4">
                      Kara listede IP yok
                    </p>
                  )}
                </div>
              </ScrollArea>
            </div>
          </CardContent>
        </Card>

        {/* Security Logs */}
        <Card>
          <CardHeader>
            <CardTitle>Güvenlik Logları</CardTitle>
            <div className="flex gap-2 mt-2">
              <div className="relative flex-1">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Log ara..."
                  className="pl-8"
                />
              </div>
              <Button size="icon" onClick={loadSecurityData}>
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {filteredLogs.slice(0, 50).map((log, index) => (
                  <div key={index} className="p-2 rounded border text-xs">
                    <div className="flex items-center justify-between">
                      <span className={`font-semibold ${getEventColor(log.event)}`}>
                        {log.event}
                      </span>
                      <span className="text-muted-foreground">
                        {new Date(log.timestamp).toLocaleTimeString('tr-TR')}
                      </span>
                    </div>
                    {log.details && (
                      <div className="mt-1 text-muted-foreground">
                        {JSON.stringify(log.details).substring(0, 100)}...
                      </div>
                    )}
                  </div>
                ))}
                {filteredLogs.length === 0 && (
                  <p className="text-muted-foreground text-center py-4">
                    Log bulunamadı
                  </p>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}