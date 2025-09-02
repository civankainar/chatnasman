import { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import AdminLogin from "./admin-login";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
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
  Camera,
  Search,
  Ban,
  Trash2,
  Check,
  CheckCheck,
  Volume2,
  FileDown,
  StickyNote,
  MessageSquare,
  Palette,
  Save,
  Trash
} from "lucide-react";

interface User {
  id: string;
  username: string;
  socketId?: string;
  isOnline: boolean;
  url?: string;
  lastSeen?: Date;
  status?: 'online' | 'offline' | 'away';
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
  const [messageSearch, setMessageSearch] = useState("");
  const [blockedUsers, setBlockedUsers] = useState<Set<string>>(new Set());
  const [readReceipts, setReadReceipts] = useState<Record<string, boolean>>({});
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.5);
  const [quickReplies, setQuickReplies] = useState<string[]>([
    "Merhaba, nasıl yardımcı olabilirim?",
    "Lütfen bekleyin, kontrol ediyorum.",
    "Sorunuz için teşekkürler, hemen yanıtlıyorum.",
    "Başka bir sorunuz var mı?"
  ]);
  const [userNotes, setUserNotes] = useState<Record<string, string>>({});
  const [currentUserNote, setCurrentUserNote] = useState("");
  const [widgetTheme, setWidgetTheme] = useState<"light" | "dark">("light");
  const [showQuickRepliesModal, setShowQuickRepliesModal] = useState(false);
  const [showUserNotesModal, setShowUserNotesModal] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState("");
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [savedPayloads, setSavedPayloads] = useState<{ name: string; code: string }[]>(() => {
    const saved = localStorage.getItem('adminSavedPayloads');
    return saved ? JSON.parse(saved) : [];
  });
  const [showSavePayloadModal, setShowSavePayloadModal] = useState(false);
  const [newPayloadName, setNewPayloadName] = useState("");
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedUserRef = useRef<User | null>(null);
  const { toast } = useToast();
  
  // Play notification sound
  const playNotificationSound = () => {
    if (soundEnabled) {
      const audio = new Audio('/notification.mp3');
      audio.volume = soundVolume;
      audio.play().catch(err => console.error('Failed to play notification sound:', err));
    }
  };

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
    if (!isAuthenticated) return;
    
    console.log('[DEBUG ADMIN CLIENT] Creating socket connection...');
    const socketConnection = io({
      path: "/socket.io",
      withCredentials: true,
      query: {
        isAdmin: 'true'
      }
    });

    socketConnection.on('connect', () => {
      console.log('[DEBUG ADMIN CLIENT] Socket connected successfully');
    });

    socketConnection.on('disconnect', (reason) => {
      console.log('[DEBUG ADMIN CLIENT] Socket disconnected:', reason);
    });

    socketConnection.on('connect_error', (error) => {
      console.log('[DEBUG ADMIN CLIENT] Socket connection error:', error);
    });

    console.log('[DEBUG ADMIN CLIENT] Socket created, emitting joinAdmin...');
    socketConnection.emit('joinAdmin');
    
    // Debug only specific events (not spam ones like connectedUsers)
    socketConnection.onAny((eventName, ...args) => {
      if (!['connectedUsers', 'groupChats'].includes(eventName)) {
        console.log('[DEBUG ADMIN CLIENT] Received event:', eventName, args);
      }
    });
    
    // First time connection debug
    let firstConnection = true;
    socketConnection.on('connectedUsers', (users) => {
      if (firstConnection) {
        console.log('[DEBUG ADMIN CLIENT] FIRST connectedUsers received:', users.length, 'users');
        firstConnection = false;
      }
    });
    
    socketConnection.on('adminAuthRequired', () => {
      console.log('[DEBUG ADMIN CLIENT] Admin authentication required - redirecting to login');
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
        
        // Play notification sound for incoming messages
        if (!message.isFromAdmin && soundEnabled) {
          const audio = new Audio('data:audio/wav;base64,UklGRo4HAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YWoHAAD/////AQD//wIA//8BAAEA//8AAP//AQD//wEA//8AAAEA//8BAP7/AQD//wEA//8AAAEA//8BAP//AAABAP//AQD+/wIA/v8CAP7/AgD+/wIA/v8CAP7/AQD//wEA//8BAP//AQD//wEA//8BAP//AAD//wEA');
          audio.volume = 0.3;
          audio.play().catch(() => {});
        }
        
        // Mark message as read if it's from user
        if (!message.isFromAdmin && socketConnection) {
          setTimeout(() => {
            setReadReceipts(prev => ({ ...prev, [message.id]: true }));
            socketConnection.emit('messageRead', { messageId: message.id });
          }, 1000);
        }
      } else {
        // Update unread count only if not from currently selected user
        if (message.senderId) {
          setUnreadMessages(prev => ({
            ...prev,
            [message.senderId!]: (prev[message.senderId!] || 0) + 1
          }));
        }
        
        // Play notification sound for new messages from other users
        if (soundEnabled) {
          const audio = new Audio('data:audio/wav;base64,UklGRo4HAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YWoHAAD/////AQD//wIA//8BAAEA//8AAP//AQD//wEA//8AAAEA//8BAP7/AQD//wEA//8AAAEA//8BAP//AAABAP//AQD+/wIA/v8CAP7/AgD+/wIA/v8CAP7/AQD//wEA//8BAP//AQD//wEA//8BAP//AAD//wEA');
          audio.volume = 0.3;
          audio.play().catch(() => {});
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
      console.log('[DEBUG ADMIN] Screenshot event received!');
      console.log('[DEBUG ADMIN] Full data object:', JSON.stringify({
        userId: data.userId,
        hasScreenshot: !!data.screenshot,
        screenshotLength: data.screenshot?.length,
        hasPageInfo: !!data.pageInfo,
        timestamp: data.timestamp,
        url: data.url,
        dimensions: data.dimensions
      }));
      console.log('[DEBUG ADMIN] Screenshot data type:', typeof data.screenshot);
      console.log('[DEBUG ADMIN] Screenshot data length:', data.screenshot?.length);
      console.log('[DEBUG ADMIN] Screenshot preview (first 100 chars):', data.screenshot?.substring(0, 100));
      
      // Find username from connected users
      const username = connectedUsers.find((u: User) => u.id === data.userId)?.username || 
                      data.userId;
      
      console.log('[DEBUG ADMIN] Username for userId', data.userId, ':', username);
      console.log('[DEBUG ADMIN] Updating screenshots state...');
      
      setScreenshots(prev => {
        const newScreenshots = {
          ...prev,
          [data.userId]: {
            ...data,
            username: username
          }
        };
        console.log('[DEBUG ADMIN] New screenshots state:', Object.keys(newScreenshots));
        return newScreenshots;
      });
      
      console.log('[DEBUG ADMIN] Showing toast notification...');
      toast({
        title: "Ekran Görüntüsü Alındı",
        description: `${username} kullanıcısından ekran görüntüsü alındı.`,
      });
      
      console.log('[DEBUG ADMIN] Screenshot processing complete');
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

  // Export chat transcript
  const exportChatTranscript = (format: 'txt' | 'json' | 'csv') => {
    if (!selectedUser || messages.length === 0) {
      toast({
        title: "Hata",
        description: "Dışa aktarılacak mesaj bulunamadı",
        variant: "destructive"
      });
      return;
    }

    const userMessages = messages.filter(m => 
      m.senderId === selectedUser.id || m.receiverId === selectedUser.id
    );

    let content = '';
    let filename = '';
    let mimeType = '';

    const timestamp = new Date().toISOString().replace(/[:]/g, '-').split('.')[0];

    switch(format) {
      case 'txt':
        filename = `chat_${selectedUser.username}_${timestamp}.txt`;
        mimeType = 'text/plain';
        content = userMessages.map(m => {
          const sender = m.isFromAdmin ? 'Admin' : selectedUser.username;
          const time = new Date(m.timestamp).toLocaleString('tr-TR');
          return `[${time}] ${sender}: ${m.content}`;
        }).join('\n');
        break;
      
      case 'json':
        filename = `chat_${selectedUser.username}_${timestamp}.json`;
        mimeType = 'application/json';
        content = JSON.stringify(userMessages, null, 2);
        break;
      
      case 'csv':
        filename = `chat_${selectedUser.username}_${timestamp}.csv`;
        mimeType = 'text/csv';
        content = 'Tarih,Gönderen,Mesaj,Tür\n';
        content += userMessages.map(m => {
          const sender = m.isFromAdmin ? 'Admin' : selectedUser.username;
          const time = new Date(m.timestamp).toLocaleString('tr-TR');
          return `"${time}","${sender}","${m.content.replace(/"/g, '""')}","${m.messageType}"`;
        }).join('\n');
        break;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Başarılı",
      description: `Sohbet kaydı ${format.toUpperCase()} formatında dışa aktarıldı`
    });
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
      const response = await fetch('/api/upload', {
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
      const response = await fetch('/api/upload', {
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
      const response = await fetch('/api/upload', {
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

  const handleSavePayload = () => {
    if (!payloadCode.trim() || !newPayloadName.trim()) {
      toast({
        title: "Hata",
        description: "Payload adı ve kodu boş olamaz.",
        variant: "destructive"
      });
      return;
    }

    const newSavedPayloads = [...savedPayloads, { name: newPayloadName, code: payloadCode }];
    setSavedPayloads(newSavedPayloads);
    localStorage.setItem('adminSavedPayloads', JSON.stringify(newSavedPayloads));
    
    toast({
      title: "Payload Kaydedildi",
      description: `"${newPayloadName}" başarıyla kaydedildi.`,
    });
    
    setShowSavePayloadModal(false);
    setNewPayloadName("");
  };

  const handleDeletePayload = (index: number) => {
    const newSavedPayloads = savedPayloads.filter((_, i) => i !== index);
    setSavedPayloads(newSavedPayloads);
    localStorage.setItem('adminSavedPayloads', JSON.stringify(newSavedPayloads));
    
    toast({
      title: "Payload Silindi",
      description: "Kayıtlı payload başarıyla silindi.",
    });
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
    
    console.log('[DEBUG ADMIN CLIENT] Requesting screenshot for user:', selectedUser.id, selectedUser.username);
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
    <>
      {/* Analytics Dashboard Modal */}
      <Dialog open={showDashboard} onOpenChange={setShowDashboard}>
        <DialogContent className="max-w-4xl bg-gray-800 text-white">
          <DialogHeader>
            <DialogTitle>Chat Analytics Dashboard</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
            <Card className="bg-gray-700 border-gray-600">
              <CardContent className="p-4">
                <div className="text-2xl font-bold">{connectedUsers.length}</div>
                <div className="text-sm text-gray-400">Toplam Kullanıcı</div>
              </CardContent>
            </Card>
            <Card className="bg-gray-700 border-gray-600">
              <CardContent className="p-4">
                <div className="text-2xl font-bold">{connectedUsers.filter(u => u.isOnline).length}</div>
                <div className="text-sm text-gray-400">Çevrimiçi</div>
              </CardContent>
            </Card>
            <Card className="bg-gray-700 border-gray-600">
              <CardContent className="p-4">
                <div className="text-2xl font-bold">{messages.length}</div>
                <div className="text-sm text-gray-400">Toplam Mesaj</div>
              </CardContent>
            </Card>
            <Card className="bg-gray-700 border-gray-600">
              <CardContent className="p-4">
                <div className="text-2xl font-bold">
                  {Object.values(unreadMessages).reduce((a, b) => a + b, 0)}
                </div>
                <div className="text-sm text-gray-400">Okunmamış</div>
              </CardContent>
            </Card>
          </div>
          
          <div className="mt-6">
            <h3 className="text-lg font-semibold mb-4">Son 24 Saat Aktivite</h3>
            <div className="bg-gray-700 rounded-lg p-4">
              <div className="space-y-2">
                {messages.slice(-10).map((msg, idx) => (
                  <div key={idx} className="flex justify-between text-sm">
                    <span className="text-gray-400">
                      {msg.isFromAdmin ? 'Admin' : 
                        connectedUsers.find(u => u.id === msg.senderId)?.username || 'Bilinmeyen'}
                    </span>
                    <span className="text-gray-500">
                      {new Date(msg.timestamp).toLocaleTimeString('tr-TR')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    {/* Show loading while checking authentication */}
    {isAuthenticated === null && (
      <div className="min-h-screen bg-gradient-to-br from-primary/20 via-background to-accent/20 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Yükleniyor...</p>
        </div>
      </div>
    )}

    {/* Show login form if not authenticated */}
    {!isAuthenticated && isAuthenticated !== null && (
      <AdminLogin onLogin={() => setIsAuthenticated(true)} />
    )}

    {/* Show admin panel if authenticated */}
    {isAuthenticated && (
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
        
        <div className="px-6 py-2 space-y-2">
          <Button 
            variant="outline" 
            size="sm" 
            className="w-full"
            onClick={() => setShowDashboard(true)}
            data-testid="button-dashboard"
          >
            Analytics Dashboard
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            className="w-full"
            onClick={() => setShowSearchModal(true)}
            data-testid="button-search-messages"
          >
            Mesaj Ara
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            className="w-full"
            onClick={() => window.location.href = '/extensions'}
            data-testid="button-extensions"
          >
            🛡️ Chrome Extension Control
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
                    <div className="relative">
                      <Avatar className="w-10 h-10">
                        <AvatarFallback className="bg-gradient-to-br from-primary to-accent text-white">
                          {user.username.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-card ${
                        user.isOnline ? 'bg-green-500' : 'bg-gray-500'
                      }`} />
                    </div>
                    <div>
                      <div className="font-medium text-sm">{user.username}</div>
                      <div className="text-xs text-muted-foreground">ID: {user.id.slice(0, 8)}...</div>
                      {user.url && (
                        <div className="text-xs text-muted-foreground truncate max-w-64" title={user.url}>
                          📍 {(() => {
                            try {
                              const url = new URL(user.url);
                              // Tam URL'yi göster (host + pathname + search + hash)
                              const fullPath = url.pathname + (url.search || '') + (url.hash || '');
                              // Eğer sadece "/" ise host'u göster, değilse tam path'i göster
                              if (fullPath === '/' || fullPath === '') {
                                return url.host;
                              } else {
                                return url.host + fullPath;
                              }
                            } catch {
                              // URL geçersizse ham URL'yi göster
                              return user.url;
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
                            console.log('[DEBUG ADMIN CLIENT] Requesting screenshot for user:', user.id, user.username);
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
                
                {savedPayloads.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium mb-2">Kayıtlı Payload'lar</label>
                    <ScrollArea className="h-32">
                      <div className="grid grid-cols-2 gap-2">
                        {savedPayloads.map((payload, index) => (
                          <div key={index} className="relative group">
                            <Button
                              variant="outline"
                              className="p-3 h-auto text-left justify-start w-full"
                              onClick={() => setPayloadCode(payload.code)}
                              data-testid={`button-saved-payload-${index}`}
                            >
                              <div className="pr-6">
                                <div className="font-medium text-sm">{payload.name}</div>
                                <div className="text-xs text-muted-foreground truncate">{payload.code}</div>
                              </div>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => handleDeletePayload(index)}
                              data-testid={`button-delete-payload-${index}`}
                            >
                              <Trash className="w-3 h-3 text-destructive" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}
                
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
                
                <div className="flex justify-between">
                  <Button 
                    variant="secondary" 
                    onClick={() => setShowSavePayloadModal(true)} 
                    disabled={!payloadCode.trim()}
                    data-testid="button-save-payload"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Kaydet
                  </Button>
                  <div className="flex space-x-3">
                    <Button variant="outline" onClick={() => setShowPayloadModal(false)} data-testid="button-cancel-payload">
                      İptal
                    </Button>
                    <Button onClick={handleSendPayload} disabled={!selectedUser} data-testid="button-confirm-send-payload">
                      <Code className="w-4 h-4 mr-2" />
                      Payload Gönder
                    </Button>
                  </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
          
          {/* Save Payload Modal */}
          <Dialog open={showSavePayloadModal} onOpenChange={setShowSavePayloadModal}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Payload'ı Kaydet</DialogTitle>
                <DialogDescription>
                  Bu payload'ı daha sonra kullanmak üzere kaydedin.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="payload-name">Payload Adı</Label>
                  <Input
                    id="payload-name"
                    placeholder="Örn: Kullanıcı Bilgilerini Al"
                    value={newPayloadName}
                    onChange={(e) => setNewPayloadName(e.target.value)}
                    data-testid="input-payload-name"
                  />
                </div>
                <div>
                  <Label htmlFor="payload-preview">Kod Önizlemesi</Label>
                  <Textarea
                    id="payload-preview"
                    className="font-mono text-xs"
                    rows={4}
                    value={payloadCode}
                    readOnly
                    disabled
                  />
                </div>
                <div className="flex justify-end space-x-3">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setShowSavePayloadModal(false);
                      setNewPayloadName("");
                    }}
                    data-testid="button-cancel-save"
                  >
                    İptal
                  </Button>
                  <Button 
                    onClick={handleSavePayload}
                    disabled={!newPayloadName.trim() || !payloadCode.trim()}
                    data-testid="button-confirm-save"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Kaydet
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
                
                <Button 
                  variant={blockedUsers.has(selectedUser.id) ? "destructive" : "ghost"} 
                  size="sm" 
                  onClick={() => {
                    const newBlockedUsers = new Set(blockedUsers);
                    if (blockedUsers.has(selectedUser.id)) {
                      newBlockedUsers.delete(selectedUser.id);
                      toast({
                        title: "Kullanıcı Engeli Kaldırıldı",
                        description: `${selectedUser.username} artık mesaj gönderebilir.`
                      });
                    } else {
                      newBlockedUsers.add(selectedUser.id);
                      toast({
                        title: "Kullanıcı Engellendi",
                        description: `${selectedUser.username} artık mesaj gönderemez.`,
                        variant: "destructive"
                      });
                    }
                    setBlockedUsers(newBlockedUsers);
                    if (socket) {
                      socket.emit('blockUser', { 
                        userId: selectedUser.id, 
                        blocked: !blockedUsers.has(selectedUser.id) 
                      });
                    }
                  }}
                  title={blockedUsers.has(selectedUser.id) ? "Engeli Kaldır" : "Kullanıcıyı Engelle"} 
                  data-testid="button-block-user"
                >
                  <Ban className="w-4 h-4" />
                </Button>
                
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => {
                    if (selectedUser) {
                      setCurrentUserNote(userNotes[selectedUser.id] || "");
                      setShowUserNotesModal(true);
                    }
                  }}
                  title="Not Ekle" 
                  data-testid="button-add-note"
                >
                  <StickyNote className="w-4 h-4" />
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    if (messages.length === 0) {
                      toast({
                        title: "Mesaj Yok",
                        description: "Dışa aktaracak mesaj bulunmuyor.",
                        variant: "destructive"
                      });
                      return;
                    }
                    const chatHistory = messages.map(msg => ({
                      sender: msg.isFromAdmin ? "Admin" : msg.senderUsername || "User",
                      content: msg.content,
                      type: msg.messageType,
                      time: new Date(msg.timestamp).toLocaleString('tr-TR')
                    }));
                    const blob = new Blob([JSON.stringify(chatHistory, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `chat-${selectedUser.username}-${Date.now()}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast({
                      title: "Sohbet Dışa Aktarıldı",
                      description: "Sohbet geçmişi başarıyla indirildi."
                    });
                  }}
                  title="Sohbeti Dışa Aktar"
                  data-testid="button-export-chat"
                >
                  <FileDown className="w-4 h-4" />
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const newTheme = widgetTheme === "light" ? "dark" : "light";
                    setWidgetTheme(newTheme);
                    if (socket) {
                      socket.emit('setWidgetTheme', { 
                        userId: selectedUser.id, 
                        theme: newTheme 
                      });
                    }
                    toast({
                      title: "Tema Değiştirildi",
                      description: `Widget teması ${newTheme === "light" ? "açık" : "koyu"} olarak ayarlandı.`
                    });
                  }}
                  title="Widget Temasını Değiştir"
                  data-testid="button-toggle-theme"
                >
                  <Palette className="w-4 h-4" />
                </Button>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" title="Sohbeti Dışa Aktar" data-testid="button-export-chat">
                      <FileDown className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => exportChatTranscript('txt')}>
                      Metin Dosyası (.txt)
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => exportChatTranscript('json')}>
                      JSON Dosyası (.json)
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => exportChatTranscript('csv')}>
                      CSV Dosyası (.csv)
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                
                <div className="flex items-center space-x-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <Switch
                      checked={soundEnabled}
                      onCheckedChange={setSoundEnabled}
                      data-testid="switch-sound"
                    />
                    <Volume2 className="w-4 h-4" />
                  </label>
                  {soundEnabled && (
                    <div className="flex items-center space-x-2">
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={soundVolume}
                        onChange={(e) => setSoundVolume(parseFloat(e.target.value))}
                        className="w-20 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                        title={`Ses Seviyesi: ${Math.round(soundVolume * 100)}%`}
                      />
                      <span className="text-xs text-muted-foreground">
                        {Math.round(soundVolume * 100)}%
                      </span>
                    </div>
                  )}
                </div>
                
                <Button variant="ghost" size="sm" onClick={handleVibrateUser} title="Titreşim Gönder" data-testid="button-vibrate-user">
                  <Smartphone className="w-4 h-4" />
                </Button>
                
                <Button variant="ghost" size="sm" onClick={handleStartChat} title="Sohbet Başlat" data-testid="button-start-chat">
                  <Play className="w-4 h-4" />
                </Button>
                
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => {
                    if (screenshots[selectedUser.id]) {
                      setSelectedScreenshot(screenshots[selectedUser.id]);
                      setShowScreenshotModal(true);
                    } else {
                      toast({
                        title: "Ekran Görüntüsü Yok",
                        description: "Bu kullanıcıdan henüz ekran görüntüsü alınmamış.",
                        variant: "destructive"
                      });
                    }
                  }}
                  title="Son Ekran Görüntüsünü Görüntüle"
                  data-testid="button-view-last-screenshot"
                >
                  <Image className="w-4 h-4" />
                </Button>
              </div>
            </div>
            
            {/* Search Bar */}
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Mesajlarda ara..."
                  value={messageSearch}
                  onChange={(e) => setMessageSearch(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-messages"
                />
              </div>
            </div>
            
            {/* Messages Area */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {messages
                  .filter(msg => 
                    messageSearch === "" || 
                    msg.content.toLowerCase().includes(messageSearch.toLowerCase())
                  )
                  .map((message) => (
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
                      <div className="flex items-center justify-between mt-1">
                        <div className={`text-xs ${message.isFromAdmin ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                          {new Date(message.timestamp).toLocaleTimeString('tr-TR', { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          })}
                        </div>
                        <div className="flex items-center gap-1">
                          {message.isFromAdmin && readReceipts[message.id] && (
                            <CheckCheck className="w-3 h-3 text-green-500" />
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 p-0"
                            onClick={() => {
                              if (socket) {
                                socket.emit('deleteMessage', { messageId: message.id });
                                setMessages(prev => prev.filter(m => m.id !== message.id));
                                toast({
                                  title: "Mesaj Silindi",
                                  description: "Mesaj başarıyla silindi."
                                });
                              }
                            }}
                            data-testid={`button-delete-message-${message.id}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
            
            {/* Quick Replies */}
            {quickReplies.length > 0 && (
              <div className="px-4 py-2 border-t border-border bg-muted/30">
                <div className="flex gap-2 overflow-x-auto">
                  {quickReplies.map((reply, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      size="sm"
                      onClick={() => setNewMessage(reply)}
                      className="whitespace-nowrap text-xs"
                      data-testid={`button-quick-reply-${index}`}
                    >
                      {reply}
                    </Button>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowQuickRepliesModal(true)}
                    className="whitespace-nowrap text-xs"
                    data-testid="button-edit-quick-replies"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Düzenle
                  </Button>
                </div>
              </div>
            )}
            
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

      {/* Quick Replies Modal */}
      <Dialog open={showQuickRepliesModal} onOpenChange={setShowQuickRepliesModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hızlı Cevapları Düzenle</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {quickReplies.map((reply, index) => (
              <div key={index} className="flex gap-2">
                <Input
                  value={reply}
                  onChange={(e) => {
                    const newReplies = [...quickReplies];
                    newReplies[index] = e.target.value;
                    setQuickReplies(newReplies);
                  }}
                  data-testid={`input-quick-reply-${index}`}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setQuickReplies(quickReplies.filter((_, i) => i !== index));
                  }}
                  data-testid={`button-remove-quick-reply-${index}`}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              onClick={() => setQuickReplies([...quickReplies, ""])}
              className="w-full"
              data-testid="button-add-quick-reply"
            >
              <Plus className="w-4 h-4 mr-2" />
              Yeni Hızlı Cevap Ekle
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* User Notes Modal */}
      <Dialog open={showUserNotesModal} onOpenChange={setShowUserNotesModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedUser?.username} Hakkında Notlar
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Textarea
              placeholder="Bu kullanıcı hakkında notlarınızı yazın..."
              value={userNotes[selectedUser?.id || ""] || ""}
              onChange={(e) => {
                if (selectedUser) {
                  setUserNotes(prev => ({
                    ...prev,
                    [selectedUser.id]: e.target.value
                  }));
                }
              }}
              className="min-h-[150px]"
              data-testid="textarea-user-notes"
            />
            <Button
              onClick={() => {
                toast({
                  title: "Not Kaydedildi",
                  description: "Kullanıcı notu başarıyla kaydedildi."
                });
                setShowUserNotesModal(false);
              }}
              className="w-full"
              data-testid="button-save-notes"
            >
              Kaydet
            </Button>
          </div>
        </DialogContent>
      </Dialog>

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
              {selectedScreenshot.screenshot ? (
                <div className="border rounded-lg overflow-hidden">
                  <img 
                    src={selectedScreenshot.screenshot} 
                    alt="User Screenshot" 
                    className="w-full h-auto"
                    style={{ maxHeight: '70vh', objectFit: 'contain' }}
                  />
                </div>
              ) : (
                <div className="border rounded-lg p-8 bg-muted/50">
                  <div className="text-center space-y-2">
                    <p className="text-muted-foreground">Ekran görüntüsü alınamadı</p>
                    {selectedScreenshot.pageInfo && (
                      <div className="text-sm space-y-1">
                        <p>URL: {selectedScreenshot.pageInfo.url}</p>
                        <p>Başlık: {selectedScreenshot.pageInfo.title}</p>
                        <p>Boyut: {selectedScreenshot.pageInfo.dimensions?.width} x {selectedScreenshot.pageInfo.dimensions?.height}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Message Search Modal */}
      <Dialog open={showSearchModal} onOpenChange={setShowSearchModal}>
        <DialogContent className="bg-card text-card-foreground border-border max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              Mesaj Ara
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Mesajlarda ara..."
                value={messageSearchQuery}
                onChange={(e) => setMessageSearchQuery(e.target.value)}
                className="pl-10"
                data-testid="input-search-messages"
              />
            </div>
            
            <ScrollArea className="h-96 border border-border rounded-lg p-4">
              {messages
                .filter(msg => {
                  if (!messageSearchQuery) return false;
                  const query = messageSearchQuery.toLowerCase();
                  return msg.content?.toLowerCase().includes(query);
                })
                .map((msg) => {
                  const sender = msg.senderUsername || (msg.isFromAdmin ? 'Admin' : 'Unknown');
                  return (
                    <div key={msg.id} className="mb-4 p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-sm">{sender}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(msg.timestamp).toLocaleString('tr-TR')}
                        </span>
                      </div>
                      <div className="text-sm">{msg.content}</div>
                    </div>
                  );
                })}
              {messageSearchQuery && messages.filter(msg => msg.content?.toLowerCase().includes(messageSearchQuery.toLowerCase())).length === 0 && (
                <div className="text-center text-muted-foreground py-8">
                  Aramanızla eşleşen mesaj bulunamadı
                </div>
              )}
              {!messageSearchQuery && (
                <div className="text-center text-muted-foreground py-8">
                  Arama yapmak için bir kelime girin
                </div>
              )}
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    )}
    </>
  );
}
