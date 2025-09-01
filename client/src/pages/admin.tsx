import { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import AdminLogin from "./admin-login";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  Users, 
  LayersIcon, 
  Send, 
  Image, 
  Mic, 
  Smile, 
  Lock, 
  Smartphone, 
  Play, 
  Plus, 
  Code,
  X,
  Square,
  MicIcon,
  Camera
} from "lucide-react";

interface User {
  id: string;
  username: string;
  socketId?: string;
  isOnline: boolean;
  url?: string;
}

interface Message {
  id: string;
  senderId?: string;
  receiverId?: string;
  content: string;
  messageType: string;
  timestamp: Date;
  isFromAdmin: boolean;
  senderUsername?: string;
}

interface Group {
  id: string;
  name: string;
  members: string[];
}

export default function AdminPanel() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connectedUsers, setConnectedUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"users" | "groups">("users");
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [autoLoad, setAutoLoad] = useState<Record<string, boolean>>({});
  const [showPayloadModal, setShowPayloadModal] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [payloadCode, setPayloadCode] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [unreadMessages, setUnreadMessages] = useState<Record<string, number>>({});
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isListFrozen, setIsListFrozen] = useState(false);
  const [frozenUsers, setFrozenUsers] = useState<User[]>([]);
  const [userFilter, setUserFilter] = useState("");
  const [screenshots, setScreenshots] = useState<Record<string, any>>({});
  const [showScreenshotModal, setShowScreenshotModal] = useState(false);
  const [selectedScreenshot, setSelectedScreenshot] = useState<any>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedUserRef = useRef<User | null>(null);
  const { toast } = useToast();

  // Fetch user settings when user is selected
  const { data: userSettings, isLoading: userSettingsLoading } = useQuery({
    queryKey: ['userSettings', selectedUser?.id],
    queryFn: async () => {
      if (!selectedUser?.id) return null;
      const response = await fetch(`/api/admin/user/${selectedUser.id}/settings`);
      if (!response.ok) throw new Error('Failed to fetch user settings');
      return response.json();
    },
    enabled: !!selectedUser?.id && !!isAuthenticated,
  });

  // Update autoLoad state when user settings are fetched
  useEffect(() => {
    if (selectedUser && userSettings) {
      setAutoLoad(prev => ({
        ...prev,
        [selectedUser.id]: userSettings.autoLoad || false
      }));
    }
  }, [selectedUser, userSettings]);

  // Scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Check admin authentication on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/admin/check');
        const data = await response.json();
        setIsAuthenticated(data.isAuthenticated);
      } catch (error) {
        setIsAuthenticated(false);
      }
    };
    
    checkAuth();
  }, []);

  useEffect(() => {
    if (isAuthenticated === false) return;
    
    const socketConnection = io({
      path: "/socket.io"
    });

    socketConnection.emit('joinAdmin');
    
    socketConnection.on('adminAuthRequired', () => {
      setIsAuthenticated(false);
      toast({
        title: "Oturum Süresi Doldu",
        description: "Lütfen tekrar giriş yapın.",
        variant: "destructive",
      });
    });

    socketConnection.on('connectedUsers', (users: User[]) => {
      if (!isListFrozen) {
        setConnectedUsers(users);
      } else {
        // Update only the online status of frozen users
        setFrozenUsers(prev => prev.map(frozenUser => {
          const updatedUser = users.find(u => u.id === frozenUser.id);
          return updatedUser ? { ...frozenUser, isOnline: updatedUser.isOnline } : frozenUser;
        }));
      }
    });

    socketConnection.on('groupChats', (groupChats: Group[]) => {
      setGroups(groupChats);
    });

    socketConnection.on('newMessage', (message: Message) => {
      // Only add message to chat if it's for the currently selected user
      const currentSelectedUser = selectedUserRef.current;
      if (currentSelectedUser && (message.senderId === currentSelectedUser.id || message.receiverId === currentSelectedUser.id)) {
        setMessages(prev => [...prev, message]);
      } else {
        // Update unread count only if not from currently selected user
        if (message.senderId) {
          setUnreadMessages(prev => ({
            ...prev,
            [message.senderId!]: (prev[message.senderId!] || 0) + 1
          }));
        }
        
        // Show toast notification only if not from currently selected user
        toast({
          title: "Yeni Mesaj",
          description: `${message.senderUsername}: ${message.content}`,
        });
      }
    });

    // Handle chat history response
    socketConnection.on('chatHistory', (history: Message[]) => {
      setMessages(history);
    });

    socketConnection.on('userTyping', ({ userId, username }: { userId: string; username: string }) => {
      setTypingUsers(prev => new Set(Array.from(prev).concat(userId)));
    });

    socketConnection.on('userStoppedTyping', ({ userId }: { userId: string }) => {
      setTypingUsers(prev => {
        const newSet = new Set(Array.from(prev));
        newSet.delete(userId);
        return newSet;
      });
    });

    // Handle screenshot received from user
    socketConnection.on('screenshotReceived', (data: any) => {
      console.log('Screenshot received for user:', data.userId, data);
      console.log('Screenshot data type:', typeof data.screenshot);
      console.log('Screenshot data length:', data.screenshot?.length);
      setScreenshots(prev => ({
        ...prev,
        [data.userId]: {
          ...data,
          username: onlineUsers.find((u: User) => u.id === data.userId)?.username || 'Unknown'
        }
      }));
      toast({
        title: "Ekran Görüntüsü Alındı",
        description: `${data.username} kullanıcısından ekran görüntüsü alındı.`,
      });
    });

    setSocket(socketConnection);

    return () => {
      socketConnection.disconnect();
    };
  }, [toast, isAuthenticated]);
  
  const handleLogin = () => {
    setIsAuthenticated(true);
  };
  
  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
      setIsAuthenticated(false);
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      toast({
        title: "Çıkış Yapıldı",
        description: "Güvenli bir şekilde çıkış yaptınız.",
      });
    } catch (error) {
      toast({
        title: "Hata",
        description: "Çıkış yapılırken bir hata oluştu.",
        variant: "destructive",
      });
    }
  };
  
  // Auto scroll to bottom when messages change
  useEffect(() => {
    if (isAuthenticated) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isAuthenticated]);

  // Update unread count when user is selected
  useEffect(() => {
    if (isAuthenticated) {
      selectedUserRef.current = selectedUser;
      if (selectedUser) {
        setUnreadMessages(prev => ({
          ...prev,
          [selectedUser.id]: 0
        }));
      }
    }
  }, [selectedUser, isAuthenticated]);
  
  // Show login page if not authenticated
  if (isAuthenticated === false) {
    return <AdminLogin onLogin={handleLogin} />;
  }
  
  // Show loading while checking authentication
  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Yükleniyor...</p>
        </div>
      </div>
    );
  }

  const handleFreezeToggle = () => {
    if (!isListFrozen) {
      // Freeze the list - save current state
      setFrozenUsers(connectedUsers);
    }
    setIsListFrozen(!isListFrozen);
  };

  const displayedUsers = isListFrozen ? frozenUsers : connectedUsers;
  
  // Filter users based on search term
  const filteredUsers = displayedUsers.filter(user => 
    user.username.toLowerCase().includes(userFilter.toLowerCase()) ||
    user.id.toLowerCase().includes(userFilter.toLowerCase()) ||
    (user.url && user.url.toLowerCase().includes(userFilter.toLowerCase()))
  );

  const handleUserSelect = async (user: User) => {
    setSelectedUser(user);
    setSelectedGroup(null);
    
    // Clear unread messages for this user
    setUnreadMessages(prev => ({
      ...prev,
      [user.id]: 0
    }));
    
    // Load chat history for this specific user
    if (socket) {
      socket.emit('getChatHistory', { userId: user.id });
    }
  };

  const handleSendMessage = () => {
    if (!newMessage.trim() || !socket || !selectedUser) return;
    
    socket.emit('adminMessage', {
      receiverId: selectedUser.id,
      content: newMessage,
      type: 'text'
    });
    
    // Add message to local state
    const message: Message = {
      id: Date.now().toString(),
      receiverId: selectedUser.id,
      content: newMessage,
      messageType: 'text',
      timestamp: new Date(),
      isFromAdmin: true
    };
    
    setMessages(prev => [...prev, message]);
    setNewMessage("");
  };

  // Handle image upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !socket || !selectedUser) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('https://69edbb4e-2d2e-486e-adc2-7055e5bf3415-00-tzww2zls6556.janeway.replit.dev/api/upload', {
        method: 'POST',
        body: formData
      });
      
      if (response.ok) {
        const data = await response.json();
        
        socket.emit('adminMessage', {
          receiverId: selectedUser.id,
          content: data.url,
          type: 'image'
        });
        
        // Add message to local state
        const message: Message = {
          id: Date.now().toString(),
          receiverId: selectedUser.id,
          content: data.url,
          messageType: 'image',
          timestamp: new Date(),
          isFromAdmin: true
        };
        
        setMessages(prev => [...prev, message]);
        scrollToBottom();
        
        toast({
          title: "Resim gönderildi",
          description: "Resim başarıyla yüklendi ve gönderildi.",
        });
      } else {
        throw new Error('Upload failed');
      }
    } catch (error) {
      console.error('Image upload error:', error);
      toast({
        title: "Hata",
        description: "Resim yüklenirken bir hata oluştu.",
        variant: "destructive",
      });
    }
  };

  // Handle audio upload
  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !socket || !selectedUser) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('https://69edbb4e-2d2e-486e-adc2-7055e5bf3415-00-tzww2zls6556.janeway.replit.dev/api/upload', {
        method: 'POST',
        body: formData
      });
      
      if (response.ok) {
        const data = await response.json();
        
        socket.emit('adminMessage', {
          receiverId: selectedUser.id,
          content: data.url,
          type: 'audio'
        });
        
        // Add message to local state
        const message: Message = {
          id: Date.now().toString(),
          receiverId: selectedUser.id,
          content: data.url,
          messageType: 'audio',
          timestamp: new Date(),
          isFromAdmin: true
        };
        
        setMessages(prev => [...prev, message]);
        scrollToBottom();
        
        toast({
          title: "Ses dosyası gönderildi",
          description: "Ses dosyası başarıyla yüklendi ve gönderildi.",
        });
      } else {
        throw new Error('Upload failed');
      }
    } catch (error) {
      console.error('Audio upload error:', error);
      toast({
        title: "Hata",
        description: "Ses dosyası yüklenirken bir hata oluştu.",
        variant: "destructive",
      });
    }
  };

  // Handle audio recording
  const handleAudioRecord = async () => {
    if (!selectedUser) {
      toast({
        title: "Uyarı",
        description: "Ses kaydı için bir kullanıcı seçin.",
        variant: "destructive",
      });
      return;
    }

    if (!isRecording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            chunks.push(event.data);
          }
        };

        recorder.onstop = async () => {
          const audioBlob = new Blob(chunks, { type: 'audio/webm' });
          await uploadRecordedAudio(audioBlob);
          
          // Stop all tracks
          stream.getTracks().forEach(track => track.stop());
          setIsRecording(false);
          setMediaRecorder(null);
          setAudioChunks([]);
        };

        recorder.start();
        setIsRecording(true);
        setMediaRecorder(recorder);
        setAudioChunks(chunks);
        
        toast({
          title: "Kayıt Başladı",
          description: "Ses kaydı başlatıldı. Durdurmak için tekrar tıklayın.",
        });

      } catch (error) {
        toast({
          title: "Hata",
          description: "Mikrofon erişimi reddedildi veya desteklenmiyor.",
          variant: "destructive",
        });
      }
    } else {
      // Stop recording
      if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
      }
    }
  };

  // Upload recorded audio
  const uploadRecordedAudio = async (audioBlob: Blob) => {
    if (!socket || !selectedUser) return;

    const formData = new FormData();
    const audioFile = new File([audioBlob], 'admin-recording.webm', { type: 'audio/webm' });
    formData.append('file', audioFile);

    try {
      const response = await fetch('https://69edbb4e-2d2e-486e-adc2-7055e5bf3415-00-tzww2zls6556.janeway.replit.dev/api/upload', {
        method: 'POST',
        body: formData
      });
      
      if (response.ok) {
        const data = await response.json();
        
        socket.emit('adminMessage', {
          receiverId: selectedUser.id,
          content: data.url,
          type: 'audio'
        });
        
        // Add message to local state
        const message: Message = {
          id: Date.now().toString(),
          receiverId: selectedUser.id,
          content: data.url,
          messageType: 'audio',
          timestamp: new Date(),
          isFromAdmin: true
        };
        
        setMessages(prev => [...prev, message]);
        scrollToBottom();
        
        toast({
          title: "Başarılı",
          description: "Ses kaydı gönderildi.",
        });
      } else {
        toast({
          title: "Hata",
          description: "Ses kaydı yüklenirken hata oluştu.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Hata",
        description: "Ses kaydı yüklenirken hata oluştu.",
        variant: "destructive",
      });
    }
  };

  const handleStartChat = () => {
    if (!socket || !selectedUser) return;
    
    socket.emit('startChatForUser', { userId: selectedUser.id });
    toast({
      title: "Sohbet Başlatıldı",
      description: `${selectedUser.username} ile sohbet başlatıldı.`,
    });
  };

  const handleLockUser = () => {
    if (!socket || !selectedUser) return;
    
    socket.emit('lockClient', { userId: selectedUser.id });
    toast({
      title: "Kullanıcı Kilitlendi",
      description: `${selectedUser.username} kullanıcısının sohbeti kilitlendi.`,
    });
  };

  const handleVibrateUser = () => {
    if (!socket || !selectedUser) return;
    
    socket.emit('vibrate', { userId: selectedUser.id });
    toast({
      title: "Titreşim Gönderildi",
      description: `${selectedUser.username} kullanıcısına titreşim gönderildi.`,
    });
  };

  const handleSendPayload = () => {
    if (!socket || !selectedUser || !payloadCode.trim()) return;
    
    socket.emit('sendPayload', {
      userId: selectedUser.id,
      payload: payloadCode
    });
    
    toast({
      title: "Payload Gönderildi",
      description: `JavaScript kodu ${selectedUser.username} kullanıcısına gönderildi.`,
    });
    
    setShowPayloadModal(false);
    setPayloadCode("");
  };

  const handleCreateGroup = () => {
    if (!socket || !groupName.trim() || selectedMembers.length === 0) return;
    
    socket.emit('createGroupChat', {
      name: groupName,
      members: selectedMembers
    });
    
    toast({
      title: "Grup Oluşturuldu",
      description: `${groupName} grubu ${selectedMembers.length} üye ile oluşturuldu.`,
    });
    
    setShowGroupModal(false);
    setGroupName("");
    setSelectedMembers([]);
  };

  const handleAutoLoadToggle = (userId: string, enabled: boolean) => {
    if (!socket) return;
    
    socket.emit('setAutoLoad', { userId, autoLoad: enabled });
    setAutoLoad(prev => ({ ...prev, [userId]: enabled }));
  };

  const handleRequestScreenshot = () => {
    if (!socket || !selectedUser) return;
    
    socket.emit('requestScreenshot', { userId: selectedUser.id });
    toast({
      title: "Ekran Görüntüsü İstendi",
      description: `${selectedUser.username} kullanıcısından ekran görüntüsü istendi.`,
    });
  };

  const predefinedPayloads = [
    {
      name: "Alert Göster",
      code: "alert('Merhaba!');"
    },
    {
      name: "Titreşim",
      code: "navigator.vibrate ? navigator.vibrate(500) : console.log('Titreşim desteklenmiyor');"
    },
    {
      name: "Sohbet Kilitle",
      code: "document.querySelector('.message-input').disabled = true; alert('Sohbet kilitlendi!');"
    },
    {
      name: "Yönlendir",
      code: "window.location.href = 'https://example.com';"
    }
  ];

  return (
    <div className="flex h-screen bg-background text-foreground">
      {/* Sidebar */}
      <div className="w-80 bg-card border-r border-border flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">Chat Admin Panel</h1>
            <p className="text-sm text-muted-foreground mt-1">Gerçek zamanlı sohbet yönetimi</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleLogout}
            data-testid="button-admin-logout"
            className="flex items-center space-x-2"
          >
            <X className="w-4 h-4" />
            <span>Çıkış</span>
          </Button>
        </div>
        
        {/* Navigation Tabs */}
        <div className="flex border-b border-border">
          <Button
            variant={activeTab === "users" ? "default" : "ghost"}
            size="sm"
            className="flex-1 rounded-none"
            onClick={() => setActiveTab("users")}
            data-testid="tab-users"
          >
            <Users className="w-4 h-4 mr-2" />
            Kullanıcılar
          </Button>
          <Button
            variant={activeTab === "groups" ? "default" : "ghost"}
            size="sm"
            className="flex-1 rounded-none"
            onClick={() => setActiveTab("groups")}
            data-testid="tab-groups"
          >
            <LayersIcon className="w-4 h-4 mr-2" />
            Gruplar
          </Button>
          <Button
            variant={activeTab === "screenshots" ? "default" : "ghost"}
            size="sm"
            className="flex-1 rounded-none"
            onClick={() => setActiveTab("screenshots")}
            data-testid="tab-screenshots"
          >
            <Camera className="w-4 h-4 mr-2" />
            Screenshots {Object.keys(screenshots).length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {Object.keys(screenshots).length}
              </Badge>
            )}
          </Button>
        </div>
        
        {/* Users List */}
        {activeTab === "users" && (
          <>
            {/* Freeze Controls */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Kullanıcı Listesi</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleFreezeToggle}
                  className={isListFrozen ? "bg-primary text-primary-foreground" : ""}
                  data-testid="button-freeze-list"
                >
                  {isListFrozen ? "🔒 Donduruldu" : "❄️ Dondur"}
                </Button>
              </div>
              {isListFrozen && (
                <p className="text-xs text-muted-foreground mt-1">
                  Liste donduruldu. Seçim yapmak için güvenli.
                </p>
              )}
              {/* Filter Input */}
              <div className="mt-3">
                <Input
                  placeholder="Kullanıcı ara... (isim, ID, URL)"
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  className="text-sm"
                  data-testid="input-user-filter"
                />
                {userFilter && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {filteredUsers.length} kullanıcı bulundu
                  </p>
                )}
              </div>
            </div>
            
            <ScrollArea className="flex-1">
              <div className="p-4 space-y-2">
                {filteredUsers.map((user) => (
                <div
                  key={user.id}
                  className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors border border-transparent hover:border-border ${
                    selectedUser?.id === user.id ? 'bg-primary/10 border-primary' : 'hover:bg-muted'
                  }`}
                  onClick={() => handleUserSelect(user)}
                  data-testid={`user-item-${user.id}`}
                >
                  <div className="flex items-center space-x-3">
                    <Avatar className="w-10 h-10">
                      <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-white">
                        {user.username.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium text-sm">{user.username}</div>
                      <div className="text-xs text-muted-foreground">ID: {user.id.slice(0, 8)}...</div>
                      {user.url && (
                        <div className="text-xs text-muted-foreground truncate max-w-32" title={user.url}>
                          📍 {(() => {
                            try {
                              return new URL(user.url).hostname;
                            } catch {
                              // If URL is invalid, just show the raw URL or a cleaned version
                              return user.url.includes('://') ? user.url.split('://')[1]?.split('/')[0] || user.url : user.url;
                            }
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {/* Screenshot Actions for this user */}
                    <div className="flex items-center space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedUser(user);
                          if (socket) {
                            socket.emit('requestScreenshot', { userId: user.id });
                            toast({
                              title: "Ekran Görüntüsü İstendi",
                              description: `${user.username} kullanıcısından ekran görüntüsü istendi.`,
                            });
                          }
                        }}
                        title="Ekran Görüntüsü Al"
                        data-testid={`button-screenshot-${user.id}`}
                      >
                        <Camera className="w-4 h-4" />
                      </Button>
                      
                      {screenshots[user.id] && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedScreenshot(screenshots[user.id]);
                            setShowScreenshotModal(true);
                          }}
                          title="Ekran Görüntüsünü Göster"
                          data-testid={`button-view-screenshot-${user.id}`}
                        >
                          <Image className="w-4 h-4 text-green-500" />
                        </Button>
                      )}
                    </div>
                    
                    {unreadMessages[user.id] > 0 && (
                      <Badge variant="destructive" className="w-2 h-2 p-0" />
                    )}
                    <div className={`w-2 h-2 rounded-full ${user.isOnline ? 'bg-accent' : 'bg-muted'}`} title={user.isOnline ? 'Çevrimiçi' : 'Çevrimdışı'} />
                  </div>
                </div>
                ))}
              </div>
            </ScrollArea>
          </>
        )}
        
        {/* Groups List */}
        {activeTab === "groups" && (
          <ScrollArea className="flex-1">
            <div className="p-4 space-y-2">
              {groups.map((group) => (
                <div
                  key={group.id}
                  className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors border border-transparent hover:border-border ${
                    selectedGroup?.id === group.id ? 'bg-primary/10 border-primary' : 'hover:bg-muted'
                  }`}
                  onClick={() => {
                    setSelectedGroup(group);
                    setSelectedUser(null);
                  }}
                  data-testid={`group-item-${group.id}`}
                >
                  <div className="flex items-center space-x-3">
                    <Avatar className="w-10 h-10">
                      <AvatarFallback className="bg-gradient-to-br from-accent to-primary">
                        <Users className="w-4 h-4 text-white" />
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium text-sm">{group.name}</div>
                      <div className="text-xs text-muted-foreground">{group.members?.length || 0} üye</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}

        {/* Screenshots List */}
        {activeTab === "screenshots" && (
          <ScrollArea className="flex-1">
            <div className="p-4">
              {Object.keys(screenshots).length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Camera className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>Henüz screenshot alınmamış</p>
                  <p className="text-sm mt-1">Kullanıcılardan screenshot almak için kamera butonunu kullanın</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(screenshots).map(([userId, screenshot]) => (
                    <Card key={userId} className="border">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center space-x-3">
                            <Avatar className="w-8 h-8">
                              <AvatarFallback>
                                {(screenshot.username || 'U').slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium text-sm">{screenshot.username}</p>
                              <p className="text-xs text-muted-foreground">ID: {userId.slice(0, 8)}...</p>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge variant="secondary" className="text-xs">
                              {new Date(screenshot.timestamp).toLocaleTimeString('tr-TR')}
                            </Badge>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedScreenshot(screenshot)}
                              data-testid={`button-view-screenshot-${userId}`}
                            >
                              <Camera className="w-4 h-4 mr-1" />
                              Görüntüle
                            </Button>
                          </div>
                        </div>
                        <div className="bg-muted rounded-lg p-2 text-center">
                          <p className="text-sm text-muted-foreground">
                            Screenshot mevcut - görüntülemek için "Görüntüle" butonuna tıklayın
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        )}
        
        {/* Action Buttons */}
        <div className="p-4 border-t border-border space-y-2">
          <Dialog open={showGroupModal} onOpenChange={setShowGroupModal}>
            <DialogTrigger asChild>
              <Button className="w-full" variant="secondary" data-testid="button-create-group">
                <Plus className="w-4 h-4 mr-2" />
                Grup Oluştur
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Grup Sohbeti Oluştur</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="Grup adını girin..."
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  data-testid="input-group-name"
                />
                <div>
                  <label className="text-sm font-medium">Üyeleri Seç</label>
                  <div className="space-y-2 mt-2 max-h-32 overflow-y-auto">
                    {connectedUsers.map((user) => (
                      <label key={user.id} className="flex items-center space-x-3 p-2 rounded-lg hover:bg-muted cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedMembers.includes(user.id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedMembers(prev => [...prev, user.id]);
                            } else {
                              setSelectedMembers(prev => prev.filter(id => id !== user.id));
                            }
                          }}
                          data-testid={`checkbox-member-${user.id}`}
                        />
                        <Avatar className="w-8 h-8">
                          <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-white text-xs">
                            {user.username.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm">{user.username}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end space-x-3">
                  <Button variant="outline" onClick={() => setShowGroupModal(false)} data-testid="button-cancel-group">
                    İptal
                  </Button>
                  <Button onClick={handleCreateGroup} data-testid="button-confirm-create-group">
                    <Plus className="w-4 h-4 mr-2" />
                    Grup Oluştur
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          
          <Dialog open={showPayloadModal} onOpenChange={setShowPayloadModal}>
            <DialogTrigger asChild>
              <Button className="w-full" variant="outline" data-testid="button-send-payload">
                <Code className="w-4 h-4 mr-2" />
                JavaScript Payload
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>JavaScript Payload Gönder</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Hazır Payload'lar</label>
                  <div className="grid grid-cols-2 gap-2">
                    {predefinedPayloads.map((payload, index) => (
                      <Button
                        key={index}
                        variant="outline"
                        className="p-3 h-auto text-left justify-start"
                        onClick={() => setPayloadCode(payload.code)}
                        data-testid={`button-predefined-payload-${index}`}
                      >
                        <div>
                          <div className="font-medium text-sm">{payload.name}</div>
                          <div className="text-xs text-muted-foreground truncate">{payload.code}</div>
                        </div>
                      </Button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">Özel Payload</label>
                  <Textarea
                    className="font-mono"
                    rows={6}
                    placeholder="// JavaScript kodunuzu buraya yazın&#10;alert('Özel payload!');"
                    value={payloadCode}
                    onChange={(e) => setPayloadCode(e.target.value)}
                    data-testid="textarea-custom-payload"
                  />
                </div>
                
                <div className="flex justify-end space-x-3">
                  <Button variant="outline" onClick={() => setShowPayloadModal(false)} data-testid="button-cancel-payload">
                    İptal
                  </Button>
                  <Button onClick={handleSendPayload} disabled={!selectedUser} data-testid="button-confirm-send-payload">
                    <Code className="w-4 h-4 mr-2" />
                    Payload Gönder
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      
      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedUser ? (
          <>
            {/* Chat Header */}
            <div className="bg-card border-b border-border p-4 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Avatar className="w-10 h-10">
                  <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-white">
                    {selectedUser.username.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="font-semibold" data-testid="text-selected-username">{selectedUser.username}</h2>
                  <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                    <div className={`w-2 h-2 rounded-full ${selectedUser.isOnline ? 'bg-accent' : 'bg-muted'}`} />
                    <span>{selectedUser.isOnline ? 'Çevrimiçi' : 'Çevrimdışı'}</span>
                    {typingUsers.has(selectedUser.id) && (
                      <span className="text-accent">• yazıyor...</span>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Admin Controls */}
              <div className="flex items-center space-x-2">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <Switch
                    checked={autoLoad[selectedUser.id] || false}
                    onCheckedChange={(checked) => handleAutoLoadToggle(selectedUser.id, checked)}
                    data-testid="switch-autoload"
                  />
                  <span className="text-sm text-muted-foreground">AutoLoad</span>
                </label>
                
                <Button variant="ghost" size="sm" onClick={handleLockUser} title="Kullanıcıyı Kilitle" data-testid="button-lock-user">
                  <Lock className="w-4 h-4" />
                </Button>
                
                <Button variant="ghost" size="sm" onClick={handleVibrateUser} title="Titreşim Gönder" data-testid="button-vibrate-user">
                  <Smartphone className="w-4 h-4" />
                </Button>
                
                <Button variant="ghost" size="sm" onClick={handleStartChat} title="Sohbet Başlat" data-testid="button-start-chat">
                  <Play className="w-4 h-4" />
                </Button>
                
                <div className="relative">
                  <Button variant="ghost" size="sm" onClick={handleRequestScreenshot} title="Ekran Görüntüsü Al" data-testid="button-screenshot">
                    <Camera className="w-4 h-4" />
                  </Button>
                  {screenshots[selectedUser.id] && (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => {
                        setSelectedScreenshot(screenshots[selectedUser.id]);
                        setShowScreenshotModal(true);
                      }}
                      title="Ekran Görüntüsünü Göster"
                      className="ml-1"
                      data-testid="button-view-screenshot"
                    >
                      <Image className="w-4 h-4 text-green-500" />
                    </Button>
                  )}
                </div>
              </div>
            </div>
            
            {/* Messages Area */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.isFromAdmin ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[70%] rounded-lg px-4 py-2 ${
                        message.isFromAdmin
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground'
                      }`}
                    >
                      {message.messageType === 'image' ? (
                        <img 
                          src={message.content} 
                          alt="Paylaşılan resim" 
                          className="max-w-full rounded-md"
                          style={{ maxWidth: '200px', maxHeight: '200px' }}
                        />
                      ) : message.messageType === 'audio' ? (
                        <audio controls className="max-w-full">
                          <source src={message.content} type="audio/mpeg" />
                          Tarayıcınız ses dosyalarını desteklemiyor.
                        </audio>
                      ) : (
                        <p className="text-sm">{message.content}</p>
                      )}
                      <div className={`text-xs mt-1 ${message.isFromAdmin ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                        {new Date(message.timestamp).toLocaleTimeString('tr-TR', { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
            
            {/* Message Input Area */}
            <div className="bg-card border-t border-border p-4">
              <div className="flex items-end space-x-2">
                <div className="flex space-x-1">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    title="Resim Yükle" 
                    data-testid="button-upload-image"
                    onClick={() => document.getElementById('admin-image-input')?.click()}
                  >
                    <Image className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    title="Ses Dosyası" 
                    data-testid="button-upload-audio"
                    onClick={() => document.getElementById('admin-audio-input')?.click()}
                  >
                    <Mic className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant={isRecording ? "destructive" : "ghost"}
                    size="sm" 
                    title={isRecording ? "Kaydı Durdur" : "Ses Kaydet"}
                    data-testid="button-record-audio"
                    onClick={handleAudioRecord}
                    className={isRecording ? "animate-pulse" : ""}
                  >
                    {isRecording ? <Square className="w-4 h-4" /> : <MicIcon className="w-4 h-4" />}
                  </Button>
                  
                  {/* Hidden file inputs */}
                  <input
                    id="admin-image-input"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                  <input
                    id="admin-audio-input"
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={handleAudioUpload}
                  />
                  <Button variant="ghost" size="sm" title="Emoji" data-testid="button-emoji">
                    <Smile className="w-4 h-4" />
                  </Button>
                </div>
                
                <Textarea
                  className="flex-1 resize-none"
                  placeholder="Mesajınızı yazın..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  data-testid="textarea-message"
                />
                
                <Button onClick={handleSendMessage} data-testid="button-send-message">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <h3 className="text-lg font-medium text-muted-foreground">Bir kullanıcı seçin</h3>
              <p className="text-sm text-muted-foreground mt-1">Sohbet başlatmak için sol taraftan bir kullanıcı seçin</p>
            </div>
          </div>
        )}
      </div>

      {/* Screenshot Modal */}
      <Dialog open={showScreenshotModal} onOpenChange={setShowScreenshotModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              Ekran Görüntüsü - {selectedScreenshot?.username}
            </DialogTitle>
          </DialogHeader>
          {selectedScreenshot && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                Tarih: {new Date(selectedScreenshot.timestamp).toLocaleString('tr-TR')}
              </div>
              <div className="border rounded-lg overflow-hidden">
                <img 
                  src={selectedScreenshot.screenshot} 
                  alt="User Screenshot" 
                  className="w-full h-auto"
                  style={{ maxHeight: '70vh', objectFit: 'contain' }}
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
