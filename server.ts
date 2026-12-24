import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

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
    defaultRateAdjustment: -4,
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
  mediators: [
    { id: 'med-1', name: 'Karnataka Poultry Farms', kannadaName: 'ಕರ್ನಾಟಕ ಪೌಲ್ಟ್ರಿ ಫಾರ್ಮ್ಸ್', phone: '9844011223', address: 'Devanahalli, Bengaluru', status: 'active', notes: 'Main supplier for boiler' },
    { id: 'med-2', name: 'Green Valley Feeds & Suppliers', kannadaName: 'ಗ್ರೀನ್ ವ್ಯಾಲಿ ಸಪ್ಲೈಯರ್ಸ್', phone: '9900122334', address: 'Nelamangala', status: 'active', notes: 'Natti chicken specialist' },
    { id: 'med-3', name: 'Shri Venkateshwara Traders', kannadaName: 'ಶ್ರೀ ವೆಂಕಟೇಶ್ವರ ಟ್ರೇಡರ್ಸ್', phone: '9448155667', address: 'Yeshwanthpur Market', status: 'active', notes: 'Regular weekly supplier' }
  ],
  purchases: [
    {
      id: 'pur-1',
      date: new Date().toISOString().split('T')[0],
      mediatorId: 'med-1',
      mediatorName: 'Karnataka Poultry Farms',
      categoryId: 'cat-1',
      categoryName: 'Boiler Chicken',
      grossWeight: 450.5,
      mtWeight: 5.5,
      netWeight: 445.0,
      baseRate: 140,
      rateAdjustment: -4,
      finalRate: 136,
      totalAmount: 60520,
      notes: 'Morning delivery batch 1',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString()
    },
    {
      id: 'pur-2',
      date: new Date().toISOString().split('T')[0],
      mediatorId: 'med-2',
      mediatorName: 'Green Valley Feeds & Suppliers',
      categoryId: 'cat-2',
      categoryName: 'Natti Chicken',
      grossWeight: 120.0,
      mtWeight: 2.0,
      netWeight: 118.0,
      baseRate: 260,
      rateAdjustment: 0,
      finalRate: 260,
      totalAmount: 30680,
      notes: 'Special quality Natti',
      createdAt: new Date(Date.now() - 86400000).toISOString()
    }
  ],
  bills: [
    {
      id: 'bill-1',
      purchaseId: 'pur-1',
      mediatorId: 'med-1',
      mediatorWeight: 446.0,
      mediatorRate: 136,
      mediatorCutting: -4,
      mediatorBillAmount: 60656,
      shopCalculatedAmount: 60520,
      weightDifference: 1.0,
      amountDifference: 136,
      status: 'Needs Review', // Matched, Higher, Lower, Needs Review, Accepted
      paymentStatus: 'Partly Paid', // Not Paid, Partly Paid, Paid
      acceptedAmount: 60520,
      notes: 'Slight weight discrepancy of 1kg noted.'
    },
    {
      id: 'bill-2',
      purchaseId: 'pur-2',
      mediatorId: 'med-2',
      mediatorWeight: 118.0,
      mediatorRate: 260,
      mediatorCutting: 0,
      mediatorBillAmount: 30680,
      shopCalculatedAmount: 30680,
      weightDifference: 0,
      amountDifference: 0,
      status: 'Matched',
      paymentStatus: 'Paid',
      acceptedAmount: 30680,
      notes: 'Bill perfectly matched.'
    }
  ],
  sales: [
    {
      id: 'sale-1',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      amount: 68500,
      cashReceived: 40000,
      digitalReceived: 28500,
      notes: 'Good weekend sales'
    },
    {
      id: 'sale-2',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      amount: 45200,
      cashReceived: 25000,
      digitalReceived: 20200,
      notes: 'Weekday regular sales'
    }
  ],
  expenses: [
    {
      id: 'exp-1',
      date: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
      category: 'Worker Payments',
      amount: 1500,
      notes: 'Daily helper wages'
    },
    {
      id: 'exp-2',
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      category: 'Transportation',
      amount: 800,
      notes: 'Delivery auto rent'
    },
    {
      id: 'exp-3',
      date: new Date().toISOString().split('T')[0],
      category: 'Electricity',
      amount: 1200,
      notes: 'Shop power bill advance'
    }
  ],
  payments: [
    {
      id: 'pay-1',
      mediatorId: 'med-2',
      billId: 'bill-2',
      amount: 30680,
      date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
      method: 'UPI',
      notes: 'Full payment via Google Pay'
    },
    {
      id: 'pay-2',
      mediatorId: 'med-1',
      billId: 'bill-1',
      amount: 30000,
      date: new Date().toISOString().split('T')[0],
      method: 'Bank Transfer',
      notes: 'First installment paid'
    }
  ],
  auditLogs: [
    {
      id: 'log-1',
      timestamp: new Date().toISOString(),
      action: 'SYSTEM_INIT',
      user: 'Ravi Kumar',
      details: 'Initialized Ravi Chicken Center system database.'
    }
  ]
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
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving data', e);
  }
}

let db = loadData();

// Helper to round to 2 decimal places safely
function round2(val: number): number {
  return Math.round((Number(val) + Number.EPSILON) * 100) / 100;
}

// Helper to persist audit log before writing to disk
function logAuditAndSave(action: string, user: string, details: string) {
  if (!db.auditLogs) db.auditLogs = [];
  db.auditLogs.unshift({
    id: 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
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

// API Routes

// Profile & Settings
app.get('/api/profile', (req, res) => {
  res.json({ shopProfile: db.shopProfile, settings: db.settings });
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
  if (!name) {
    return res.status(400).json({ error: 'Supplier / Mediator name is required.' });
  }
  const newMed = {
    id: 'med-' + Date.now(),
    name,
    kannadaName: String(req.body?.kannadaName || '').trim() || name,
    phone: String(req.body?.phone || '').trim(),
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

  db.mediators[index] = {
    ...existing,
    name: nextName,
    kannadaName: req.body?.kannadaName !== undefined ? (String(req.body.kannadaName).trim() || nextName) : existing.kannadaName,
    phone: req.body?.phone !== undefined ? String(req.body.phone).trim() : existing.phone,
    address: req.body?.address !== undefined ? String(req.body.address).trim() : existing.address,
    status: req.body?.status === 'inactive' ? 'inactive' : (req.body?.status === 'active' ? 'active' : existing.status),
    notes: req.body?.notes !== undefined ? String(req.body.notes).trim() : existing.notes,
    updatedAt: new Date().toISOString()
  };
  logAuditAndSave('UPDATE_MEDIATOR', 'Owner', `Updated mediator: ${db.mediators[index].name}`);
  res.json(db.mediators[index]);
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

  if (!p.mediatorId || isNaN(grossWeight) || grossWeight <= 0 || isNaN(baseRate) || baseRate <= 0) {
    return res.status(400).json({ error: 'Please select a mediator and enter valid gross weight and base rate.' });
  }
  if (isNaN(mtWeight) || mtWeight < 0 || mtWeight >= grossWeight) {
    return res.status(400).json({ error: 'MT weight must be non-negative and less than gross weight.' });
  }

  const med = (db.mediators || []).find((m: any) => m.id === p.mediatorId);
  const cat = (db.categories || []).find((c: any) => c.id === p.categoryId);

  const netWeight = round2(grossWeight - mtWeight);
  const finalRate = round2(baseRate + rateAdjustment);
  const totalAmount = round2(netWeight * finalRate);

  const ts = Date.now();
  const newPurchase = {
    id: 'pur-' + ts,
    date: p.date || new Date().toISOString().split('T')[0],
    mediatorId: p.mediatorId,
    mediatorName: p.mediatorName || med?.name || '',
    categoryId: p.categoryId || '',
    categoryName: p.categoryName || cat?.name || '',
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
    id: 'bill-' + ts,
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

  if (isNaN(grossWeight) || grossWeight <= 0 || isNaN(baseRate) || baseRate <= 0) {
    return res.status(400).json({ error: 'Gross weight and base rate must be positive numbers.' });
  }
  if (isNaN(mtWeight) || mtWeight < 0 || mtWeight >= grossWeight) {
    return res.status(400).json({ error: 'MT weight must be non-negative and less than gross weight.' });
  }

  const med = (db.mediators || []).find((m: any) => m.id === (p.mediatorId || existing.mediatorId));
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

  db.bills[index] = {
    ...currentBill,
    mediatorWeight: round2(medWeight),
    mediatorRate: round2(medRate),
    mediatorBillAmount: medBillAmount,
    amountDifference: amountDiff,
    weightDifference: weightDiff,
    acceptedAmount: b.acceptedAmount !== undefined ? round2(Number(b.acceptedAmount)) : currentBill.acceptedAmount,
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
  if (isNaN(amount) || amount <= 0) {
    return res.status(400).json({ error: 'Sales amount must be greater than 0.' });
  }
  const newSale = {
    id: 'sale-' + Date.now(),
    date: s.date || new Date().toISOString().split('T')[0],
    amount: round2(amount),
    cashReceived: round2(Number(s.cashReceived || 0)),
    digitalReceived: round2(Number(s.digitalReceived || 0)),
    notes: String(s.notes || '').trim()
  };
  if (!db.sales) db.sales = [];
  db.sales.unshift(newSale);
  logAuditAndSave('ADD_SALE', 'Owner', `Recorded daily sales of ₹${newSale.amount}`);
  res.status(201).json(newSale);
});

app.delete('/api/sales/:id', (req, res) => {
  const { id } = req.params;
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
  const newExp = {
    id: 'exp-' + Date.now(),
    date: e.date || new Date().toISOString().split('T')[0],
    category: e.category || 'Other',
    amount: round2(amount),
    notes: String(e.notes || '').trim()
  };
  if (!db.expenses) db.expenses = [];
  db.expenses.unshift(newExp);
  logAuditAndSave('ADD_EXPENSE', 'Owner', `Recorded expense [${newExp.category}]: ₹${newExp.amount}`);
  res.status(201).json(newExp);
});

app.delete('/api/expenses/:id', (req, res) => {
  const { id } = req.params;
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

  if (p.billId) {
    const bill = (db.bills || []).find((b: any) => b.id === p.billId);
    if (bill) {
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
  }

  const newPayment = {
    id: 'pay-' + Date.now(),
    mediatorId: p.mediatorId,
    billId: p.billId || '',
    amount: round2(amount),
    date: p.date || new Date().toISOString().split('T')[0],
    method: p.method || 'Cash',
    notes: String(p.notes || '').trim()
  };

  if (!db.payments) db.payments = [];
  db.payments.unshift(newPayment);

  if (p.billId) {
    recalcBillPaymentStatus(p.billId);
  }

  logAuditAndSave('ADD_PAYMENT', 'Owner', `Recorded payment of ₹${newPayment.amount} to mediator`);
  res.status(201).json(newPayment);
});

app.delete('/api/payments/:id', (req, res) => {
  const { id } = req.params;
  const existing = (db.payments || []).find((p: any) => p.id === id);
  db.payments = (db.payments || []).filter((p: any) => p.id !== id);
  if (existing?.billId) {
    recalcBillPaymentStatus(existing.billId);
  }
  logAuditAndSave('DELETE_PAYMENT', 'Owner', `Deleted payment ID ${id}`);
  res.json({ success: true });
});

// Dashboard & Analytics Summary
app.get('/api/dashboard', (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  const todayPurchases = (db.purchases || []).filter((p: any) => p.date === today);
  const todayPurchaseAmount = todayPurchases.reduce((acc: number, p: any) => acc + p.totalAmount, 0);
  const todayPurchaseWeight = todayPurchases.reduce((acc: number, p: any) => acc + p.netWeight, 0);

  const todaySales = (db.sales || []).filter((s: any) => s.date === today);
  const todaySalesAmount = todaySales.reduce((acc: number, s: any) => acc + s.amount, 0);

  const todayExpenses = (db.expenses || []).filter((e: any) => e.date === today);
  const todayExpenseAmount = todayExpenses.reduce((acc: number, e: any) => acc + e.amount, 0);

  const todayProfit = todaySalesAmount - todayPurchaseAmount - todayExpenseAmount;

  // Totals for all time / pending
  const totalPurchasesAmount = (db.purchases || []).reduce((acc: number, p: any) => acc + p.totalAmount, 0);
  const totalSalesAmount = (db.sales || []).reduce((acc: number, s: any) => acc + s.amount, 0);
  const totalExpenseAmount = (db.expenses || []).reduce((acc: number, e: any) => acc + e.amount, 0);
  const totalPaymentsAmount = (db.payments || []).reduce((acc: number, pay: any) => acc + pay.amount, 0);

  const totalBilledAmount = (db.bills || []).reduce((acc: number, b: any) => acc + (b.acceptedAmount || b.mediatorBillAmount || 0), 0);
  const pendingMediatorPayments = totalBilledAmount - totalPaymentsAmount;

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
      netProfit: totalSalesAmount - totalPurchasesAmount - totalExpenseAmount
    },
    recentPurchases: (db.purchases || []).slice(0, 5),
    recentSales: (db.sales || []).slice(0, 5),
    recentExpenses: (db.expenses || []).slice(0, 5),
    pendingBills: (db.bills || []).filter((b: any) => b.paymentStatus !== 'Paid')
  });
});

// Backup & Restore
app.get('/api/backup/export', (req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename=ravi-chicken-backup.json');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(db, null, 2));
});

app.post('/api/backup/import', (req, res) => {
  try {
    if (req.body && req.body.shopProfile && Array.isArray(req.body.purchases)) {
      db = req.body;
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
      server: { middlewareMode: true }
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
