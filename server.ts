import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import * as XLSX_NS from 'xlsx';

const XLSX = (XLSX_NS as any).default || XLSX_NS;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Initial Seed Data
const initialData = {
  shopProfile: {
    name: "Ravi Chicken Center",
    kannadaName: "ರವಿ ಚಿಕನ್ ಸೆಂಟರ್",
    ownerName: "Ravi Kumar",
    phone: "+91 98801 23456",
    address: "Main Market Road, Bengaluru, Karnataka",
    pincode: "560001",
    tagline: "Fresh, Tender & Hygienic Chicken Daily"
  },
  settings: {
    defaultRateAdjustment: 0,
    mtWeightRule: "deduct_per_kg", // deduct_per_kg, fixed_deduction, none
    defaultMtDeduction: 0.5, // e.g. 500g per crate or basket
    currencySymbol: "₹"
  },
  categories: [
    { id: 'cat-1', name: 'Boiler Chicken', kannadaName: 'ಬಾಯ್ಲರ್ ಕೋಳಿ', active: true },
    { id: 'cat-2', name: 'Natti Chicken', kannadaName: 'ನಾಟಿ ಕೋಳಿ', active: true },
    { id: 'cat-3', name: 'Chicken Liver', kannadaName: 'ಚಿಕನ್ ಲಿವರ್', active: true },
    { id: 'cat-4', name: 'Chicken Gizzard', kannadaName: 'ಚಿಕನ್ ಗಿಜರ್ಡ್', active: true },
    { id: 'cat-5', name: 'Boneless / Breast', kannadaName: 'ಬೋನ್ಲೆಸ್', active: true }
  ],
  mediators: [],
  purchases: [],
  bills: [],
  sales: [],
  expenses: [],
  payments: [],
  auditLogs: []
};

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const fileContent = fs.readFileSync(DATA_FILE, 'utf-8');
      return JSON.parse(fileContent);
    }
  } catch (e) {
    console.error('Error loading data, using defaults', e);
  }
  saveData(initialData);
  return initialData;
}

function saveData(data: any) {
  const tmpFile = DATA_FILE + '.tmp';
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (e) {
    console.error('Error saving data', e);
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // Ignore cleanup error
    }
  }
}

let db = loadData();

// Helper to round to 2 decimal places safely
function round2(val: number): number {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

// Collision-safe unique ID generator
function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

// Consistent local YYYY-MM-DD date string
function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Short-window duplicate submission prevention
const recentSubmissions = new Map<string, number>();
const DUPLICATE_WINDOW_MS = 5000;
function isDuplicateSubmission(signature: string): boolean {
  const now = Date.now();
  // Opportunistic cleanup
  if (recentSubmissions.size > 100) {
    for (const [k, ts] of recentSubmissions.entries()) {
      if (now - ts > DUPLICATE_WINDOW_MS) recentSubmissions.delete(k);
    }
  }
  const prev = recentSubmissions.get(signature);
  if (prev && now - prev < DUPLICATE_WINDOW_MS) {
    return true;
  }
  recentSubmissions.set(signature, now);
  return false;
}

// Helper to persist audit log before writing to disk
function logAuditAndSave(action: string, user: string, details: string) {
  if (!db.auditLogs) db.auditLogs = [];
  db.auditLogs.unshift({
    id: makeId('log'),
    timestamp: new Date().toISOString(),
    action,
    user,
    details
  });
  if (db.auditLogs.length > 200) db.auditLogs = db.auditLogs.slice(0, 200);
  saveData(db);
}

// Helper to recalculate a bill's payment status from its payments
function recalcBillPaymentStatus(billId: string) {
  if (!billId) return;
  const bill = (db.bills || []).find((b: any) => b.id === billId);
  if (!bill) return;
  const billPayments = (db.payments || []).filter((pay: any) => pay.billId === billId);
  const totalPaidForBill = round2(billPayments.reduce((acc: number, pay: any) => acc + Number(pay.amount || 0), 0));
  const billTarget = Number(bill.acceptedAmount ?? bill.mediatorBillAmount ?? 0);
  if (billTarget > 0 && totalPaidForBill >= billTarget) {
    bill.paymentStatus = 'Paid';
  } else if (totalPaidForBill > 0) {
    bill.paymentStatus = 'Partly Paid';
  } else {
    bill.paymentStatus = 'Not Paid';
  }
}

// --- Secure PIN Authentication & Session Helpers ---
const PIN_REGEX = /^\d{4}$/;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 2 * 60 * 1000; // 2 minutes temporary lockout
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface SessionRecord {
  createdAt: number;
  expiresAt: number;
}

interface RateLimitState {
  failedAttempts: number;
  lockedUntil: number;
}

const sessions = new Map<string, SessionRecord>();
const rateLimits = new Map<string, RateLimitState>();

function getClientKey(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'local';
}

function getRateLimit(key: string): RateLimitState {
  const existing = rateLimits.get(key);
  if (!existing) {
    return { failedAttempts: 0, lockedUntil: 0 };
  }
  if (existing.lockedUntil > 0 && Date.now() >= existing.lockedUntil) {
    rateLimits.delete(key);
    return { failedAttempts: 0, lockedUntil: 0 };
  }
  return existing;
}

function getLockedSecondsRemaining(key: string): number {
  const state = getRateLimit(key);
  if (state.lockedUntil <= Date.now()) return 0;
  return Math.ceil((state.lockedUntil - Date.now()) / 1000);
}

function recordFailedAttempt(key: string): { attemptsRemaining: number; lockedSecondsRemaining: number } {
  const state = getRateLimit(key);
  const failedAttempts = state.failedAttempts + 1;
  if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCKOUT_MS;
    rateLimits.set(key, { failedAttempts, lockedUntil });
    return { attemptsRemaining: 0, lockedSecondsRemaining: Math.ceil(LOCKOUT_MS / 1000) };
  }
  rateLimits.set(key, { failedAttempts, lockedUntil: 0 });
  return { attemptsRemaining: MAX_FAILED_ATTEMPTS - failedAttempts, lockedSecondsRemaining: 0 };
}

function clearRateLimit(key: string) {
  rateLimits.delete(key);
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPin(pin: string, storedHash: string | undefined): boolean {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(pin, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function isPinConfigured(): boolean {
  return Boolean(db.auth && typeof db.auth.pinHash === 'string' && db.auth.pinHash.includes(':'));
}

function createSession(): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, { createdAt: now, expiresAt: now + SESSION_TTL_MS });
  return token;
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please unlock with your PIN.' });
  }
  const session = sessions.get(token);
  if (!session || Date.now() >= session.expiresAt) {
    if (session) sessions.delete(token);
    return res.status(401).json({ error: 'Session expired. Please enter your PIN again.' });
  }
  next();
}

// API Routes

// Public Auth Routes
app.get('/api/auth/status', (req, res) => {
  const clientKey = getClientKey(req);
  res.json({
    isPinConfigured: isPinConfigured(),
    lockedSecondsRemaining: getLockedSecondsRemaining(clientKey)
  });
});

app.post('/api/auth/setup', (req, res) => {
  if (isPinConfigured()) {
    return res.status(403).json({ error: 'PIN is already set up. Please sign in.' });
  }
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  const confirmPin = typeof req.body?.confirmPin === 'string' ? req.body.confirmPin.trim() : '';

  if (!PIN_REGEX.test(pin)) {
    return res.status(400).json({ error: 'PIN must be exactly 4 digits.' });
  }
  if (pin !== confirmPin) {
    return res.status(400).json({ error: 'Both PIN entries do not match.' });
  }

  db.auth = {
    pinHash: hashPin(pin),
    updatedAt: new Date().toISOString()
  };
  logAuditAndSave('SETUP_PIN', 'Owner', 'Completed first-time owner PIN setup.');
  clearRateLimit(getClientKey(req));
  const token = createSession();
  res.status(201).json({ success: true, token });
});

app.post('/api/auth/login', (req, res) => {
  const clientKey = getClientKey(req);
  const lockedSec = getLockedSecondsRemaining(clientKey);
  if (lockedSec > 0) {
    return res.status(429).json({
      error: `Too many incorrect attempts. Try again in ${lockedSec} seconds.`,
      lockedSecondsRemaining: lockedSec
    });
  }

  if (!isPinConfigured()) {
    return res.status(400).json({
      error: 'No PIN has been set up yet. Please create your 4-digit PIN first.',
      needsSetup: true
    });
  }

  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (!PIN_REGEX.test(pin)) {
    return res.status(400).json({ error: 'Please enter a valid 4-digit numeric PIN.' });
  }

  if (!verifyPin(pin, db.auth?.pinHash)) {
    const result = recordFailedAttempt(clientKey);
    if (result.lockedSecondsRemaining > 0) {
      return res.status(429).json({
        error: `Too many incorrect attempts. Locked for ${result.lockedSecondsRemaining} seconds.`,
        attemptsRemaining: 0,
        lockedSecondsRemaining: result.lockedSecondsRemaining
      });
    }
    return res.status(401).json({
      error: `Incorrect PIN. ${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? '' : 's'} remaining.`,
      attemptsRemaining: result.attemptsRemaining,
      lockedSecondsRemaining: 0
    });
  }

  clearRateLimit(clientKey);
  const token = createSession();
  res.json({ success: true, token });
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) sessions.delete(token);
  res.json({ success: true });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ authenticated: true });
});

app.post('/api/auth/change-pin', requireAuth, (req, res) => {
  const clientKey = getClientKey(req);
  const lockedSec = getLockedSecondsRemaining(clientKey);
  if (lockedSec > 0) {
    return res.status(429).json({
      error: `Too many incorrect attempts. Try again in ${lockedSec} seconds.`,
      lockedSecondsRemaining: lockedSec
    });
  }

  if (!isPinConfigured()) {
    return res.status(400).json({ error: 'PIN is not set up yet.' });
  }

  const currentPin = typeof req.body?.currentPin === 'string' ? req.body.currentPin.trim() : '';
  const newPin = typeof req.body?.newPin === 'string' ? req.body.newPin.trim() : '';
  const confirmNewPin = typeof req.body?.confirmNewPin === 'string' ? req.body.confirmNewPin.trim() : '';

  if (!PIN_REGEX.test(currentPin)) {
    return res.status(400).json({ error: 'Current PIN must be 4 digits.' });
  }
  if (!PIN_REGEX.test(newPin)) {
    return res.status(400).json({ error: 'New PIN must be exactly 4 digits.' });
  }
  if (newPin !== confirmNewPin) {
    return res.status(400).json({ error: 'New PIN entries do not match.' });
  }

  if (!verifyPin(currentPin, db.auth?.pinHash)) {
    const result = recordFailedAttempt(clientKey);
    if (result.lockedSecondsRemaining > 0) {
      return res.status(429).json({
        error: `Too many incorrect attempts. Locked for ${result.lockedSecondsRemaining} seconds.`,
        attemptsRemaining: 0,
        lockedSecondsRemaining: result.lockedSecondsRemaining
      });
    }
    return res.status(403).json({
      error: `Current PIN is incorrect. ${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? '' : 's'} remaining.`,
      attemptsRemaining: result.attemptsRemaining,
      lockedSecondsRemaining: 0
    });
  }

  clearRateLimit(clientKey);
  db.auth = {
    pinHash: hashPin(newPin),
    updatedAt: new Date().toISOString()
  };
  logAuditAndSave('CHANGE_PIN', 'Owner', 'Updated owner login PIN.');
  res.json({ success: true });
});

// Protect all remaining /api/* endpoints with server-side session verification
app.use('/api', (req, res, next) => {
  if (
    req.path === '/auth/status' ||
    req.path === '/auth/setup' ||
    req.path === '/auth/login' ||
    req.path === '/auth/logout'
  ) {
    return next();
  }
  return requireAuth(req, res, next);
});

// Profile & Settings
app.get('/api/profile', (req, res) => {
  res.json({ shopProfile: db.shopProfile, settings: db.settings });
});

// Phonetic English-to-Kannada Transliteration Proxy
app.get('/api/transliterate', async (req, res) => {
  const rawText = typeof req.query.text === 'string' ? req.query.text.trim() : '';
  if (!rawText) {
    return res.json({ text: '', kannada: '', suggestions: [] });
  }
  const text = rawText.slice(0, 120);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = new URL('https://inputtools.google.com/request');
    url.searchParams.set('text', text);
    url.searchParams.set('itc', 'kn-t-i0-und');
    url.searchParams.set('num', '3');
    url.searchParams.set('cp', '0');
    url.searchParams.set('cs', '1');
    url.searchParams.set('ie', 'utf-8');
    url.searchParams.set('oe', 'utf-8');

    const response = await fetch(url.toString(), { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Upstream HTTP ${response.status}`);
    }
    const data: any = await response.json();
    const candidates: string[] =
      Array.isArray(data) &&
      data[0] === 'SUCCESS' &&
      Array.isArray(data[1]) &&
      Array.isArray(data[1][0]) &&
      Array.isArray(data[1][0][1])
        ? data[1][0][1].filter((item: unknown): item is string => typeof item === 'string')
        : [];
    res.json({
      text,
      kannada: candidates[0] || '',
      suggestions: candidates
    });
  } catch (err) {
    res.status(502).json({
      error: 'Transliteration service unavailable',
      text,
      kannada: '',
      suggestions: []
    });
  } finally {
    clearTimeout(timeout);
  }
});

app.put('/api/profile', (req, res) => {
  const { name, kannadaName, ownerName, phone, address, pincode, tagline } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Shop name is required.' });
  }
  db.shopProfile = {
    ...db.shopProfile,
    name: String(name).trim(),
    kannadaName: kannadaName !== undefined ? String(kannadaName).trim() : db.shopProfile.kannadaName,
    ownerName: ownerName !== undefined ? String(ownerName).trim() : db.shopProfile.ownerName,
    phone: phone !== undefined ? String(phone).trim() : db.shopProfile.phone,
    address: address !== undefined ? String(address).trim() : db.shopProfile.address,
    pincode: pincode !== undefined ? String(pincode).trim() : db.shopProfile.pincode,
    tagline: tagline !== undefined ? String(tagline).trim() : db.shopProfile.tagline
  };
  logAuditAndSave('UPDATE_PROFILE', 'Owner', 'Updated shop profile details');
  res.json({ success: true, shopProfile: db.shopProfile });
});

app.put('/api/settings', (req, res) => {
  const body = req.body || {};
  db.settings = {
    ...db.settings,
    ...(body.defaultRateAdjustment !== undefined ? { defaultRateAdjustment: Number(body.defaultRateAdjustment) } : {}),
    ...(body.mtWeightRule !== undefined ? { mtWeightRule: String(body.mtWeightRule) } : {}),
    ...(body.defaultMtDeduction !== undefined ? { defaultMtDeduction: Number(body.defaultMtDeduction) } : {})
  };
  logAuditAndSave('UPDATE_SETTINGS', 'Owner', 'Updated calculation & system settings');
  res.json({ success: true, settings: db.settings });
});

// Categories
app.get('/api/categories', (req, res) => {
  res.json(db.categories || []);
});

app.post('/api/categories', (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Category name is required.' });
  const newCat = {
    id: 'cat-' + Date.now(),
    name,
    kannadaName: String(req.body?.kannadaName || name).trim(),
    active: true
  };
  if (!db.categories) db.categories = [];
  db.categories.push(newCat);
  logAuditAndSave('ADD_CATEGORY', 'Owner', `Added category: ${newCat.name}`);
  res.status(201).json(newCat);
});

// Mediators
app.get('/api/mediators', (req, res) => {
  const mediatorsWithBalances = (db.mediators || []).map((med: any) => {
    const medBills = (db.bills || []).filter((b: any) => b.mediatorId === med.id);
    const totalBilled = round2(medBills.reduce((acc: number, b: any) => acc + Number(b.acceptedAmount ?? b.mediatorBillAmount ?? 0), 0));
    const medPayments = (db.payments || []).filter((p: any) => p.mediatorId === med.id);
    const totalPaid = round2(medPayments.reduce((acc: number, p: any) => acc + Number(p.amount || 0), 0));
    const pendingBalance = round2(totalBilled - totalPaid);

    return {
      ...med,
      totalBilled,
      totalPaid,
      pendingBalance,
      purchaseCount: (db.purchases || []).filter((p: any) => p.mediatorId === med.id).length
    };
  });
  res.json(mediatorsWithBalances);
});

app.post('/api/mediators', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const phone = String(req.body?.phone || '').trim();
  if (!name) {
    return res.status(400).json({ error: 'Supplier / Mediator name is required.' });
  }
  const normalizedName = name.toLowerCase();
  const dup = (db.mediators || []).find(
    (m: any) =>
      String(m.name || '').trim().toLowerCase() === normalizedName &&
      String(m.phone || '').trim() === phone
  );
  if (dup) {
    return res.status(409).json({ error: 'A mediator with this name and phone number already exists.' });
  }
  const newMed = {
    id: makeId('med'),
    name,
    kannadaName: String(req.body?.kannadaName || '').trim() || name,
    phone,
    address: String(req.body?.address || '').trim(),
    status: req.body?.status === 'inactive' ? 'inactive' : 'active',
    notes: String(req.body?.notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  if (!db.mediators) db.mediators = [];
  db.mediators.push(newMed);
  logAuditAndSave('ADD_MEDIATOR', 'Owner', `Added mediator: ${newMed.name}`);
  res.status(201).json({ ...newMed, totalBilled: 0, totalPaid: 0, pendingBalance: 0, purchaseCount: 0 });
});

app.put('/api/mediators/:id', (req, res) => {
  const { id } = req.params;
  const index = (db.mediators || []).findIndex((m: any) => m.id === id);
  if (index === -1) return res.status(404).json({ error: 'Mediator not found' });
  const existing = db.mediators[index];
  const nextName = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  if (!nextName) return res.status(400).json({ error: 'Supplier / Mediator name is required.' });
  const nextPhone = req.body?.phone !== undefined ? String(req.body.phone).trim() : existing.phone;

  const dup = (db.mediators || []).find(
    (m: any) =>
      m.id !== id &&
      String(m.name || '').trim().toLowerCase() === nextName.toLowerCase() &&
      String(m.phone || '').trim() === nextPhone
  );
  if (dup) {
    return res.status(409).json({ error: 'Another mediator with this name and phone number already exists.' });
  }

  db.mediators[index] = {
    ...existing,
    name: nextName,
    kannadaName: req.body?.kannadaName !== undefined ? (String(req.body.kannadaName).trim() || nextName) : existing.kannadaName,
    phone: nextPhone,
    address: req.body?.address !== undefined ? String(req.body.address).trim() : existing.address,
    status: req.body?.status === 'inactive' ? 'inactive' : (req.body?.status === 'active' ? 'active' : existing.status),
    notes: req.body?.notes !== undefined ? String(req.body.notes).trim() : existing.notes,
    updatedAt: new Date().toISOString()
  };

  // Keep mediatorName synced across related purchases
  (db.purchases || []).forEach((p: any) => {
    if (p.mediatorId === id) {
      p.mediatorName = nextName;
    }
  });

  logAuditAndSave('UPDATE_MEDIATOR', 'Owner', `Updated mediator: ${db.mediators[index].name}`);
  res.json(db.mediators[index]);
});

app.delete('/api/mediators/:id', (req, res) => {
  const { id } = req.params;
  const existing = (db.mediators || []).find((m: any) => m.id === id);
  if (!existing) return res.status(404).json({ error: 'Mediator not found' });

  const hasPurchases = (db.purchases || []).some((p: any) => p.mediatorId === id);
  const hasBills = (db.bills || []).some((b: any) => b.mediatorId === id);
  const hasPayments = (db.payments || []).some((pay: any) => pay.mediatorId === id);

  if (hasPurchases || hasBills || hasPayments) {
    return res.status(409).json({
      error: 'Cannot delete a mediator with existing purchases, bills, or payments. Mark them Inactive instead to preserve records.'
    });
  }

  db.mediators = (db.mediators || []).filter((m: any) => m.id !== id);
  logAuditAndSave('DELETE_MEDIATOR', 'Owner', `Deleted mediator: ${existing.name}`);
  res.json({ success: true });
});

// Purchases
app.get('/api/purchases', (req, res) => {
  res.json(db.purchases || []);
});

app.post('/api/purchases', (req, res) => {
  const p = req.body || {};
  const grossWeight = Number(p.grossWeight);
  const mtWeight = Number(p.mtWeight || 0);
  const baseRate = Number(p.baseRate);
  const rateAdjustment = Number(p.rateAdjustment || 0);

  if (!p.mediatorId || isNaN(grossWeight) || grossWeight <= 0 || isNaN(baseRate) || baseRate <= 0 || isNaN(rateAdjustment)) {
    return res.status(400).json({ error: 'Please select a mediator and enter valid gross weight and base rate.' });
  }
  if (isNaN(mtWeight) || mtWeight < 0 || mtWeight >= grossWeight) {
    return res.status(400).json({ error: 'MT weight must be non-negative and less than gross weight.' });
  }

  const med = (db.mediators || []).find((m: any) => m.id === p.mediatorId);
  if (!med) {
    return res.status(400).json({ error: 'Selected mediator was not found.' });
  }
  const cat = (db.categories || []).find((c: any) => c.id === p.categoryId);

  const date = p.date || getTodayIso();
  const netWeight = round2(grossWeight - mtWeight);
  const finalRate = round2(baseRate + rateAdjustment);
  const totalAmount = round2(netWeight * finalRate);

  const dupSig = `purchase|${date}|${p.mediatorId}|${p.categoryId || ''}|${grossWeight}|${mtWeight}|${baseRate}|${totalAmount}`;
  if (isDuplicateSubmission(dupSig)) {
    return res.status(409).json({ error: 'Duplicate purchase entry detected. Please wait a moment before saving again.' });
  }

  const purchaseId = makeId('pur');
  const billId = makeId('bill');
  const newPurchase = {
    id: purchaseId,
    date,
    mediatorId: p.mediatorId,
    mediatorName: med.name || p.mediatorName || '',
    categoryId: p.categoryId || '',
    categoryName: cat?.name || p.categoryName || '',
    grossWeight: round2(grossWeight),
    mtWeight: round2(mtWeight),
    netWeight,
    baseRate: round2(baseRate),
    rateAdjustment: round2(rateAdjustment),
    finalRate,
    totalAmount,
    notes: String(p.notes || '').trim(),
    createdAt: new Date().toISOString()
  };

  if (!db.purchases) db.purchases = [];
  db.purchases.unshift(newPurchase);

  // Auto create corresponding bill entry for verification
  const newBill = {
    id: billId,
    purchaseId: newPurchase.id,
    mediatorId: p.mediatorId,
    mediatorWeight: netWeight,
    mediatorRate: finalRate,
    mediatorCutting: round2(rateAdjustment),
    mediatorBillAmount: totalAmount,
    shopCalculatedAmount: totalAmount,
    weightDifference: 0,
    amountDifference: 0,
    status: 'Matched',
    paymentStatus: 'Not Paid',
    acceptedAmount: totalAmount,
    notes: 'Auto-generated from purchase entry.'
  };
  if (!db.bills) db.bills = [];
  db.bills.unshift(newBill);

  logAuditAndSave('ADD_PURCHASE', 'Owner', `Recorded purchase of ${netWeight}kg from ${newPurchase.mediatorName} for ₹${totalAmount}`);
  res.status(201).json({ purchase: newPurchase, bill: newBill });
});

app.put('/api/purchases/:id', (req, res) => {
  const { id } = req.params;
  const index = (db.purchases || []).findIndex((p: any) => p.id === id);
  if (index === -1) return res.status(404).json({ error: 'Purchase not found' });

  const existing = db.purchases[index];
  const p = req.body || {};
  const grossWeight = p.grossWeight !== undefined ? Number(p.grossWeight) : Number(existing.grossWeight);
  const mtWeight = p.mtWeight !== undefined ? Number(p.mtWeight) : Number(existing.mtWeight);
  const baseRate = p.baseRate !== undefined ? Number(p.baseRate) : Number(existing.baseRate);
  const rateAdjustment = p.rateAdjustment !== undefined ? Number(p.rateAdjustment) : Number(existing.rateAdjustment);

  if (isNaN(grossWeight) || grossWeight <= 0 || isNaN(baseRate) || baseRate <= 0 || isNaN(rateAdjustment)) {
    return res.status(400).json({ error: 'Gross weight and base rate must be positive numbers.' });
  }
  if (isNaN(mtWeight) || mtWeight < 0 || mtWeight >= grossWeight) {
    return res.status(400).json({ error: 'MT weight must be non-negative and less than gross weight.' });
  }

  const nextMediatorId = p.mediatorId || existing.mediatorId;
  const med = (db.mediators || []).find((m: any) => m.id === nextMediatorId);
  if (!med) {
    return res.status(400).json({ error: 'Selected mediator was not found.' });
  }
  if (nextMediatorId !== existing.mediatorId) {
    const existingBill = (db.bills || []).find((b: any) => b.purchaseId === id);
    if (existingBill && (db.payments || []).some((pay: any) => pay.billId === existingBill.id)) {
      return res.status(409).json({
        error: 'Cannot change mediator for a purchase whose bill already has recorded payments.'
      });
    }
  }
  const cat = (db.categories || []).find((c: any) => c.id === (p.categoryId || existing.categoryId));

  const netWeight = round2(grossWeight - mtWeight);
  const finalRate = round2(baseRate + rateAdjustment);
  const totalAmount = round2(netWeight * finalRate);

  db.purchases[index] = {
    ...existing,
    date: p.date || existing.date,
    mediatorId: p.mediatorId || existing.mediatorId,
    mediatorName: p.mediatorName || med?.name || existing.mediatorName,
    categoryId: p.categoryId || existing.categoryId,
    categoryName: p.categoryName || cat?.name || existing.categoryName,
    grossWeight: round2(grossWeight),
    mtWeight: round2(mtWeight),
    netWeight,
    baseRate: round2(baseRate),
    rateAdjustment: round2(rateAdjustment),
    finalRate,
    totalAmount,
    notes: p.notes !== undefined ? String(p.notes).trim() : existing.notes,
    updatedAt: new Date().toISOString()
  };

  // Sync shop-calculated figure on associated bill without wiping mediator's submitted figures
  const bill = (db.bills || []).find((b: any) => b.purchaseId === id);
  if (bill) {
    bill.mediatorId = db.purchases[index].mediatorId;
    bill.shopCalculatedAmount = totalAmount;
    const medBillAmt = Number(bill.mediatorBillAmount || 0);
    bill.weightDifference = round2(Number(bill.mediatorWeight || 0) - netWeight);
    bill.amountDifference = round2(medBillAmt - totalAmount);
    if (Math.abs(bill.amountDifference) <= 5) {
      bill.status = 'Matched';
    } else {
      bill.status = bill.amountDifference > 0 ? 'Higher' : 'Lower';
    }
    recalcBillPaymentStatus(bill.id);
  }

  logAuditAndSave('UPDATE_PURCHASE', 'Owner', `Updated purchase ${id}: ${netWeight}kg for ₹${totalAmount}`);
  res.json(db.purchases[index]);
});

app.delete('/api/purchases/:id', (req, res) => {
  const { id } = req.params;
  const existing = (db.purchases || []).find((p: any) => p.id === id);
  if (!existing) return res.status(404).json({ error: 'Purchase not found.' });

  const relatedBill = (db.bills || []).find((b: any) => b.purchaseId === id);
  if (relatedBill) {
    const linkedPayments = (db.payments || []).filter((pay: any) => pay.billId === relatedBill.id);
    if (linkedPayments.length > 0) {
      return res.status(409).json({
        error: 'Cannot delete this purchase because payments have already been recorded against its bill. Delete those payments first.'
      });
    }
  }

  db.purchases = (db.purchases || []).filter((p: any) => p.id !== id);
  db.bills = (db.bills || []).filter((b: any) => b.purchaseId !== id);
  logAuditAndSave('DELETE_PURCHASE', 'Owner', `Deleted purchase ID ${id}`);
  res.json({ success: true });
});

// Bills & Comparison
app.get('/api/bills', (req, res) => {
  const enriched = (db.bills || []).map((b: any) => {
    const med = (db.mediators || []).find((m: any) => m.id === b.mediatorId);
    const pur = (db.purchases || []).find((p: any) => p.id === b.purchaseId);
    const billPayments = (db.payments || []).filter((p: any) => p.billId === b.id);
    const paidAmount = round2(billPayments.reduce((acc: number, p: any) => acc + Number(p.amount || 0), 0));
    const target = Number(b.acceptedAmount ?? b.mediatorBillAmount ?? 0);
    return {
      ...b,
      mediatorName: med?.name || pur?.mediatorName || 'Unknown',
      mediatorKannadaName: med?.kannadaName || med?.name || '',
      purchaseDate: pur?.date || '',
      shopNetWeight: pur?.netWeight ?? b.mediatorWeight,
      shopFinalRate: pur?.finalRate ?? b.mediatorRate,
      paidAmount,
      balanceDue: round2(Math.max(0, target - paidAmount))
    };
  });
  res.json(enriched);
});

app.put('/api/bills/:id', (req, res) => {
  const { id } = req.params;
  const index = (db.bills || []).findIndex((b: any) => b.id === id);
  if (index === -1) return res.status(404).json({ error: 'Bill not found' });

  const b = req.body || {};
  const currentBill = db.bills[index];
  const medWeight = b.mediatorWeight !== undefined ? Number(b.mediatorWeight) : Number(currentBill.mediatorWeight);
  const medRate = b.mediatorRate !== undefined ? Number(b.mediatorRate) : Number(currentBill.mediatorRate);

  if (isNaN(medWeight) || medWeight <= 0 || isNaN(medRate) || medRate <= 0) {
    return res.status(400).json({ error: 'Mediator weight and rate must be positive numbers.' });
  }

  const medBillAmount = round2(medWeight * medRate);
  const shopAmt = Number(currentBill.shopCalculatedAmount || 0);
  const amountDiff = round2(medBillAmount - shopAmt);
  const shopNetWeight = (db.purchases || []).find((p: any) => p.id === currentBill.purchaseId)?.netWeight ?? medWeight;
  const weightDiff = round2(medWeight - shopNetWeight);

  let status = 'Matched';
  if (Math.abs(amountDiff) > 5) {
    status = amountDiff > 0 ? 'Higher' : 'Lower';
  }
  if (b.status) status = b.status;

  let nextAcceptedAmount = currentBill.acceptedAmount;
  if (b.acceptedAmount !== undefined) {
    const parsedAccepted = Number(b.acceptedAmount);
    if (isNaN(parsedAccepted) || parsedAccepted < 0) {
      return res.status(400).json({ error: 'Accepted bill amount must be a valid non-negative number.' });
    }
    nextAcceptedAmount = round2(parsedAccepted);
  }

  db.bills[index] = {
    ...currentBill,
    mediatorWeight: round2(medWeight),
    mediatorRate: round2(medRate),
    mediatorBillAmount: medBillAmount,
    amountDifference: amountDiff,
    weightDifference: weightDiff,
    acceptedAmount: nextAcceptedAmount,
    notes: b.notes !== undefined ? String(b.notes).trim() : currentBill.notes,
    status,
    updatedAt: new Date().toISOString()
  };

  recalcBillPaymentStatus(id);
  logAuditAndSave('UPDATE_BILL', 'Owner', `Updated bill verification for bill ID ${id} (Status: ${status})`);
  res.json(db.bills[index]);
});

// Sales
app.get('/api/sales', (req, res) => {
  res.json(db.sales || []);
});

app.post('/api/sales', (req, res) => {
  const s = req.body || {};
  const amount = Number(s.amount);
  const cashReceived = Number(s.cashReceived || 0);
  const digitalReceived = Number(s.digitalReceived || 0);
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Sales amount must be greater than 0.' });
  }
  if (isNaN(cashReceived) || cashReceived < 0 || isNaN(digitalReceived) || digitalReceived < 0) {
    return res.status(400).json({ error: 'Cash and UPI amounts cannot be negative.' });
  }
  if (cashReceived + digitalReceived > amount + 0.01) {
    return res.status(400).json({ error: 'Cash + UPI cannot exceed the total sales amount.' });
  }
  const date = s.date || getTodayIso();
  const dupSig = `sale|${date}|${round2(amount)}|${round2(cashReceived)}|${round2(digitalReceived)}|${String(s.notes || '').trim()}`;
  if (isDuplicateSubmission(dupSig)) {
    return res.status(409).json({ error: 'Duplicate sales entry detected. Please wait a moment before saving again.' });
  }
  const newSale = {
    id: makeId('sale'),
    date,
    amount: round2(amount),
    cashReceived: round2(cashReceived),
    digitalReceived: round2(digitalReceived),
    notes: String(s.notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  if (!db.sales) db.sales = [];
  db.sales.unshift(newSale);
  logAuditAndSave('ADD_SALE', 'Owner', `Recorded daily sales of ₹${newSale.amount}`);
  res.status(201).json(newSale);
});

app.put('/api/sales/:id', (req, res) => {
  const { id } = req.params;
  const index = (db.sales || []).findIndex((s: any) => s.id === id);
  if (index === -1) return res.status(404).json({ error: 'Sale record not found.' });
  const existing = db.sales[index];
  const s = req.body || {};
  const amount = s.amount !== undefined ? Number(s.amount) : Number(existing.amount);
  const cashReceived = s.cashReceived !== undefined ? Number(s.cashReceived || 0) : Number(existing.cashReceived || 0);
  const digitalReceived = s.digitalReceived !== undefined ? Number(s.digitalReceived || 0) : Number(existing.digitalReceived || 0);
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Sales amount must be greater than 0.' });
  }
  if (isNaN(cashReceived) || cashReceived < 0 || isNaN(digitalReceived) || digitalReceived < 0) {
    return res.status(400).json({ error: 'Cash and UPI amounts cannot be negative.' });
  }
  if (cashReceived + digitalReceived > amount + 0.01) {
    return res.status(400).json({ error: 'Cash + UPI cannot exceed the total sales amount.' });
  }
  db.sales[index] = {
    ...existing,
    date: s.date || existing.date,
    amount: round2(amount),
    cashReceived: round2(cashReceived),
    digitalReceived: round2(digitalReceived),
    notes: s.notes !== undefined ? String(s.notes).trim() : existing.notes,
    updatedAt: new Date().toISOString()
  };
  logAuditAndSave('UPDATE_SALE', 'Owner', `Updated sales entry ${id} to ₹${db.sales[index].amount}`);
  res.json(db.sales[index]);
});

app.delete('/api/sales/:id', (req, res) => {
  const { id } = req.params;
  const existing = (db.sales || []).find((s: any) => s.id === id);
  if (!existing) return res.status(404).json({ error: 'Sale record not found.' });
  db.sales = (db.sales || []).filter((s: any) => s.id !== id);
  logAuditAndSave('DELETE_SALE', 'Owner', `Deleted sale ID ${id}`);
  res.json({ success: true });
});

// Expenses
app.get('/api/expenses', (req, res) => {
  res.json(db.expenses || []);
});

app.post('/api/expenses', (req, res) => {
  const e = req.body || {};
  const amount = Number(e.amount);
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Expense amount must be greater than 0.' });
  }
  const date = e.date || getTodayIso();
  const category = String(e.category || 'Other').trim() || 'Other';
  const notes = String(e.notes || '').trim();
  const dupSig = `expense|${date}|${category}|${round2(amount)}|${notes}`;
  if (isDuplicateSubmission(dupSig)) {
    return res.status(409).json({ error: 'Duplicate expense entry detected. Please wait a moment before saving again.' });
  }
  const newExp = {
    id: makeId('exp'),
    date,
    category,
    amount: round2(amount),
    notes,
    createdAt: new Date().toISOString()
  };
  if (!db.expenses) db.expenses = [];
  db.expenses.unshift(newExp);
  logAuditAndSave('ADD_EXPENSE', 'Owner', `Recorded expense [${newExp.category}]: ₹${newExp.amount}`);
  res.status(201).json(newExp);
});

app.put('/api/expenses/:id', (req, res) => {
  const { id } = req.params;
  const index = (db.expenses || []).findIndex((e: any) => e.id === id);
  if (index === -1) return res.status(404).json({ error: 'Expense record not found.' });
  const existing = db.expenses[index];
  const e = req.body || {};
  const amount = e.amount !== undefined ? Number(e.amount) : Number(existing.amount);
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Expense amount must be greater than 0.' });
  }
  db.expenses[index] = {
    ...existing,
    date: e.date || existing.date,
    category: e.category !== undefined ? (String(e.category).trim() || 'Other') : existing.category,
    amount: round2(amount),
    notes: e.notes !== undefined ? String(e.notes).trim() : existing.notes,
    updatedAt: new Date().toISOString()
  };
  logAuditAndSave('UPDATE_EXPENSE', 'Owner', `Updated expense ${id} [${db.expenses[index].category}]: ₹${db.expenses[index].amount}`);
  res.json(db.expenses[index]);
});

app.delete('/api/expenses/:id', (req, res) => {
  const { id } = req.params;
  const existing = (db.expenses || []).find((e: any) => e.id === id);
  if (!existing) return res.status(404).json({ error: 'Expense record not found.' });
  db.expenses = (db.expenses || []).filter((e: any) => e.id !== id);
  logAuditAndSave('DELETE_EXPENSE', 'Owner', `Deleted expense ID ${id}`);
  res.json({ success: true });
});

// Payments
app.get('/api/payments', (req, res) => {
  res.json(db.payments || []);
});

app.post('/api/payments', (req, res) => {
  const p = req.body || {};
  const amount = Number(p.amount);
  if (!p.mediatorId || isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Please select a mediator and enter a valid payment amount.' });
  }
  const med = (db.mediators || []).find((m: any) => m.id === p.mediatorId);
  if (!med) {
    return res.status(400).json({ error: 'Selected mediator was not found.' });
  }

  if (p.billId) {
    const bill = (db.bills || []).find((b: any) => b.id === p.billId);
    if (!bill) {
      return res.status(400).json({ error: 'Selected bill was not found.' });
    }
    if (bill.mediatorId !== p.mediatorId) {
      return res.status(400).json({ error: 'Selected bill does not belong to this mediator.' });
    }
    const existingPaid = (db.payments || [])
      .filter((pay: any) => pay.billId === p.billId)
      .reduce((acc: number, pay: any) => acc + Number(pay.amount || 0), 0);
    const target = Number(bill.acceptedAmount ?? bill.mediatorBillAmount ?? 0);
    const remaining = Math.max(0, round2(target - existingPaid));
    if (remaining <= 0.01) {
      return res.status(400).json({ error: 'This bill is already fully paid. Choose an unpaid bill or General payment.' });
    }
    if (amount > remaining + 0.01) {
      return res.status(400).json({ error: `Payment exceeds remaining bill balance of ₹${remaining.toLocaleString('en-IN')}.` });
    }
  }

  const date = p.date || getTodayIso();
  const method = p.method || 'Cash';
  const dupSig = `payment|${date}|${p.mediatorId}|${p.billId || ''}|${round2(amount)}|${method}`;
  if (isDuplicateSubmission(dupSig)) {
    return res.status(409).json({ error: 'Duplicate payment detected. Please wait a moment before submitting again.' });
  }

  const newPayment = {
    id: makeId('pay'),
    mediatorId: p.mediatorId,
    billId: p.billId || '',
    amount: round2(amount),
    date,
    method,
    notes: String(p.notes || '').trim(),
    createdAt: new Date().toISOString()
  };

  if (!db.payments) db.payments = [];
  db.payments.unshift(newPayment);

  if (p.billId) {
    recalcBillPaymentStatus(p.billId);
  }

  logAuditAndSave('ADD_PAYMENT', 'Owner', `Recorded payment of ₹${newPayment.amount} to ${med.name}`);
  res.status(201).json(newPayment);
});

app.delete('/api/payments/:id', (req, res) => {
  const { id } = req.params;
  const existing = (db.payments || []).find((p: any) => p.id === id);
  if (!existing) return res.status(404).json({ error: 'Payment record not found.' });
  db.payments = (db.payments || []).filter((p: any) => p.id !== id);
  if (existing.billId) {
    recalcBillPaymentStatus(existing.billId);
  }
  logAuditAndSave('DELETE_PAYMENT', 'Owner', `Deleted payment ID ${id}`);
  res.json({ success: true });
});

// Dashboard & Analytics Summary
app.get('/api/dashboard', (req, res) => {
  const today = getTodayIso();

  const todayPurchases = (db.purchases || []).filter((p: any) => p.date === today);
  const todayPurchaseAmount = round2(todayPurchases.reduce((acc: number, p: any) => acc + Number(p.totalAmount || 0), 0));
  const todayPurchaseWeight = round2(todayPurchases.reduce((acc: number, p: any) => acc + Number(p.netWeight || 0), 0));

  const todaySales = (db.sales || []).filter((s: any) => s.date === today);
  const todaySalesAmount = round2(todaySales.reduce((acc: number, s: any) => acc + Number(s.amount || 0), 0));

  const todayExpenses = (db.expenses || []).filter((e: any) => e.date === today);
  const todayExpenseAmount = round2(todayExpenses.reduce((acc: number, e: any) => acc + Number(e.amount || 0), 0));

  const todayProfit = round2(todaySalesAmount - todayPurchaseAmount - todayExpenseAmount);

  // Totals for all time / pending
  const totalPurchasesAmount = round2((db.purchases || []).reduce((acc: number, p: any) => acc + Number(p.totalAmount || 0), 0));
  const totalSalesAmount = round2((db.sales || []).reduce((acc: number, s: any) => acc + Number(s.amount || 0), 0));
  const totalExpenseAmount = round2((db.expenses || []).reduce((acc: number, e: any) => acc + Number(e.amount || 0), 0));
  const totalPaymentsAmount = round2((db.payments || []).reduce((acc: number, pay: any) => acc + Number(pay.amount || 0), 0));

  const totalBilledAmount = round2((db.bills || []).reduce((acc: number, b: any) => acc + Number(b.acceptedAmount ?? b.mediatorBillAmount ?? 0), 0));
  const pendingMediatorPayments = round2(totalBilledAmount - totalPaymentsAmount);

  // Real last-7-days daily trend for lightweight dashboard chart
  const recent7Days: Array<{ date: string; sales: number; purchases: number; expenses: number }> = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${day}`;
    const daySales = round2((db.sales || []).filter((s: any) => s.date === iso).reduce((acc: number, s: any) => acc + Number(s.amount || 0), 0));
    const dayPurchases = round2((db.purchases || []).filter((p: any) => p.date === iso).reduce((acc: number, p: any) => acc + Number(p.totalAmount || 0), 0));
    const dayExpenses = round2((db.expenses || []).filter((e: any) => e.date === iso).reduce((acc: number, e: any) => acc + Number(e.amount || 0), 0));
    recent7Days.push({ date: iso, sales: daySales, purchases: dayPurchases, expenses: dayExpenses });
  }

  // Real expense breakdown by category
  const expenseMap = new Map<string, number>();
  (db.expenses || []).forEach((e: any) => {
    const key = e.category || 'Other';
    expenseMap.set(key, round2((expenseMap.get(key) || 0) + Number(e.amount || 0)));
  });
  const expenseBreakdown = Array.from(expenseMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  res.json({
    today: {
      date: today,
      purchaseAmount: todayPurchaseAmount,
      purchaseWeight: todayPurchaseWeight,
      salesAmount: todaySalesAmount,
      expenseAmount: todayExpenseAmount,
      estimatedProfit: todayProfit
    },
    overall: {
      totalPurchasesAmount,
      totalSalesAmount,
      totalExpenseAmount,
      totalPaymentsAmount,
      pendingMediatorPayments,
      netProfit: round2(totalSalesAmount - totalPurchasesAmount - totalExpenseAmount)
    },
    recent7Days,
    expenseBreakdown,
    recentPurchases: (db.purchases || []).slice(0, 5),
    recentSales: (db.sales || []).slice(0, 5),
    recentExpenses: (db.expenses || []).slice(0, 5),
    pendingBills: (db.bills || []).filter((b: any) => b.paymentStatus !== 'Paid')
  });
});

// Weekly Business Report — Single .xlsx Workbook with 7 Worksheets
app.get('/api/reports/weekly-excel', (req, res) => {
  try {
    const isoRe = /^\d{4}-\d{2}-\d{2}$/;
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0=Sun..6=Sat
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const defaultStart = new Date(today);
    defaultStart.setDate(today.getDate() + diffToMon);
    const defaultEnd = new Date(defaultStart);
    defaultEnd.setDate(defaultStart.getDate() + 6);

    const toIso = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const rawFrom = typeof req.query.from === 'string' ? req.query.from.trim() : '';
    const rawTo = typeof req.query.to === 'string' ? req.query.to.trim() : '';
    const from = rawFrom || toIso(defaultStart);
    const to = rawTo || toIso(defaultEnd);

    if (!isoRe.test(from) || !isoRe.test(to)) {
      return res.status(400).json({ error: 'Please select valid From and To dates.' });
    }
    if (from > to) {
      return res.status(400).json({ error: 'Start date must be on or before end date.' });
    }

    const inRange = (dateStr: string) => Boolean(dateStr) && dateStr >= from && dateStr <= to;
    const INR_FMT = '[$₹-4009]#,##,##0.00';
    const KG_FMT = '#,##0.00';
    const PCT_FMT = '0.0%';

    const medMap = new Map<string, any>();
    (db.mediators || []).forEach((m: any) => medMap.set(m.id, m));

    const sales = (db.sales || [])
      .filter((s: any) => inRange(s.date))
      .sort((a: any, b: any) => (a.date || '').localeCompare(b.date || ''));

    const purchases = (db.purchases || [])
      .filter((p: any) => inRange(p.date))
      .sort((a: any, b: any) => (a.date || '').localeCompare(b.date || ''));

    const expenses = (db.expenses || [])
      .filter((e: any) => inRange(e.date))
      .sort((a: any, b: any) => (a.date || '').localeCompare(b.date || ''));

    const payments = (db.payments || [])
      .filter((pay: any) => inRange(pay.date))
      .sort((a: any, b: any) => (a.date || '').localeCompare(b.date || ''));

    const outstandingBills = (db.bills || [])
      .map((b: any) => {
        const pur = (db.purchases || []).find((p: any) => p.id === b.purchaseId);
        const med = medMap.get(b.mediatorId);
        const billPayments = (db.payments || []).filter((pay: any) => pay.billId === b.id);
        const paidAmount = round2(billPayments.reduce((acc: number, pay: any) => acc + Number(pay.amount || 0), 0));
        const target = Number(b.acceptedAmount ?? b.mediatorBillAmount ?? 0);
        const balanceDue = round2(Math.max(0, target - paidAmount));
        return {
          ...b,
          purchaseDate: pur?.date || '',
          mediatorName: med?.name || pur?.mediatorName || 'Unknown',
          paidAmount,
          balanceDue
        };
      })
      .filter((b: any) => inRange(b.purchaseDate) && b.paymentStatus !== 'Paid' && b.balanceDue > 0.01)
      .sort((a: any, b: any) => (a.purchaseDate || '').localeCompare(b.purchaseDate || ''));

    const totalSales = round2(sales.reduce((s: number, x: any) => s + Number(x.amount || 0), 0));
    const totalCashSales = round2(sales.reduce((s: number, x: any) => s + Number(x.cashReceived || 0), 0));
    const totalDigitalSales = round2(sales.reduce((s: number, x: any) => s + Number(x.digitalReceived || 0), 0));

    const totalGrossWeight = round2(purchases.reduce((s: number, x: any) => s + Number(x.grossWeight || 0), 0));
    const totalMtWeight = round2(purchases.reduce((s: number, x: any) => s + Number(x.mtWeight || 0), 0));
    const totalNetWeight = round2(purchases.reduce((s: number, x: any) => s + Number(x.netWeight || 0), 0));
    const totalPurchases = round2(purchases.reduce((s: number, x: any) => s + Number(x.totalAmount || 0), 0));

    const totalExpenses = round2(expenses.reduce((s: number, x: any) => s + Number(x.amount || 0), 0));
    const totalPayments = round2(payments.reduce((s: number, x: any) => s + Number(x.amount || 0), 0));

    const totalOutstandingShop = round2(outstandingBills.reduce((s: number, b: any) => s + Number(b.shopCalculatedAmount || 0), 0));
    const totalOutstandingBill = round2(outstandingBills.reduce((s: number, b: any) => s + Number(b.mediatorBillAmount || 0), 0));
    const totalOutstandingDiff = round2(outstandingBills.reduce((s: number, b: any) => s + Number(b.amountDifference || 0), 0));
    const totalOutstandingPaid = round2(outstandingBills.reduce((s: number, b: any) => s + Number(b.paidAmount || 0), 0));
    const totalOutstandingDue = round2(outstandingBills.reduce((s: number, b: any) => s + Number(b.balanceDue || 0), 0));

    const grossProfit = round2(totalSales - totalPurchases);
    const netProfit = round2(grossProfit - totalExpenses);
    const profitMargin = totalSales > 0 ? netProfit / totalSales : 0;

    // Expense by category map
    const expenseByCat = new Map<string, number>();
    expenses.forEach((e: any) => {
      const cat = e.category || 'Other';
      expenseByCat.set(cat, round2((expenseByCat.get(cat) || 0) + Number(e.amount || 0)));
    });

    // Payment by method map
    const paymentByMethod = new Map<string, number>();
    payments.forEach((pay: any) => {
      const method = pay.method || 'Cash';
      paymentByMethod.set(method, round2((paymentByMethod.get(method) || 0) + Number(pay.amount || 0)));
    });

    // Daily date list for Weekly Summary (cap at 366 days safety)
    const datesInRange: string[] = [];
    const cursor = new Date(`${from}T00:00:00`);
    const endCursor = new Date(`${to}T00:00:00`);
    let guard = 0;
    while (cursor <= endCursor && guard < 366) {
      datesInRange.push(toIso(cursor));
      cursor.setDate(cursor.getDate() + 1);
      guard += 1;
    }

    const applyColFormats = (ws: any, colFormats: Record<number, string>, startRow: number, endRow: number) => {
      for (let r = startRow; r <= endRow; r += 1) {
        Object.entries(colFormats).forEach(([colIdxStr, fmt]) => {
          const addr = XLSX.utils.encode_cell({ r, c: Number(colIdxStr) });
          const cell = ws[addr];
          if (cell && typeof cell.v === 'number') {
            cell.t = 'n';
            cell.z = fmt;
          }
        });
      }
    };

    const setCellFormat = (ws: any, r: number, c: number, fmt: string) => {
      const addr = XLSX.utils.encode_cell({ r, c });
      if (ws[addr] && typeof ws[addr].v === 'number') {
        ws[addr].t = 'n';
        ws[addr].z = fmt;
      }
    };

    const wb = XLSX.utils.book_new();
    const shopName = db.shopProfile?.name || 'Ravi Chicken Center';
    const generatedOn = toIso(today);

    // 1. Weekly Summary
    const dailySnapshotRows = datesInRange.map(d => {
      const dSales = round2(sales.filter((s: any) => s.date === d).reduce((sum: number, s: any) => sum + Number(s.amount || 0), 0));
      const dPurchases = round2(purchases.filter((p: any) => p.date === d).reduce((sum: number, p: any) => sum + Number(p.totalAmount || 0), 0));
      const dExpenses = round2(expenses.filter((e: any) => e.date === d).reduce((sum: number, e: any) => sum + Number(e.amount || 0), 0));
      const dPayments = round2(payments.filter((pay: any) => pay.date === d).reduce((sum: number, pay: any) => sum + Number(pay.amount || 0), 0));
      return [d, dSales, dPurchases, dExpenses, dPayments, round2(dSales - dPurchases - dExpenses)];
    });

    const summaryRows: any[][] = [
      [`${shopName} — Business Report`],
      ['Reporting Period', `${from} to ${to}`],
      ['Generated On', generatedOn],
      [],
      ['Key Metric', 'Value'],
      ['Total Sales', totalSales],
      ['Total Purchases', totalPurchases],
      ['Total Net Weight Purchased (kg)', totalNetWeight],
      ['Total Expenses', totalExpenses],
      ['Total Payments Made', totalPayments],
      ['Outstanding Bills (Count)', outstandingBills.length],
      ['Total Outstanding Balance', totalOutstandingDue],
      ['Estimated Profit / Loss', netProfit],
      [],
      ['Daily Breakdown'],
      ['Date', 'Sales (INR)', 'Purchases (INR)', 'Expenses (INR)', 'Payments (INR)', 'Est. Profit / Loss (INR)'],
      ...dailySnapshotRows,
      ['Total', totalSales, totalPurchases, totalExpenses, totalPayments, netProfit]
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 32 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 24 }];
    [5, 6, 8, 9, 11, 12].forEach(r => setCellFormat(wsSummary, r, 1, INR_FMT));
    setCellFormat(wsSummary, 7, 1, KG_FMT);
    applyColFormats(
      wsSummary,
      { 1: INR_FMT, 2: INR_FMT, 3: INR_FMT, 4: INR_FMT, 5: INR_FMT },
      16,
      16 + dailySnapshotRows.length
    );
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

    // 2. Daily Sales
    const salesRows: any[][] = [
      [`${shopName} — Daily Sales (${from} to ${to})`],
      [],
      ['Date', 'Cash Sales (INR)', 'UPI / Digital (INR)', 'Total Sales (INR)', 'Notes'],
      ...sales.map((s: any) => [
        s.date || '',
        Number(s.cashReceived || 0),
        Number(s.digitalReceived || 0),
        Number(s.amount || 0),
        s.notes || ''
      ]),
      ['Total', totalCashSales, totalDigitalSales, totalSales, '']
    ];
    const wsSales = XLSX.utils.aoa_to_sheet(salesRows);
    wsSales['!cols'] = [{ wch: 14 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 36 }];
    applyColFormats(wsSales, { 1: INR_FMT, 2: INR_FMT, 3: INR_FMT }, 3, 3 + sales.length);
    XLSX.utils.book_append_sheet(wb, wsSales, 'Daily Sales');

    // 3. Purchase Details
    const purchaseRows: any[][] = [
      [`${shopName} — Purchase Details (${from} to ${to})`],
      [],
      ['Date', 'Mediator', 'Item', 'Gross Wt (kg)', 'MT Wt (kg)', 'Net Wt (kg)', 'Rate (INR/kg)', 'Total Amount (INR)', 'Notes'],
      ...purchases.map((p: any) => [
        p.date || '',
        p.mediatorName || medMap.get(p.mediatorId)?.name || '',
        p.categoryName || '',
        Number(p.grossWeight || 0),
        Number(p.mtWeight || 0),
        Number(p.netWeight || 0),
        Number(p.finalRate ?? p.baseRate ?? 0),
        Number(p.totalAmount || 0),
        p.notes || ''
      ]),
      ['Total', '', '', totalGrossWeight, totalMtWeight, totalNetWeight, '', totalPurchases, '']
    ];
    const wsPurchases = XLSX.utils.aoa_to_sheet(purchaseRows);
    wsPurchases['!cols'] = [{ wch: 14 }, { wch: 24 }, { wch: 18 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 15 }, { wch: 20 }, { wch: 30 }];
    applyColFormats(wsPurchases, { 3: KG_FMT, 4: KG_FMT, 5: KG_FMT, 6: INR_FMT, 7: INR_FMT }, 3, 3 + purchases.length);
    XLSX.utils.book_append_sheet(wb, wsPurchases, 'Purchase Details');

    // 4. Expense Details
    const expenseCatRows = Array.from(expenseByCat.entries()).map(([cat, amt]) => [cat, amt]);
    const expenseRows: any[][] = [
      [`${shopName} — Expense Details (${from} to ${to})`],
      [],
      ['Date', 'Category', 'Amount (INR)', 'Notes'],
      ...expenses.map((e: any) => [
        e.date || '',
        e.category || 'Other',
        Number(e.amount || 0),
        e.notes || ''
      ]),
      ['Total Expenses', '', totalExpenses, ''],
      [],
      ['Category Summary', 'Total (INR)'],
      ...expenseCatRows,
      ['Total', totalExpenses]
    ];
    const wsExpenses = XLSX.utils.aoa_to_sheet(expenseRows);
    wsExpenses['!cols'] = [{ wch: 22 }, { wch: 24 }, { wch: 18 }, { wch: 34 }];
    applyColFormats(wsExpenses, { 2: INR_FMT }, 3, 3 + expenses.length);
    applyColFormats(wsExpenses, { 1: INR_FMT }, 6 + expenses.length, 6 + expenses.length + expenseCatRows.length);
    XLSX.utils.book_append_sheet(wb, wsExpenses, 'Expense Details');

    // 5. Payment History
    const payMethodRows = Array.from(paymentByMethod.entries()).map(([m, amt]) => [m, amt]);
    const paymentRows: any[][] = [
      [`${shopName} — Payment History (${from} to ${to})`],
      [],
      ['Date', 'Mediator', 'Method', 'Bill Ref', 'Amount Paid (INR)', 'Notes'],
      ...payments.map((pay: any) => [
        pay.date || '',
        medMap.get(pay.mediatorId)?.name || '',
        pay.method || 'Cash',
        pay.billId ? `#${pay.billId.slice(-5)}` : 'General',
        Number(pay.amount || 0),
        pay.notes || ''
      ]),
      ['Total Payments', '', '', '', totalPayments, ''],
      [],
      ['Payment Method Summary', 'Total (INR)'],
      ...payMethodRows,
      ['Total', totalPayments]
    ];
    const wsPayments = XLSX.utils.aoa_to_sheet(paymentRows);
    wsPayments['!cols'] = [{ wch: 24 }, { wch: 24 }, { wch: 18 }, { wch: 12 }, { wch: 20 }, { wch: 32 }];
    applyColFormats(wsPayments, { 4: INR_FMT }, 3, 3 + payments.length);
    applyColFormats(wsPayments, { 1: INR_FMT }, 6 + payments.length, 6 + payments.length + payMethodRows.length);
    XLSX.utils.book_append_sheet(wb, wsPayments, 'Payment History');

    // 6. Outstanding Bills
    const billRows: any[][] = [
      [`${shopName} — Outstanding Bills (${from} to ${to})`],
      [],
      ['Purchase Date', 'Bill Ref', 'Mediator', 'Our Amount (INR)', 'Mediator Bill (INR)', 'Difference (INR)', 'Bill Check', 'Paid (INR)', 'Balance Due (INR)', 'Payment Status'],
      ...outstandingBills.map((b: any) => [
        b.purchaseDate || '',
        `#${b.id.slice(-5)}`,
        b.mediatorName,
        Number(b.shopCalculatedAmount || 0),
        Number(b.mediatorBillAmount || 0),
        Number(b.amountDifference || 0),
        b.status || 'Matched',
        Number(b.paidAmount || 0),
        Number(b.balanceDue || 0),
        b.paymentStatus || 'Not Paid'
      ]),
      ['Total', '', '', totalOutstandingShop, totalOutstandingBill, totalOutstandingDiff, '', totalOutstandingPaid, totalOutstandingDue, '']
    ];
    const wsBills = XLSX.utils.aoa_to_sheet(billRows);
    wsBills['!cols'] = [{ wch: 15 }, { wch: 11 }, { wch: 24 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 16 }];
    applyColFormats(wsBills, { 3: INR_FMT, 4: INR_FMT, 5: INR_FMT, 7: INR_FMT, 8: INR_FMT }, 3, 3 + outstandingBills.length);
    XLSX.utils.book_append_sheet(wb, wsBills, 'Outstanding Bills');

    // 7. Profit & Loss
    const pnlExpenseStartIdx = 8;
    const pnlRows: any[][] = [
      [`${shopName} — Profit & Loss Statement`],
      ['Reporting Period', `${from} to ${to}`],
      [],
      ['Description', 'Amount (INR)'],
      ['Revenue: Total Sales', totalSales],
      ['Less: Total Purchases', totalPurchases],
      ['Gross Profit / Loss', grossProfit],
      [],
      ['Operating Expenses'],
      ...(expenseCatRows.length > 0 ? expenseCatRows : [['No expenses recorded', 0]]),
      ['Total Operating Expenses', totalExpenses],
      [],
      ['Net Estimated Profit / Loss', netProfit],
      ['Profit Margin', profitMargin]
    ];
    const wsPnl = XLSX.utils.aoa_to_sheet(pnlRows);
    wsPnl['!cols'] = [{ wch: 36 }, { wch: 20 }];
    setCellFormat(wsPnl, 4, 1, INR_FMT);
    setCellFormat(wsPnl, 5, 1, INR_FMT);
    setCellFormat(wsPnl, 6, 1, INR_FMT);
    const expRowCount = expenseCatRows.length > 0 ? expenseCatRows.length : 1;
    applyColFormats(wsPnl, { 1: INR_FMT }, pnlExpenseStartIdx + 1, pnlExpenseStartIdx + 1 + expRowCount);
    setCellFormat(wsPnl, pnlExpenseStartIdx + 3 + expRowCount, 1, INR_FMT);
    setCellFormat(wsPnl, pnlExpenseStartIdx + 4 + expRowCount, 1, PCT_FMT);
    XLSX.utils.book_append_sheet(wb, wsPnl, 'Profit & Loss');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="Ravi-Chicken-Center-Report-${from}-to-${to}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    console.error('Weekly Excel export failed', err);
    res.status(500).json({ error: 'Failed to generate Excel report.' });
  }
});

// Backup & Restore (exclude auth credentials from exported backups)
app.get('/api/backup/export', (req, res) => {
  const { auth: _auth, ...safeBackup } = db;
  res.setHeader('Content-Disposition', 'attachment; filename=ravi-chicken-backup.json');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(safeBackup, null, 2));
});

app.post('/api/backup/import', (req, res) => {
  try {
    if (req.body && req.body.shopProfile && Array.isArray(req.body.purchases)) {
      const existingAuth = db.auth;
      const { auth: _ignoredAuth, ...restoredData } = req.body;
      db = {
        shopProfile: restoredData.shopProfile,
        settings: restoredData.settings || initialData.settings,
        categories: Array.isArray(restoredData.categories) ? restoredData.categories : initialData.categories,
        mediators: Array.isArray(restoredData.mediators) ? restoredData.mediators : [],
        purchases: Array.isArray(restoredData.purchases) ? restoredData.purchases : [],
        bills: Array.isArray(restoredData.bills) ? restoredData.bills : [],
        sales: Array.isArray(restoredData.sales) ? restoredData.sales : [],
        expenses: Array.isArray(restoredData.expenses) ? restoredData.expenses : [],
        payments: Array.isArray(restoredData.payments) ? restoredData.payments : [],
        auditLogs: Array.isArray(restoredData.auditLogs) ? restoredData.auditLogs : [],
        ...(existingAuth ? { auth: existingAuth } : {})
      };
      logAuditAndSave('IMPORT_BACKUP', 'Owner', 'Restored database from backup file.');
      res.json({ success: true, message: 'Backup restored successfully.' });
    } else {
      res.status(400).json({ error: 'Invalid backup file structure.' });
    }
  } catch (e) {
    res.status(500).json({ error: 'Failed to restore backup.' });
  }
});

// Audit Logs
app.get('/api/audit', (req, res) => {
  res.json(db.auditLogs || []);
});

// Vite middleware integration for development
if (process.env.NODE_ENV !== 'production') {
  import('vite').then(async ({ createServer }) => {
    const viteServer = await createServer({
      server: { middlewareMode: true, hmr: false }
    });
    app.use(viteServer.middlewares);
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Ravi Chicken Center running on http://localhost:${PORT}`);
    });
  });
} else {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ravi Chicken Center production server running on port ${PORT}`);
  });
}
