import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Users, Code, Lock, Vibrate, Camera, Globe, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ConnectedClient {
  id: string;
  username: string;
  url: string;
  isOnline: boolean;
  socketId?: string;
}

export default function ControlPanel() {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [clients, setClients] = useState<ConnectedClient[]>([]);
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [payload, setPayload] = useState('');
  const [redirectUrl, setRedirectUrl] = useState('');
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
              toast({
                title: "Ekran bilgisi alındı",
                description: `${data.data.title} - ${data.data.url}`,
              });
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
                      <div className="font-medium">{client.username}</div>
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
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="payload">Payload</TabsTrigger>
                    <TabsTrigger value="actions">Hızlı İşlemler</TabsTrigger>
                    <TabsTrigger value="redirect">Yönlendirme</TabsTrigger>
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