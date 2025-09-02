import { type User, type InsertUser, type Message, type InsertMessage, type Group, type InsertGroup, type UserSettings, type InsertUserSettings } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  
  // Messages
  createMessage(message: InsertMessage): Promise<Message>;
  getMessagesByUsers(userId1: string, userId2?: string): Promise<Message[]>;
  getGroupMessages(groupId: string): Promise<Message[]>;
  deleteMessage(messageId: string): Promise<boolean>;
  
  // Groups
  createGroup(group: InsertGroup): Promise<Group>;
  getGroup(id: string): Promise<Group | undefined>;
  getAllGroups(): Promise<Group[]>;
  addUserToGroup(groupId: string, userId: string): Promise<boolean>;
  
  // User Settings
  getUserSettings(userId: string): Promise<UserSettings | undefined>;
  updateUserSettings(userId: string, settings: Partial<InsertUserSettings>): Promise<UserSettings>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private messages: Map<string, Message>;
  private groups: Map<string, Group>;
  private userSettings: Map<string, UserSettings>;

  constructor() {
    this.users = new Map();
    this.messages = new Map();
    this.groups = new Map();
    this.userSettings = new Map();
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { 
      ...insertUser, 
      id, 
      createdAt: new Date(),
      isOnline: true,
      socketId: insertUser.socketId || null,
      url: insertUser.url || null,
      endpoint: insertUser.endpoint || null
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  // Messages
  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = randomUUID();
    const message: Message = {
      ...insertMessage,
      id,
      timestamp: new Date(),
      senderId: insertMessage.senderId || null,
      receiverId: insertMessage.receiverId || null,
      groupId: insertMessage.groupId || null,
      messageType: insertMessage.messageType || 'text',
      isFromAdmin: insertMessage.isFromAdmin || false
    };
    this.messages.set(id, message);
    return message;
  }

  async getMessagesByUsers(userId1: string, userId2?: string): Promise<Message[]> {
    return Array.from(this.messages.values()).filter(msg => {
      if (msg.groupId) return false;
      if (!userId2) {
        return msg.senderId === userId1 || msg.receiverId === userId1;
      }
      return (msg.senderId === userId1 && msg.receiverId === userId2) ||
             (msg.senderId === userId2 && msg.receiverId === userId1);
    }).sort((a, b) => a.timestamp!.getTime() - b.timestamp!.getTime());
  }

  async getGroupMessages(groupId: string): Promise<Message[]> {
    return Array.from(this.messages.values()).filter(msg => msg.groupId === groupId)
      .sort((a, b) => a.timestamp!.getTime() - b.timestamp!.getTime());
  }
  
  async deleteMessage(messageId: string): Promise<boolean> {
    return this.messages.delete(messageId);
  }

  // Groups
  async createGroup(insertGroup: InsertGroup): Promise<Group> {
    const id = randomUUID();
    const group: Group = {
      ...insertGroup,
      id,
      createdAt: new Date(),
      members: insertGroup.members as string[] || []
    };
    this.groups.set(id, group);
    return group;
  }

  async getGroup(id: string): Promise<Group | undefined> {
    return this.groups.get(id);
  }

  async getAllGroups(): Promise<Group[]> {
    return Array.from(this.groups.values());
  }

  async addUserToGroup(groupId: string, userId: string): Promise<boolean> {
    const group = this.groups.get(groupId);
    if (!group) return false;
    
    if (!group.members?.includes(userId)) {
      group.members = [...(group.members || []), userId];
      this.groups.set(groupId, group);
    }
    return true;
  }

  // User Settings
  async getUserSettings(userId: string): Promise<UserSettings | undefined> {
    return this.userSettings.get(userId);
  }

  async updateUserSettings(userId: string, settings: Partial<InsertUserSettings>): Promise<UserSettings> {
    const existing = this.userSettings.get(userId);
    const updated: UserSettings = {
      userId,
      autoLoad: false,
      chatEnabled: false,
      settings: {},
      ...existing,
      ...settings,
    };
    
    // Ensure autoLoad is not undefined
    if (updated.autoLoad === undefined) {
      updated.autoLoad = false;
    }
    
    // Sync autoLoad with chatEnabled for backward compatibility
    if ('autoLoad' in settings) {
      updated.chatEnabled = settings.autoLoad;
    }
    
    this.userSettings.set(userId, updated);
    console.log(`UserSettings updated for ${userId}:`, updated);
    return updated;
  }
}

export const storage = new MemStorage();
