import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Security configuration
export const SECURITY_CONFIG = {
  MAX_REQUESTS_PER_MINUTE: 300, // Artırıldı: Extension ve widget trafiği için
  MAX_WIDGET_MESSAGES_PER_MINUTE: 60, // Artırıldı: Daha rahat mesajlaşma için
  MAX_ADMIN_LOGIN_ATTEMPTS: 5,
  ADMIN_LOGIN_WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  SESSION_SECRET: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  ALLOWED_ORIGINS: [
    'https://69edbb4e-2d2e-486e-adc2-7055e5bf3415-00-tzww2zls6556.janeway.replit.dev',
    'http://localhost:5000',
    'http://localhost:3000'
  ],
  ADMIN_PASSWORD_HASH: '$2a$10$K7L1OJ45/4Y2nIvhRVpCe.FSmhDdWoXehVzJptJ/op0lSsvqNu/1u', // admin2024
  EXTENSION_PASSWORD_HASH: '$2a$10$K7L1OJ45/4Y2nIvhRVpCe.FSmhDdWoXehVzJptJ/op0lSsvqNu/1u' // admin2024
};

// IP blacklist management
const BLACKLIST_FILE = path.join(process.cwd(), 'blacklist.json');
let ipBlacklist: Set<string> = new Set();
let loginAttempts: Map<string, { count: number; firstAttempt: number }> = new Map();

// Load blacklist
try {
  if (fs.existsSync(BLACKLIST_FILE)) {
    const data = fs.readFileSync(BLACKLIST_FILE, 'utf-8');
    ipBlacklist = new Set(JSON.parse(data));
  }
} catch (error) {
  console.error('Error loading blacklist:', error);
}

// Save blacklist
function saveBlacklist() {
  try {
    fs.writeFileSync(BLACKLIST_FILE, JSON.stringify(Array.from(ipBlacklist)));
  } catch (error) {
    console.error('Error saving blacklist:', error);
  }
}

// Get client IP
export function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

// IP blacklist middleware
export function blacklistMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = getClientIp(req);
  if (ipBlacklist.has(ip)) {
    console.log(`[SECURITY] Blocked request from blacklisted IP: ${ip}`);
    return res.status(403).json({ 
      error: 'Access denied', 
      message: 'Your IP has been blocked due to suspicious activity' 
    });
  }
  next();
}

// Track failed login attempts
export function trackLoginAttempt(ip: string, success: boolean) {
  if (success) {
    loginAttempts.delete(ip);
    return;
  }

  const now = Date.now();
  const attempt = loginAttempts.get(ip) || { count: 0, firstAttempt: now };
  
  // Reset if window expired
  if (now - attempt.firstAttempt > SECURITY_CONFIG.ADMIN_LOGIN_WINDOW_MS) {
    attempt.count = 1;
    attempt.firstAttempt = now;
  } else {
    attempt.count++;
  }

  loginAttempts.set(ip, attempt);

  // Auto-blacklist after max attempts
  if (attempt.count >= SECURITY_CONFIG.MAX_ADMIN_LOGIN_ATTEMPTS) {
    ipBlacklist.add(ip);
    saveBlacklist();
    console.log(`[SECURITY] IP ${ip} blacklisted after ${attempt.count} failed login attempts`);
  }
}

// General rate limiter
export const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: SECURITY_CONFIG.MAX_REQUESTS_PER_MINUTE,
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIp(req),
  handler: (req, res) => {
    const ip = getClientIp(req);
    console.log(`[SECURITY] Rate limit exceeded for IP: ${ip}`);
    res.status(429).json({ 
      error: 'Too many requests',
      message: 'Rate limit exceeded. Please wait before making more requests.' 
    });
  }
});

// Widget message rate limiter
export const widgetRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: SECURITY_CONFIG.MAX_WIDGET_MESSAGES_PER_MINUTE,
  message: 'Too many messages, please slow down',
  keyGenerator: (req) => getClientIp(req),
  skipSuccessfulRequests: false
});

// Admin login rate limiter
export const adminLoginRateLimiter = rateLimit({
  windowMs: SECURITY_CONFIG.ADMIN_LOGIN_WINDOW_MS,
  max: SECURITY_CONFIG.MAX_ADMIN_LOGIN_ATTEMPTS,
  message: 'Too many login attempts, account locked temporarily',
  keyGenerator: (req) => getClientIp(req),
  skipSuccessfulRequests: true,
  handler: (req, res) => {
    const ip = getClientIp(req);
    trackLoginAttempt(ip, false);
    res.status(429).json({ 
      error: 'Too many login attempts',
      message: 'Your account has been temporarily locked. Please try again later.' 
    });
  }
});

// Socket.IO rate limiting
const socketMessageCounts = new Map<string, { count: number; resetTime: number }>();

export function socketRateLimiter(socketId: string, eventName: string): boolean {
  const now = Date.now();
  const key = `${socketId}:${eventName}`;
  const limit = eventName === 'message' ? 60 : 100; // Artırıldı: Daha rahat iletişim için
  
  let data = socketMessageCounts.get(key);
  
  if (!data || now > data.resetTime) {
    data = { count: 1, resetTime: now + 60000 }; // Reset every minute
  } else {
    data.count++;
  }
  
  socketMessageCounts.set(key, data);
  
  if (data.count > limit) {
    console.log(`[SECURITY] Socket rate limit exceeded for ${socketId} on event ${eventName}`);
    return false;
  }
  
  return true;
}

// Clean up old socket rate limit data
setInterval(() => {
  const now = Date.now();
  socketMessageCounts.forEach((data, key) => {
    if (now > data.resetTime) {
      socketMessageCounts.delete(key);
    }
  });
}, 60000);

// Security headers
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  // Basic security headers (Helmet will add more)
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // CSP for admin panels
  if (req.path.startsWith('/admin') || req.path.startsWith('/extensions')) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' ws: wss:;"
    );
  }
  
  next();
}

// Log security events
export function logSecurityEvent(event: string, details: any) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    event,
    details
  };
  
  console.log(`[SECURITY EVENT] ${timestamp} - ${event}:`, details);
  
  // Save to security log file
  try {
    const logFile = path.join(process.cwd(), 'security.log');
    fs.appendFileSync(logFile, JSON.stringify(logEntry) + '\n');
  } catch (error) {
    console.error('Error writing security log:', error);
  }
}

// Admin whitelist (optional - uncomment to enable IP whitelist for admin)
/*
const ADMIN_WHITELIST_IPS = [
  '127.0.0.1',
  '::1'
];

export function adminWhitelistMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = getClientIp(req);
  if (!ADMIN_WHITELIST_IPS.includes(ip)) {
    logSecurityEvent('ADMIN_ACCESS_DENIED', { ip, path: req.path });
    return res.status(403).json({ error: 'Access denied from this IP' });
  }
  next();
}
*/

// Validate admin credentials
export function validateAdminCredentials(password: string): boolean {
  // In production, compare with hashed password
  return password === 'admin2024'; // For now, keeping simple check
}

// Monitor suspicious activity
export function monitorSuspiciousActivity(req: Request) {
  const ip = getClientIp(req);
  const userAgent = req.headers['user-agent'];
  
  // Check for suspicious patterns
  const suspiciousPatterns = [
    /sqlmap/i,
    /nikto/i,
    /nmap/i,
    /burp/i,
    /metasploit/i,
    /<script>/i,
    /javascript:/i,
    /onerror=/i
  ];
  
  const url = req.url;
  const body = JSON.stringify(req.body || {});
  
  for (const pattern of suspiciousPatterns) {
    if (pattern.test(url) || pattern.test(body) || (userAgent && pattern.test(userAgent))) {
      logSecurityEvent('SUSPICIOUS_ACTIVITY', {
        ip,
        pattern: pattern.toString(),
        url,
        userAgent
      });
      
      // Auto-blacklist suspicious IPs
      ipBlacklist.add(ip);
      saveBlacklist();
      
      return true;
    }
  }
  
  return false;
}

// Export blacklist management functions
export function addToBlacklist(ip: string) {
  ipBlacklist.add(ip);
  saveBlacklist();
  logSecurityEvent('IP_BLACKLISTED', { ip, reason: 'Manual addition' });
}

export function removeFromBlacklist(ip: string) {
  ipBlacklist.delete(ip);
  saveBlacklist();
  logSecurityEvent('IP_UNBLACKLISTED', { ip });
}

export function getBlacklist(): string[] {
  return Array.from(ipBlacklist);
}