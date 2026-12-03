/**
 * CPBA Relational Storage Layer (localStorage) & Deterministic Seed Generator
 * Mirrors sql/cpba.sql, config/settings.php, includes/purchase.php, and install/seed.php.
 */
(function (global) {
  'use strict';

  const DB_KEY = 'cpba_database_v1';
  const SESSION_KEY = 'cpba_session_v1';

  const DEFAULT_SETTINGS = {
    highMin: 5,
    regularMin: 2,
    defaultMonths: 6,
    sessionTimeout: 1800,
    maxFails: 5,
    blockSeconds: 600
  };

  /**
   * Deterministic Mulberry32 PRNG (seeded with 2026) so the sample data
   * is reproducible across resets, matching install/seed.php.
   */
  function createRng(seed) {
    let a = seed >>> 0;
    return function rand() {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function formatLocalDatetime(dt) {
    const pad = (n) => (n < 10 ? '0' + n : String(n));
    return (
      dt.getFullYear() +
      '-' +
      pad(dt.getMonth() + 1) +
      '-' +
      pad(dt.getDate()) +
      ' ' +
      pad(dt.getHours()) +
      ':' +
      pad(dt.getMinutes()) +
      ':' +
      pad(dt.getSeconds())
    );
  }

  function buildSeedDatabase() {
    const V = global.CPBAValidation;
    const rng = createRng(2026);
    const now = new Date();

    const adminHash = V.hashPassword('Admin@123');
    const customerHash = V.hashPassword('Customer@123');

    const users = [
      {
        user_id: 1,
        name: 'Administrator',
        email: 'admin@cpba.local',
        mobile_number: '9000000000',
        password: adminHash,
        role: 'admin',
        registration_date: formatLocalDatetime(new Date(now.getTime() - 420 * 86400000))
      }
    ];

    const categoryDefs = [
      ['Groceries', 'Daily food items'],
      ['Electronics', 'Small electronic goods'],
      ['Stationery', 'Paper and writing items'],
      ['Household', 'Home utility items'],
      ['Personal care', 'Soaps and toiletries']
    ];

    const categories = categoryDefs.map((c, idx) => ({
      category_id: idx + 1,
      category_name: c[0],
      description: c[1]
    }));

    const catMap = {};
    categories.forEach((c) => {
      catMap[c.category_name] = c.category_id;
    });

    const productDefs = [
      ['Rice 5 kg', 'Groceries', 320],
      ['Cooking oil 1 L', 'Groceries', 165],
      ['Tea 250 g', 'Groceries', 130],
      ['Wheat flour 5 kg', 'Groceries', 240],
      ['Sugar 1 kg', 'Groceries', 48],
      ['Lentils 1 kg', 'Groceries', 110],
      ['Wireless mouse', 'Electronics', 450],
      ['Desk lamp', 'Electronics', 899],
      ['Earphones', 'Electronics', 599],
      ['USB cable', 'Electronics', 199],
      ['Power bank', 'Electronics', 1299],
      ['Notebook A4', 'Stationery', 60],
      ['Gel pen pack', 'Stationery', 90],
      ['Stapler', 'Stationery', 120],
      ['File folder', 'Stationery', 45],
      ['Marker set', 'Stationery', 150],
      ['Steel bottle 1 L', 'Household', 350],
      ['Bucket', 'Household', 140],
      ['Broom', 'Household', 99],
      ['Storage box', 'Household', 275],
      ['Soap pack', 'Personal care', 120],
      ['Shampoo 340 ml', 'Personal care', 210],
      ['Toothpaste', 'Personal care', 95],
      ['Hand wash', 'Personal care', 85]
    ];

    const products = productDefs.map((p, idx) => ({
      product_id: idx + 1,
      product_name: p[0],
      category_id: catMap[p[1]],
      description: 'Sample product',
      price: Number(p[2].toFixed(2)),
      stock_quantity: 500,
      status: 'Active'
    }));

    const firstNames = [
      'Aarav', 'Vivaan', 'Aditya', 'Rohan', 'Karan', 'Ishaan', 'Arjun', 'Sahil',
      'Neha', 'Priya', 'Anjali', 'Pooja', 'Riya', 'Sneha', 'Kavita', 'Meera',
      'Sunita', 'Rahul', 'Amit', 'Deepak'
    ];
    const lastNames = [
      'Sharma', 'Verma', 'Gupta', 'Singh', 'Khan', 'Yadav', 'Mehta', 'Joshi', 'Kumar', 'Jain'
    ];

    const customerIds = [];
    for (let i = 1; i <= 40; i += 1) {
      const fn = firstNames[randInt(rng, 0, firstNames.length - 1)];
      const ln = lastNames[randInt(rng, 0, lastNames.length - 1)];
      const name = fn + ' ' + ln;
      const email = name.toLowerCase().replace(/\s+/g, '.') + i + '@example.com';
      const daysAgo = randInt(rng, 200, 400);
      const regDt = new Date(now.getTime() - daysAgo * 86400000 - randInt(rng, 0, 86000) * 1000);
      const mobile = '9' + String(randInt(rng, 100000000, 999999999));
      const uid = i + 1;
      users.push({
        user_id: uid,
        name,
        email,
        mobile_number: mobile,
        password: customerHash,
        role: 'customer',
        registration_date: formatLocalDatetime(regDt)
      });
      customerIds.push(uid);
    }

    const purchases = [];
    const purchase_details = [];
    let detailSeq = 1;

    // 600 purchases over the last 180 days; skewed so High, Regular, and Occasional segments all appear.
    for (let n = 1; n <= 600; n += 1) {
      let custIdx;
      let status;
      if (n > 594) {
        // Ensure the last 6 customers have 1 completed purchase each (Occasional segment)
        custIdx = 34 + (n - 595);
        status = 'Completed';
      } else {
        custIdx = Math.min(33, Math.floor(Math.pow(rng(), 2.2) * 34));
        status = randInt(rng, 1, 100) <= 4 ? 'Cancelled' : 'Completed';
      }
      const uid = customerIds[custIdx];
      const daysAgo = randInt(rng, 0, 179);
      const secsAgo = randInt(rng, 0, 86000);
      const pDt = new Date(now.getTime() - daysAgo * 86400000 - secsAgo * 1000);

      const lineCount = randInt(rng, 1, 4);
      const chosenIndexes = [];
      while (chosenIndexes.length < lineCount) {
        const idx = randInt(rng, 0, products.length - 1);
        if (!chosenIndexes.includes(idx)) chosenIndexes.push(idx);
      }

      let total = 0;
      for (const idx of chosenIndexes) {
        const prod = products[idx];
        const qty = randInt(rng, 1, 3);
        const unitPrice = prod.price;
        const subtotal = Math.round(qty * unitPrice * 100) / 100;
        total = Math.round((total + subtotal) * 100) / 100;

        purchase_details.push({
          detail_id: detailSeq++,
          purchase_id: n,
          product_id: prod.product_id,
          quantity: qty,
          unit_price: unitPrice,
          subtotal
        });
      }

      purchases.push({
        purchase_id: n,
        user_id: uid,
        purchase_date: formatLocalDatetime(pDt),
        total_amount: total,
        purchase_status: status
      });
    }

    return {
      meta: {
        version: 1,
        seededAt: formatLocalDatetime(now)
      },
      settings: Object.assign({}, DEFAULT_SETTINGS),
      sequences: {
        users: users.length + 1,
        categories: categories.length + 1,
        products: products.length + 1,
        purchases: purchases.length + 1,
        purchase_details: detailSeq
      },
      users,
      categories,
      products,
      purchases,
      purchase_details
    };
  }

  let memoryFallback = null;

  function readStorageRaw(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function writeStorageRaw(key, val) {
    try {
      global.localStorage.setItem(key, val);
    } catch (_) {
      // Fallback for restricted environments
    }
  }

  function loadDb() {
    if (!memoryFallback) {
      const raw = readStorageRaw(DB_KEY);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.products)) {
            parsed.settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
            memoryFallback = parsed;
            return memoryFallback;
          }
        } catch (_) {
          // Re-seed if corrupted
        }
      }
      memoryFallback = buildSeedDatabase();
      saveDb(memoryFallback);
    }
    return memoryFallback;
  }

  function saveDb(db) {
    memoryFallback = db;
    writeStorageRaw(DB_KEY, JSON.stringify(db));
  }

  function resetToSeedData() {
    const fresh = buildSeedDatabase();
    saveDb(fresh);
    return fresh;
  }

  function getSettings() {
    return Object.assign({}, loadDb().settings);
  }

  function updateSettings(patch) {
    const db = loadDb();
    db.settings = Object.assign({}, db.settings, patch);
    saveDb(db);
    return db.settings;
  }

  // Session persistence (includes cart, login failure throttling, last activity)
  function loadSession() {
    const raw = readStorageRaw(SESSION_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (_) {
        // ignore
      }
    }
    return {
      userId: null,
      lastActive: null,
      fails: 0,
      blockUntil: 0,
      carts: {}
    };
  }

  function saveSession(sess) {
    writeStorageRaw(SESSION_KEY, JSON.stringify(sess));
  }

  // Query helpers
  function findUserByEmail(email) {
    const db = loadDb();
    const norm = String(email || '').trim().toLowerCase();
    return db.users.find((u) => u.email.toLowerCase() === norm) || null;
  }

  function findUserById(userId) {
    const db = loadDb();
    return db.users.find((u) => u.user_id === Number(userId)) || null;
  }

  function registerCustomer({ name, email, mobile_number, password }) {
    const db = loadDb();
    const normEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normEmail)) {
      throw new Error('Email already registered');
    }
    const newUser = {
      user_id: db.sequences.users++,
      name,
      email: normEmail,
      mobile_number,
      password: global.CPBAValidation.hashPassword(password),
      role: 'customer',
      registration_date: formatLocalDatetime(new Date())
    };
    db.users.push(newUser);
    saveDb(db);
    return newUser;
  }

  function updateCustomerProfile(userId, { name, mobile_number, newPassword }) {
    const db = loadDb();
    const user = db.users.find((u) => u.user_id === Number(userId));
    if (!user) throw new Error('User not found');
    user.name = name;
    user.mobile_number = mobile_number;
    if (newPassword) {
      user.password = global.CPBAValidation.hashPassword(newPassword);
    }
    saveDb(db);
    return user;
  }

  function deleteCustomer(userId) {
    const db = loadDb();
    const id = Number(userId);
    const hasPurchases = db.purchases.some((p) => p.user_id === id);
    if (hasPurchases) {
      throw new Error('This customer has purchases and cannot be deleted');
    }
    const idx = db.users.findIndex((u) => u.user_id === id && u.role === 'customer');
    if (idx === -1) throw new Error('Customer not found');
    db.users.splice(idx, 1);
    saveDb(db);
  }

  function saveCategory({ category_id, category_name, description }) {
    const db = loadDb();
    const norm = category_name.trim().toLowerCase();
    const id = category_id ? Number(category_id) : null;
    const duplicate = db.categories.some(
      (c) => c.category_name.toLowerCase() === norm && c.category_id !== id
    );
    if (duplicate) throw new Error('Category already exists');

    if (id) {
      const cat = db.categories.find((c) => c.category_id === id);
      if (!cat) throw new Error('Category not found');
      cat.category_name = category_name;
      cat.description = description || null;
      saveDb(db);
      return { action: 'updated', category: cat };
    }

    const created = {
      category_id: db.sequences.categories++,
      category_name,
      description: description || null
    };
    db.categories.push(created);
    saveDb(db);
    return { action: 'added', category: created };
  }

  function deleteCategory(categoryId) {
    const db = loadDb();
    const id = Number(categoryId);
    const hasProducts = db.products.some((p) => p.category_id === id);
    if (hasProducts) {
      throw new Error('This category has products and cannot be deleted');
    }
    const idx = db.categories.findIndex((c) => c.category_id === id);
    if (idx === -1) throw new Error('Category not found');
    db.categories.splice(idx, 1);
    saveDb(db);
  }

  function saveProduct({ product_id, product_name, category_id, description, price, stock_quantity, status }) {
    const db = loadDb();
    const catId = Number(category_id);
    if (!db.categories.some((c) => c.category_id === catId)) {
      throw new Error('Choose a category');
    }
    const cleanPrice = Math.round(Number(price) * 100) / 100;
    const cleanStock = parseInt(stock_quantity, 10);
    const cleanStatus = status === 'Inactive' ? 'Inactive' : 'Active';

    if (product_id) {
      const id = Number(product_id);
      const prod = db.products.find((p) => p.product_id === id);
      if (!prod) throw new Error('Product not found');
      prod.product_name = product_name;
      prod.category_id = catId;
      prod.description = description || null;
      prod.price = cleanPrice;
      prod.stock_quantity = cleanStock;
      prod.status = cleanStatus;
      saveDb(db);
      return { action: 'updated', product: prod };
    }

    const created = {
      product_id: db.sequences.products++,
      product_name,
      category_id: catId,
      description: description || null,
      price: cleanPrice,
      stock_quantity: cleanStock,
      status: cleanStatus
    };
    db.products.push(created);
    saveDb(db);
    return { action: 'added', product: created };
  }

  function deleteOrDeactivateProduct(productId) {
    const db = loadDb();
    const id = Number(productId);
    const prod = db.products.find((p) => p.product_id === id);
    if (!prod) throw new Error('Invalid product');

    const purchased = db.purchase_details.some((d) => d.product_id === id);
    if (purchased) {
      prod.status = 'Inactive';
      saveDb(db);
      return { action: 'deactivated' };
    }

    const idx = db.products.findIndex((p) => p.product_id === id);
    db.products.splice(idx, 1);
    saveDb(db);
    return { action: 'deleted' };
  }

  /**
   * Atomic purchase transaction (mirrors includes/purchase.php -> save_purchase).
   * Validates every line before writing anything; copies current unit_price.
   */
  function savePurchase(userId, cart) {
    const entries = Object.entries(cart || {})
      .map(([pid, qty]) => [Number(pid), parseInt(qty, 10)])
      .filter(([, qty]) => qty > 0)
      .sort((a, b) => a[0] - b[0]);

    if (entries.length === 0) {
      throw new Error('Add at least one product');
    }

    const db = loadDb();
    const user = db.users.find((u) => u.user_id === Number(userId));
    if (!user) throw new Error('Customer not found');

    // Phase 1: Validate all lines before mutating state (all-or-nothing)
    const preparedLines = [];
    let total = 0;

    for (const [productId, qty] of entries) {
      if (!Number.isInteger(qty) || qty < 1) {
        throw new Error('Enter a whole number of 1 or more');
      }
      const product = db.products.find((p) => p.product_id === productId);
      if (!product || product.status !== 'Active') {
        throw new Error('A product in your list is no longer available');
      }
      if (product.stock_quantity < qty) {
        throw new Error(
          'Only ' + product.stock_quantity + ' units of ' + product.product_name + ' available'
        );
      }
      const unitPrice = product.price;
      const subtotal = Math.round(unitPrice * qty * 100) / 100;
      total = Math.round((total + subtotal) * 100) / 100;
      preparedLines.push({ product, qty, unitPrice, subtotal });
    }

    // Phase 2: Commit atomically
    const purchaseId = db.sequences.purchases++;
    db.purchases.push({
      purchase_id: purchaseId,
      user_id: Number(userId),
      purchase_date: formatLocalDatetime(new Date()),
      total_amount: total,
      purchase_status: 'Completed'
    });

    for (const line of preparedLines) {
      db.purchase_details.push({
        detail_id: db.sequences.purchase_details++,
        purchase_id: purchaseId,
        product_id: line.product.product_id,
        quantity: line.qty,
        unit_price: line.unitPrice,
        subtotal: line.subtotal
      });
      line.product.stock_quantity -= line.qty;
    }

    saveDb(db);
    return purchaseId;
  }

  /**
   * Administrator cancels a purchase: restores stock and sets status to Cancelled.
   */
  function cancelPurchase(purchaseId) {
    const db = loadDb();
    const id = Number(purchaseId);
    const purchase = db.purchases.find((p) => p.purchase_id === id);
    if (!purchase) throw new Error('Purchase not found');
    if (purchase.purchase_status === 'Cancelled') {
      throw new Error('Purchase is already cancelled');
    }

    const lines = db.purchase_details.filter((d) => d.purchase_id === id);
    for (const line of lines) {
      const prod = db.products.find((p) => p.product_id === line.product_id);
      if (prod) {
        prod.stock_quantity += line.quantity;
      }
    }
    purchase.purchase_status = 'Cancelled';
    saveDb(db);
  }

  function exportJsonBackup() {
    return JSON.stringify(loadDb(), null, 2);
  }

  function importJsonBackup(jsonText) {
    const parsed = JSON.parse(jsonText);
    const requiredArrays = ['users', 'categories', 'products', 'purchases', 'purchase_details'];
    for (const key of requiredArrays) {
      if (!Array.isArray(parsed[key])) {
        throw new Error('Invalid backup file: missing "' + key + '" table.');
      }
    }
    if (!parsed.sequences) {
      throw new Error('Invalid backup file: missing sequence counters.');
    }
    parsed.settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
    saveDb(parsed);
    return parsed;
  }

  global.CPBAStorage = {
    DEFAULT_SETTINGS,
    loadDb,
    saveDb,
    resetToSeedData,
    getSettings,
    updateSettings,
    loadSession,
    saveSession,
    findUserByEmail,
    findUserById,
    registerCustomer,
    updateCustomerProfile,
    deleteCustomer,
    saveCategory,
    deleteCategory,
    saveProduct,
    deleteOrDeactivateProduct,
    savePurchase,
    cancelPurchase,
    exportJsonBackup,
    importJsonBackup,
    formatLocalDatetime
  };
})(window);
