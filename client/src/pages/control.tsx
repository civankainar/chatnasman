import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Users, Code, Lock, Vibrate, Camera, Globe, AlertCircle, X, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ConnectedClient {
  id: string;
  username: string;
  url: string;
  isOnline: boolean;
  socketId?: string;
}

interface Screenshot {
  clientId: string;
  imageData: string;
  timestamp: number;
  title?: string;
  url?: string;
}

export default function ControlPanel() {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [clients, setClients] = useState<ConnectedClient[]>([]);
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [payload, setPayload] = useState('');
  const [redirectUrl, setRedirectUrl] = useState('');
  const [screenshots, setScreenshots] = useState<Screenshot[]>([]);
  const [showScreenshot, setShowScreenshot] = useState(false);
  const { toast } = useToast();
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname === 'localhost' 
      ? 'localhost:5000' 
      : window.location.host;
    const wsUrl = `${protocol}//${host}/control-ws?panel=true`;
    console.log('[Control Panel] Connecting to:', wsUrl);
    
    const websocket = new WebSocket(wsUrl);
    
    websocket.onopen = () => {
      console.log('[Control Panel] WebSocket connected');
      toast({
        title: "Bağlantı kuruldu",
        description: "Control sistemine bağlandı",
      });
    };
    
    websocket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('[Control Panel] Received:', data.type);
        
        switch(data.type) {
          case 'connectedClients':
            console.log('[Control Panel] Clients:', data.data);
            setClients(data.data);
            break;
            
          case 'widgetResponse':
            if (data.data.type === 'payloadExecuted') {
              toast({
                title: data.data.success ? "Payload başarılı" : "Payload hatası",
                description: data.data.success ? "Kod başarıyla çalıştırıldı" : data.data.error,
                variant: data.data.success ? "default" : "destructive",
              });
            } else if (data.data.type === 'screenshotData') {
              // Ekran görüntüsü base64 olarak gelir
              if (data.data.screenshot) {
                const newScreenshot: Screenshot = {
                  clientId: data.clientId,
                  imageData: data.data.screenshot,
                  timestamp: Date.now(),
                  title: data.data.title,
                  url: data.data.url
                };
                setScreenshots(prev => [newScreenshot, ...prev]);
                setShowScreenshot(true);
                toast({
                  title: "Ekran görüntüsü alındı",
                  description: `${data.data.title || 'Başlıksız'} - ${data.data.url || 'URL bilinmiyor'}`,
                });
              }
            }
            break;
        }
      } catch (error) {
        console.error('[Control Panel] Message error:', error);
      }
    };
    
    websocket.onerror = (error) => {
      console.error('[Control Panel] WebSocket error:', error);
      toast({
        title: "Bağlantı hatası",
        description: "WebSocket bağlantısı kurulamadı",
        variant: "destructive",
      });
    };
    
    websocket.onclose = () => {
      console.log('[Control Panel] WebSocket disconnected');
      toast({
        title: "Bağlantı kesildi",
        description: "Control sisteminden bağlantı kesildi",
        variant: "destructive",
      });
    };
    
    setWs(websocket);
    wsRef.current = websocket;

    return () => {
      if (websocket.readyState === WebSocket.OPEN) {
        websocket.close();
      }
    };
  }, [isAuthenticated, toast]);

  const handleLogin = () => {
    if (password === '1q2w3e4r5t') {
      setIsAuthenticated(true);
      toast({
        title: "Giriş başarılı",
        description: "Kontrol paneline hoş geldiniz",
      });
    } else {
      toast({
        title: "Hatalı şifre",
        description: "Lütfen doğru şifreyi girin",
        variant: "destructive",
      });
    }
  };

  const sendPayload = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !selectedClient || !payload) return;
    
    ws.send(JSON.stringify({
      type: 'sendPayload',
      clientId: selectedClient,
      payload: payload
    }));
    
    toast({
      title: "Payload gönderildi",
      description: "JavaScript kodu cliente gönderildi",
    });
  };

  const redirectClient = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !selectedClient || !redirectUrl) return;
    
    const code = `window.location.href = '${redirectUrl}';`;
    ws.send(JSON.stringify({
      type: 'sendPayload',
      clientId: selectedClient,
      payload: code
    }));
    
    toast({
      title: "Yönlendirme başlatıldı",
      description: `Client ${redirectUrl} adresine yönlendiriliyor`,
    });
  };

  const vibrateClient = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !selectedClient) return;
    
    ws.send(JSON.stringify({
      type: 'vibrate',
      clientId: selectedClient
    }));
    
    toast({
      title: "Titreşim gönderildi",
      description: "Client cihazı titreştirildi",
    });
  };

  const lockClient = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !selectedClient) return;
    
    ws.send(JSON.stringify({
      type: 'lock',
      clientId: selectedClient
    }));
    
    toast({
      title: "Client kilitlendi",
      description: "Client arayüzü kilitlendi",
    });
  };

  const requestScreenshot = () => {
    if (!ws || ws.readyState !== WebSocket.OPEN || !selectedClient) return;
    
    ws.send(JSON.stringify({
      type: 'screenshot',
      clientId: selectedClient
    }));
    
    toast({
      title: "Ekran görüntüsü istendi",
      description: "Client'tan ekran görüntüsü alınıyor",
    });
  };

  const downloadScreenshot = (screenshot: Screenshot) => {
    const link = document.createElement('a');
    link.href = screenshot.imageData;
    link.download = `screenshot-${screenshot.clientId}-${screenshot.timestamp}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getCurrentScreenshot = () => {
    return screenshots.find(s => s.clientId === selectedClient) || screenshots[0];
  };

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Card className="w-[400px]">
          <CardHeader>
            <CardTitle>Kontrol Paneli Girişi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <Label htmlFor="password">Şifre</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
                />
              </div>
              <Button onClick={handleLogin} className="w-full">
                Giriş Yap
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Client Kontrol Paneli</h1>
        <p className="text-muted-foreground">Bağlı clientları yönetin ve kontrol edin</p>
      </div>

      {/* Ekran Görüntüsü Dialog */}
      <Dialog open={showScreenshot} onOpenChange={setShowScreenshot}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Ekran Görüntüsü</span>
              {getCurrentScreenshot() && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => downloadScreenshot(getCurrentScreenshot()!)}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    İndir
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowScreenshot(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </DialogTitle>
          </DialogHeader>
          {getCurrentScreenshot() && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                <p>Client: {getCurrentScreenshot()!.clientId}</p>
                <p>Başlık: {getCurrentScreenshot()!.title || 'Bilinmiyor'}</p>
                <p>URL: {getCurrentScreenshot()!.url || 'Bilinmiyor'}</p>
                <p>Tarih: {new Date(getCurrentScreenshot()!.timestamp).toLocaleString('tr-TR')}</p>
              </div>
              <div className="border rounded-lg overflow-hidden">
                <img 
                  src={getCurrentScreenshot()!.imageData} 
                  alt="Screenshot" 
                  className="w-full h-auto"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Bağlı Clientlar ({clients.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px]">
                <div className="space-y-2">
                  {clients.map((client) => (
                    <div
                      key={client.id}
                      className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                        selectedClient === client.id
                          ? 'bg-primary/10 border-primary'
                          : 'hover:bg-muted'
                      }`}
                      onClick={() => setSelectedClient(client.id)}
                    >
                      <div className="font-medium">
                        {client.username.startsWith('guest_') 
                          ? 'Misafir' 
                          : client.username.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                      </div>
                      <div className="text-sm text-muted-foreground flex items-center gap-1">
                        <Globe className="h-3 w-3" />
                        {client.url}
                      </div>
                      <Badge variant={client.isOnline ? "default" : "secondary"} className="mt-1">
                        {client.isOnline ? 'Çevrimiçi' : 'Çevrimdışı'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          {selectedClient ? (
            <Card>
              <CardHeader>
                <CardTitle>Kontrol İşlemleri</CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="payload">
                  <TabsList className="grid w-full grid-cols-4">
                    <TabsTrigger value="payload">Payload</TabsTrigger>
                    <TabsTrigger value="actions">Hızlı İşlemler</TabsTrigger>
                    <TabsTrigger value="redirect">Yönlendirme</TabsTrigger>
                    <TabsTrigger value="screenshots">Ekran Görüntüleri ({screenshots.filter(s => s.clientId === selectedClient).length})</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="payload" className="space-y-4">
                    <div>
                      <Label htmlFor="payload">JavaScript Payload</Label>
                      <textarea
                        id="payload"
                        className="w-full h-32 p-3 border rounded-md font-mono text-sm"
                        value={payload}
                        onChange={(e) => setPayload(e.target.value)}
                        placeholder="alert('Merhaba!');"
                      />
                    </div>
                    <Button onClick={sendPayload} className="w-full">
                      <Code className="mr-2 h-4 w-4" />
                      Payload Gönder
                    </Button>
                  </TabsContent>
                  
                  <TabsContent value="actions" className="space-y-3">
                    <Button onClick={vibrateClient} className="w-full" variant="outline">
                      <Vibrate className="mr-2 h-4 w-4" />
                      Cihazı Titret
                    </Button>
                    <Button onClick={lockClient} className="w-full" variant="outline">
                      <Lock className="mr-2 h-4 w-4" />
                      Arayüzü Kilitle
                    </Button>
                    <Button onClick={requestScreenshot} className="w-full" variant="outline">
                      <Camera className="mr-2 h-4 w-4" />
                      Ekran Görüntüsü Al
                    </Button>
                  </TabsContent>
                  
                  <TabsContent value="redirect" className="space-y-4">
                    <div>
                      <Label htmlFor="redirectUrl">Yönlendirilecek URL</Label>
                      <Input
                        id="redirectUrl"
                        type="url"
                        value={redirectUrl}
                        onChange={(e) => setRedirectUrl(e.target.value)}
                        placeholder="https://example.com"
                      />
                    </div>
                    <Button onClick={redirectClient} className="w-full">
                      <Globe className="mr-2 h-4 w-4" />
                      Client'ı Yönlendir
                    </Button>
                  </TabsContent>
                  
                  <TabsContent value="screenshots" className="space-y-4">
                    <Button onClick={requestScreenshot} className="w-full" variant="default">
                      <Camera className="mr-2 h-4 w-4" />
                      Yeni Ekran Görüntüsü Al
                    </Button>
                    
                    <ScrollArea className="h-[400px]">
                      <div className="space-y-3">
                        {screenshots
                          .filter(s => s.clientId === selectedClient)
                          .map((screenshot, index) => (
                            <Card key={index} className="p-3 cursor-pointer hover:bg-muted/50"
                                  onClick={() => setShowScreenshot(true)}>
                              <div className="flex items-center justify-between">
                                <div className="flex-1">
                                  <p className="text-sm font-medium">
                                    {screenshot.title || 'Başlıksız Sayfa'}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {new Date(screenshot.timestamp).toLocaleString('tr-TR')}
                                  </p>
                                  <p className="text-xs text-muted-foreground truncate">
                                    {screenshot.url || 'URL bilinmiyor'}
                                  </p>
                                </div>
                                <div className="flex gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      downloadScreenshot(screenshot);
                                    }}
                                  >
                                    <Download className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            </Card>
                          ))}
                        {screenshots.filter(s => s.clientId === selectedClient).length === 0 && (
                          <div className="text-center py-8 text-muted-foreground">
                            Bu client için henüz ekran görüntüsü alınmamış
                          </div>
                        )}
                      </div>
                    </ScrollArea>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center justify-center h-[400px] text-center">
                <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-lg font-medium">Client Seçilmedi</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Kontrol etmek için sol taraftan bir client seçin
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}