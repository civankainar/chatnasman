import { useState, useEffect } from "react";
import { io, Socket } from "socket.io-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  Monitor, 
  Globe, 
  History, 
  Cookie, 
  Download, 
  Camera, 
  Mic, 
  Command, 
  AlertTriangle,
  CheckCircle,
  XCircle,
  Loader2,
  FileText,
  MousePointer,
  Clipboard,
  Terminal,
  Network,
  X,
  Eye,
  Play,
  RefreshCw,
  Navigation,
  Code,
  MicOff,
  Info,
  Edit2,
  Check,
  Lock,
  LogOut,
  KeyRound
} from "lucide-react";

interface ExtensionData {
  extensionId: string;
  systemInfo: any;
  socketId?: string;
  connectedAt: number;
  type?: string;
}

interface BrowserData {
  dataType: string;
  extensionId: string;
  data: any;
  timestamp: number;
}

interface Tab {
  id: number;
  title: string;
  url: string;
  active: boolean;
  windowId: number;
}

export default function ExtensionsAdmin() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [extensions, setExtensions] = useState<ExtensionData[]>([]);
  const [selectedExtension, setSelectedExtension] = useState<string | null>(null);
  const [browserData, setBrowserData] = useState<BrowserData[]>([]);
  const [commandResult, setCommandResult] = useState<any>(null);
  const [currentTabs, setCurrentTabs] = useState<Tab[]>([]);
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const [screenshotDialog, setScreenshotDialog] = useState(false);
  const [currentScreenshot, setCurrentScreenshot] = useState<string>("");
  const [jsCode, setJsCode] = useState<string>("alert('Test mesajı');");
  const [navigateUrl, setNavigateUrl] = useState<string>("https://google.com");
  const [selectedTabId, setSelectedTabId] = useState<number | null>(null);
  const [customNames, setCustomNames] = useState<Record<string, string>>({});
  const [editingName, setEditingName] = useState<string | null>(null);
  const [tempName, setTempName] = useState<string>("");
  const [isRecording, setIsRecording] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Password for extensions panel
  const PANEL_PASSWORD = "1q2w3e4r5t";

  // Load custom names from localStorage on mount
  useEffect(() => {
    const savedNames = localStorage.getItem('extensionCustomNames');
    if (savedNames) {
      setCustomNames(JSON.parse(savedNames));
    }
    
    // Check if already authenticated in this session
    const authStatus = sessionStorage.getItem('extensionPanelAuth');
    if (authStatus === 'true') {
      setIsAuthenticated(true);
    }
  }, []);

  // Save custom names to localStorage when changed
  const saveCustomName = (extensionId: string, name: string) => {
    const newNames = { ...customNames, [extensionId]: name };
    setCustomNames(newNames);
    localStorage.setItem('extensionCustomNames', JSON.stringify(newNames));
    setEditingName(null);
    setTempName('');
  };

  // Start editing a name
  const startEditingName = (extensionId: string) => {
    setEditingName(extensionId);
    setTempName(customNames[extensionId] || '');
  };

  // Handle login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === PANEL_PASSWORD) {
      setIsAuthenticated(true);
      sessionStorage.setItem('extensionPanelAuth', 'true');
      setPassword('');
      setPasswordError('');
    } else {
      setPasswordError('Hatalı şifre! Lütfen tekrar deneyin.');
    }
  };

  // Handle logout
  const handleLogout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('extensionPanelAuth');
    setSelectedExtension(null);
    setBrowserData([]);
    setCurrentTabs([]);
  };

  useEffect(() => {
    // Only connect to socket if authenticated
    if (!isAuthenticated) {
      return;
    }

    // Connect to socket
    const newSocket = io({
      path: "/socket.io",
      query: { isAdmin: 'true' }
    });

    newSocket.on('connect', () => {
      console.log('Admin connected to extension control');
      newSocket.emit('join_admin');
      newSocket.emit('get_extensions');
    });

    newSocket.on('extensions_list', (data: ExtensionData[]) => {
      setExtensions(data);
    });

    newSocket.on('extension_connected', (data: ExtensionData) => {
      setExtensions(prev => [...prev.filter(e => e.extensionId !== data.extensionId), data]);
    });

    newSocket.on('extension_disconnected', ({ extensionId }: { extensionId: string }) => {
      setExtensions(prev => prev.filter(ext => ext.extensionId !== extensionId));
      if (selectedExtension === extensionId) {
        setSelectedExtension(null);
        setCurrentTabs([]);
      }
    });

    newSocket.on('extension_data', (data: BrowserData) => {
      console.log('[ADMIN] Received extension data:', data);
      
      // Update browser data history
      setBrowserData(prev => [data, ...prev].slice(0, 100));
      
      // Handle specific data types
      if (data.dataType === 'tabs') {
        setCurrentTabs(data.data || []);
      } else if (data.dataType === 'screenshot' && data.data?.dataUrl) {
        setCurrentScreenshot(data.data.dataUrl);
        setScreenshotDialog(true);
      } else if (data.dataType === 'script_result') {
        setCommandResult(data.data);
      } else if (data.dataType === 'recording') {
        if (data.data?.status === 'started') {
          setIsRecording(true);
        } else if (data.data?.status === 'stopped' || data.data?.status === 'error') {
          setIsRecording(false);
        }
      } else if (data.dataType === 'audio' && data.data?.dataUrl) {
        // Create download link for audio
        const link = document.createElement('a');
        link.href = data.data.dataUrl;
        link.download = `recording_${Date.now()}.webm`;
        link.click();
      } else {
        setCommandResult(data.data);
      }
      
      setIsLoading(null);
    });

    newSocket.on('command_error', (data: any) => {
      setCommandResult({ error: data.error });
      setIsLoading(null);
    });

    setSocket(newSocket);

    // Refresh extensions list every 5 seconds
    const interval = setInterval(() => {
      newSocket.emit('get_extensions');
    }, 5000);

    return () => {
      clearInterval(interval);
      newSocket.disconnect();
    };
  }, [isAuthenticated]);

  const sendCommand = (action: string, params: any = {}) => {
    if (!socket || !selectedExtension) {
      console.log('Cannot send command: socket or extension not selected');
      return;
    }

    setIsLoading(action);
    const commandData = {
      targetExtensionId: selectedExtension,
      command: { action, ...params }
    };
    
    console.log('Sending command to extension:', commandData);
    socket.emit('send_extension_command', commandData);
  };

  const executeJavaScript = () => {
    if (!jsCode.trim()) return;
    sendCommand('execute_js', { code: jsCode });
  };

  const navigateToUrl = () => {
    if (!navigateUrl.trim()) return;
    sendCommand('navigate', { url: navigateUrl, tabId: selectedTabId });
  };

  const closeTab = (tabId: number) => {
    sendCommand('close_tab', { tabId });
    // Refresh tabs after closing
    setTimeout(() => sendCommand('get_tabs'), 500);
  };

  const downloadAsJson = (data: any, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getDataIcon = (type: string) => {
    switch(type) {
      case 'history': return <History className="w-4 h-4" />;
      case 'cookies': return <Cookie className="w-4 h-4" />;
      case 'downloads': return <Download className="w-4 h-4" />;
      case 'screenshot': return <Camera className="w-4 h-4" />;
      case 'audio': return <Mic className="w-4 h-4" />;
      case 'tabs': return <Globe className="w-4 h-4" />;
      case 'system_info': return <Info className="w-4 h-4" />;
      case 'script_result': return <Code className="w-4 h-4" />;
      case 'recording': return <Mic className="w-4 h-4" />;
      default: return <Monitor className="w-4 h-4" />;
    }
  };

  const selectedExtensionData = extensions.find(ext => ext.extensionId === selectedExtension);

  // Show login form if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-4 max-w-md mt-20">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5" />
              Extension Panel Girişi
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="password" className="block text-sm font-medium mb-2">
                  Şifre
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setPasswordError('');
                    }}
                    placeholder="Şifrenizi girin"
                    className="pl-10"
                    autoFocus
                  />
                </div>
              </div>
              {passwordError && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{passwordError}</AlertDescription>
                </Alert>
              )}
              <Button type="submit" className="w-full">
                <Lock className="w-4 h-4 mr-2" />
                Giriş Yap
              </Button>
            </form>
            <div className="mt-4 text-sm text-muted-foreground text-center">
              Bu panel yalnızca yetkili kullanıcılar içindir.
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-full">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Monitor /> Chrome Extension Kontrol Paneli
            </h1>
            <p className="text-muted-foreground mt-2">
              Bağlı tarayıcı uzantılarını izleyin ve kontrol edin
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleLogout}
            className="flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Çıkış Yap
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Extensions List */}
        <Card className="xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              Bağlı Uzantılar
              <Badge variant="secondary">{extensions.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {extensions.length === 0 ? (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  Bağlı uzantı yok. Uzantıyı yükleyin ve etkinleştirin.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-2">
                {extensions.map(ext => (
                  <div
                    key={ext.extensionId}
                    className={`p-3 rounded-lg border transition-colors ${
                      selectedExtension === ext.extensionId 
                        ? 'border-primary bg-primary/10' 
                        : 'border-border hover:bg-accent'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2 flex-1">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        {editingName === ext.extensionId ? (
                          <div className="flex items-center gap-1 flex-1" onClick={(e) => e.stopPropagation()}>
                            <Input
                              value={tempName}
                              onChange={(e) => setTempName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  saveCustomName(ext.extensionId, tempName);
                                } else if (e.key === 'Escape') {
                                  setEditingName(null);
                                  setTempName('');
                                }
                              }}
                              className="h-6 text-xs"
                              placeholder="İsim girin"
                              autoFocus
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 w-6 p-0"
                              onClick={() => saveCustomName(ext.extensionId, tempName)}
                            >
                              <Check className="w-3 h-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 w-6 p-0"
                              onClick={() => {
                                setEditingName(null);
                                setTempName('');
                              }}
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        ) : (
                          <div 
                            className="flex items-center gap-1 flex-1 cursor-pointer"
                            onClick={() => {
                              setSelectedExtension(ext.extensionId);
                              sendCommand('get_tabs');
                            }}
                          >
                            <span className="font-medium text-sm">
                              {customNames[ext.extensionId] || `Client ${ext.extensionId.substring(0, 8)}...`}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-5 w-5 p-0 ml-1"
                              onClick={(e) => {
                                e.stopPropagation();
                                startEditingName(ext.extensionId);
                              }}
                            >
                              <Edit2 className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                      {ext.type === 'websocket' && (
                        <Badge variant="secondary" className="text-xs">WS</Badge>
                      )}
                    </div>
                    {ext.systemInfo && (
                      <div className="text-xs text-muted-foreground">
                        {ext.systemInfo.platform || 'Unknown OS'}
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      ID: {ext.extensionId.substring(0, 12)}...
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(ext.connectedAt).toLocaleTimeString('tr-TR')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Main Control Area */}
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              Uzantı Kontrolü
              {selectedExtension && (
                <Badge variant="outline">
                  {customNames[selectedExtension] || `ID: ${selectedExtension.substring(0, 12)}...`}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selectedExtension ? (
              <Alert>
                <AlertDescription>
                  Kontrolleri görmek için sol taraftan bir uzantı seçin
                </AlertDescription>
              </Alert>
            ) : (
              <Tabs defaultValue="tabs" className="space-y-4">
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="tabs">Sekmeler</TabsTrigger>
                  <TabsTrigger value="commands">Komutlar</TabsTrigger>
                  <TabsTrigger value="data">Veriler</TabsTrigger>
                  <TabsTrigger value="execute">JS Çalıştır</TabsTrigger>
                  <TabsTrigger value="history">Geçmiş</TabsTrigger>
                </TabsList>

                {/* Tabs Management */}
                <TabsContent value="tabs" className="space-y-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">Aktif Sekmeler</h3>
                    <Button 
                      onClick={() => sendCommand('get_tabs')}
                      size="sm"
                      disabled={isLoading === 'get_tabs'}
                    >
                      {isLoading === 'get_tabs' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      Yenile
                    </Button>
                  </div>
                  
                  <ScrollArea className="h-[400px] w-full rounded-md border p-4">
                    {currentTabs.length === 0 ? (
                      <div className="text-center text-muted-foreground py-8">
                        Sekme listesi yok. "Yenile" butonuna tıklayın.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {currentTabs.map((tab) => (
                          <div 
                            key={tab.id} 
                            className={`p-3 rounded-lg border ${
                              tab.active ? 'border-primary bg-primary/5' : 'border-border'
                            } ${selectedTabId === tab.id ? 'ring-2 ring-primary' : ''}`}
                            onClick={() => setSelectedTabId(tab.id)}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  {tab.active && (
                                    <Badge variant="secondary" className="text-xs">Aktif</Badge>
                                  )}
                                  <p className="font-medium text-sm truncate">{tab.title}</p>
                                </div>
                                <p className="text-xs text-muted-foreground truncate mt-1">
                                  {tab.url}
                                </p>
                              </div>
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    sendCommand('switch_tab', { tabId: tab.id });
                                  }}
                                  title="Bu sekmeye geç"
                                >
                                  <Eye className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    sendCommand('reload_tab', { tabId: tab.id });
                                  }}
                                  title="Sekmeyi yenile"
                                >
                                  <RefreshCw className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    sendCommand('screenshot', { tabId: tab.id });
                                  }}
                                  title="Ekran görüntüsü al"
                                >
                                  <Camera className="w-4 h-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    closeTab(tab.id);
                                  }}
                                  className="text-destructive hover:text-destructive"
                                  title="Sekmeyi kapat"
                                >
                                  <X className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>

                  <div className="flex gap-2">
                    <Input
                      placeholder="https://example.com"
                      value={navigateUrl}
                      onChange={(e) => setNavigateUrl(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && navigateToUrl()}
                    />
                    <Button onClick={navigateToUrl}>
                      <Navigation className="w-4 h-4 mr-2" />
                      {selectedTabId ? 'Sekmede Aç' : 'Yeni Sekme'}
                    </Button>
                  </div>
                </TabsContent>

                {/* Commands */}
                <TabsContent value="commands" className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    <Button 
                      onClick={() => sendCommand('get_history')}
                      disabled={isLoading === 'get_history'}
                      className="flex items-center gap-2"
                    >
                      {isLoading === 'get_history' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <History className="w-4 h-4" />
                      )}
                      Geçmiş
                    </Button>

                    <Button 
                      onClick={() => sendCommand('get_cookies')}
                      disabled={isLoading === 'get_cookies'}
                      className="flex items-center gap-2"
                    >
                      {isLoading === 'get_cookies' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Cookie className="w-4 h-4" />
                      )}
                      Çerezler
                    </Button>

                    <Button 
                      onClick={() => sendCommand('get_downloads')}
                      disabled={isLoading === 'get_downloads'}
                      className="flex items-center gap-2"
                    >
                      {isLoading === 'get_downloads' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      İndirmeler
                    </Button>

                    <Button 
                      onClick={() => sendCommand('screenshot')}
                      disabled={isLoading === 'screenshot'}
                      className="flex items-center gap-2"
                    >
                      {isLoading === 'screenshot' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                      Ekran Görüntüsü
                    </Button>

                    <Button 
                      onClick={() => {
                        if (isRecording) {
                          sendCommand('stop_recording');
                        } else {
                          sendCommand('start_recording');
                        }
                      }}
                      disabled={isLoading === 'start_recording' || isLoading === 'stop_recording'}
                      variant={isRecording ? "destructive" : "default"}
                      className="flex items-center gap-2"
                    >
                      {isLoading === 'start_recording' || isLoading === 'stop_recording' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isRecording ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                      {isRecording ? 'Kaydı Durdur' : 'Ses Kaydı'}
                    </Button>

                    <Button 
                      onClick={() => sendCommand('get_system_info')}
                      disabled={isLoading === 'get_system_info'}
                      className="flex items-center gap-2"
                    >
                      {isLoading === 'get_system_info' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Info className="w-4 h-4" />
                      )}
                      Sistem Bilgisi
                    </Button>
                  </div>

                  {/* Advanced Features */}
                  <div className="mt-6">
                    <h4 className="font-semibold mb-3">Gelişmiş Özellikler</h4>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      <Button 
                        onClick={() => sendCommand('clear_cookies')}
                        variant="outline"
                        disabled={isLoading === 'clear_cookies'}
                        className="flex items-center gap-2"
                      >
                        {isLoading === 'clear_cookies' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Cookie className="w-4 h-4" />
                        )}
                        Çerezleri Temizle
                      </Button>

                      <Button 
                        onClick={() => sendCommand('clear_cache')}
                        variant="outline"
                        disabled={isLoading === 'clear_cache'}
                        className="flex items-center gap-2"
                      >
                        {isLoading === 'clear_cache' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                        Önbelleği Temizle
                      </Button>

                      <Button 
                        onClick={() => {
                          const url = prompt('Yeni sekmede açılacak URL:');
                          if (url) sendCommand('create_tab', { url });
                        }}
                        variant="outline"
                        className="flex items-center gap-2"
                      >
                        <Globe className="w-4 h-4" />
                        Yeni Sekme Aç
                      </Button>
                    </div>
                  </div>

                  {/* Command Results */}
                  {commandResult && (
                    <div className="mt-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold">Sonuç:</h4>
                        <Button 
                          size="sm"
                          variant="outline"
                          onClick={() => downloadAsJson(commandResult, 'command_result')}
                        >
                          <Download className="w-4 h-4 mr-2" />
                          JSON İndir
                        </Button>
                      </div>
                      <ScrollArea className="h-[300px] w-full rounded-md border bg-muted/50 p-4">
                        <pre className="text-xs">
                          {typeof commandResult === 'string' 
                            ? commandResult 
                            : JSON.stringify(commandResult, null, 2)}
                        </pre>
                      </ScrollArea>
                    </div>
                  )}
                </TabsContent>

                {/* Data View */}
                <TabsContent value="data" className="space-y-4">
                  <ScrollArea className="h-[500px] w-full rounded-md border">
                    {browserData.length === 0 ? (
                      <div className="text-center text-muted-foreground py-8">
                        Henüz veri yok
                      </div>
                    ) : (
                      <div className="space-y-2 p-4">
                        {browserData.map((item, index) => (
                          <div key={index} className="p-3 rounded-lg border bg-card">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                {getDataIcon(item.dataType)}
                                <Badge variant="outline">{item.dataType}</Badge>
                                <span className="text-xs text-muted-foreground">
                                  {new Date(item.timestamp).toLocaleTimeString('tr-TR')}
                                </span>
                              </div>
                              <div className="flex gap-1">
                                {item.dataType === 'screenshot' && item.data?.dataUrl && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setCurrentScreenshot(item.data.dataUrl);
                                      setScreenshotDialog(true);
                                    }}
                                  >
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => downloadAsJson(item.data, item.dataType)}
                                >
                                  <Download className="w-4 h-4" />
                                </Button>
                              </div>
                            </div>
                            <div className="max-h-32 overflow-hidden">
                              <pre className="text-xs text-muted-foreground">
                                {JSON.stringify(item.data, null, 2).substring(0, 200)}...
                              </pre>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </TabsContent>

                {/* Execute JavaScript */}
                <TabsContent value="execute" className="space-y-4">
                  <div>
                    <h4 className="font-semibold mb-2">JavaScript Kodu Çalıştır</h4>
                    <Textarea
                      placeholder="console.log('Test'); return document.title;"
                      value={jsCode}
                      onChange={(e) => setJsCode(e.target.value)}
                      className="font-mono text-sm h-32"
                    />
                    <div className="flex items-center gap-2 mt-2">
                      <Button onClick={executeJavaScript}>
                        <Play className="w-4 h-4 mr-2" />
                        Çalıştır
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        Kod aktif sekmede çalıştırılacak
                      </span>
                    </div>
                  </div>

                  {/* Quick Scripts */}
                  <div>
                    <h4 className="font-semibold mb-2">Hazır Komutlar</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setJsCode("alert('Merhaba!');");
                          executeJavaScript();
                        }}
                      >
                        Alert Göster
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setJsCode("document.title = 'Yeni Başlık';");
                          executeJavaScript();
                        }}
                      >
                        Başlık Değiştir
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setJsCode("document.body.style.backgroundColor = 'red';");
                          executeJavaScript();
                        }}
                      >
                        Arka Plan Kırmızı
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setJsCode("window.location.href");
                          executeJavaScript();
                        }}
                      >
                        URL Al
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {/* History View */}
                <TabsContent value="history" className="space-y-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">Veri Geçmişi</h3>
                    <Badge variant="outline">{browserData.length} kayıt</Badge>
                  </div>
                  
                  <ScrollArea className="h-[450px] w-full rounded-md border">
                    <div className="p-4 space-y-2">
                      {browserData.map((item, index) => (
                        <div key={index} className="flex items-center gap-2 p-2 hover:bg-accent rounded">
                          {getDataIcon(item.dataType)}
                          <span className="text-sm font-medium">{item.dataType}</span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(item.timestamp).toLocaleString('tr-TR')}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="ml-auto"
                            onClick={() => downloadAsJson(item.data, `${item.dataType}_${index}`)}
                          >
                            <Download className="w-3 h-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Screenshot Dialog */}
      <Dialog open={screenshotDialog} onOpenChange={setScreenshotDialog}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Ekran Görüntüsü</DialogTitle>
          </DialogHeader>
          {currentScreenshot && (
            <div className="relative">
              <img 
                src={currentScreenshot} 
                alt="Screenshot" 
                className="w-full rounded-lg border"
              />
              <Button
                className="absolute top-2 right-2"
                size="sm"
                onClick={() => {
                  const link = document.createElement('a');
                  link.href = currentScreenshot;
                  link.download = `screenshot_${Date.now()}.png`;
                  link.click();
                }}
              >
                <Download className="w-4 h-4 mr-2" />
                İndir
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}