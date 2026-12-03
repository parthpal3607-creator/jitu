/**
 * CPBA Analytics Queries (Module 4)
 * Mirrors includes/analysis.php and Section 4.2.7 Data Accuracy Checks.
 * Rule: Only 'Completed' purchases are counted in totals, rankings, and charts.
 */
(function (global) {
  'use strict';

  function getDefaultPeriod() {
    const V = global.CPBAValidation;
    const settings = global.CPBAStorage.getSettings();
    const toDt = new Date();
    const fromDt = new Date(toDt.getFullYear(), toDt.getMonth() - (settings.defaultMonths || 6), toDt.getDate());
    return {
      fromDate: V.toYmd(fromDt),
      toDate: V.toYmd(toDt)
    };
  }

  function getPeriod(rawFrom, rawTo) {
    const V = global.CPBAValidation;
    const def = getDefaultPeriod();
    let fromDate = rawFrom || def.fromDate;
    let toDate = rawTo || def.toDate;
    let error = null;

    if (!V.validDate(fromDate) || !V.validDate(toDate) || fromDate > toDate) {
      error = 'Choose a valid period';
      fromDate = def.fromDate;
      toDate = def.toDate;
    }

    return {
      fromTs: fromDate + ' 00:00:00',
      toTs: toDate + ' 23:59:59',
      fromDate,
      toDate,
      error
    };
  }

  function completedPurchasesInPeriod(db, fromTs, toTs) {
    return db.purchases.filter(
      (p) =>
        p.purchase_status === 'Completed' &&
        p.purchase_date >= fromTs &&
        p.purchase_date <= toTs
    );
  }

  function popularProducts(fromTs, toTs, limit = 10) {
    const db = global.CPBAStorage.loadDb();
    const completed = completedPurchasesInPeriod(db, fromTs, toTs);
    const completedIds = new Set(completed.map((p) => p.purchase_id));
    const prodById = new Map(db.products.map((p) => [p.product_id, p]));
    const catById = new Map(db.categories.map((c) => [c.category_id, c]));

    const agg = new Map();
    for (const d of db.purchase_details) {
      if (!completedIds.has(d.purchase_id)) continue;
      const prod = prodById.get(d.product_id);
      if (!prod) continue;
      const cat = catById.get(prod.category_id);
      let row = agg.get(prod.product_id);
      if (!row) {
        row = {
          product_id: prod.product_id,
          product_name: prod.product_name,
          category_name: cat ? cat.category_name : 'Uncategorized',
          units_sold: 0,
          sales: 0
        };
        agg.set(prod.product_id, row);
      }
      row.units_sold += Number(d.quantity);
      row.sales = Math.round((row.sales + Number(d.subtotal)) * 100) / 100;
    }

    return Array.from(agg.values())
      .sort((a, b) => {
        if (b.units_sold !== a.units_sold) return b.units_sold - a.units_sold;
        return a.product_name.localeCompare(b.product_name);
      })
      .slice(0, limit);
  }

  function categorySales(fromTs, toTs) {
    const db = global.CPBAStorage.loadDb();
    const completed = completedPurchasesInPeriod(db, fromTs, toTs);
    const completedIds = new Set(completed.map((p) => p.purchase_id));
    const prodById = new Map(db.products.map((p) => [p.product_id, p]));
    const catById = new Map(db.categories.map((c) => [c.category_id, c]));

    const agg = new Map();
    let grandTotal = 0;

    for (const d of db.purchase_details) {
      if (!completedIds.has(d.purchase_id)) continue;
      const prod = prodById.get(d.product_id);
      if (!prod) continue;
      const cat = catById.get(prod.category_id);
      const catId = prod.category_id;
      let row = agg.get(catId);
      if (!row) {
        row = {
          category_id: catId,
          category_name: cat ? cat.category_name : 'Uncategorized',
          units_sold: 0,
          sales: 0,
          share: 0
        };
        agg.set(catId, row);
      }
      row.units_sold += Number(d.quantity);
      row.sales = Math.round((row.sales + Number(d.subtotal)) * 100) / 100;
      grandTotal = Math.round((grandTotal + Number(d.subtotal)) * 100) / 100;
    }

    const rows = Array.from(agg.values()).sort((a, b) => b.sales - a.sales);
    for (const r of rows) {
      r.share = grandTotal > 0 ? Math.round((r.sales * 1000) / grandTotal) / 10 : 0;
    }
    return rows;
  }

  function customerSpending(fromTs, toTs) {
    const db = global.CPBAStorage.loadDb();
    const settings = db.settings || global.CPBAStorage.DEFAULT_SETTINGS;
    const V = global.CPBAValidation;
    const completed = completedPurchasesInPeriod(db, fromTs, toTs);
    const userById = new Map(db.users.map((u) => [u.user_id, u]));

    const agg = new Map();
    for (const p of completed) {
      const user = userById.get(p.user_id);
      if (!user) continue;
      let row = agg.get(user.user_id);
      if (!row) {
        row = {
          user_id: user.user_id,
          name: user.name,
          purchase_count: 0,
          total_spent: 0,
          avg_per_purchase: 0,
          last_purchase: p.purchase_date,
          segment: 'Occasional'
        };
        agg.set(user.user_id, row);
      }
      row.purchase_count += 1;
      row.total_spent = Math.round((row.total_spent + Number(p.total_amount)) * 100) / 100;
      if (p.purchase_date > row.last_purchase) {
        row.last_purchase = p.purchase_date;
      }
    }

    const rows = Array.from(agg.values()).sort((a, b) => b.total_spent - a.total_spent);
    for (const r of rows) {
      r.avg_per_purchase = Math.round((r.total_spent / r.purchase_count) * 100) / 100;
      r.segment = V.classifyCustomer(r.purchase_count, settings.highMin, settings.regularMin);
    }
    return rows;
  }

  function monthlyTrend(fromDate, toDate) {
    const db = global.CPBAStorage.loadDb();
    const fromTs = fromDate + ' 00:00:00';
    const toTs = toDate + ' 23:59:59';
    const completed = completedPurchasesInPeriod(db, fromTs, toTs);

    const byMonth = new Map();
    for (const p of completed) {
      const mKey = p.purchase_date.slice(0, 7);
      let entry = byMonth.get(mKey);
      if (!entry) {
        entry = { purchases: 0, sales: 0 };
        byMonth.set(mKey, entry);
      }
      entry.purchases += 1;
      entry.sales = Math.round((entry.sales + Number(p.total_amount)) * 100) / 100;
    }

    const out = [];
    const startParts = fromDate.slice(0, 7).split('-').map(Number);
    const endParts = toDate.slice(0, 7).split('-').map(Number);
    const cur = new Date(startParts[0], startParts[1] - 1, 1);
    const end = new Date(endParts[0], endParts[1] - 1, 1);

    while (cur <= end) {
      const k = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0');
      const hit = byMonth.get(k);
      out.push({
        month: k,
        purchases: hit ? hit.purchases : 0,
        sales: hit ? hit.sales : 0
      });
      cur.setMonth(cur.getMonth() + 1);
    }

    return out;
  }

  function dashboardTotals(fromTs, toTs) {
    const db = global.CPBAStorage.loadDb();
    const completed = completedPurchasesInPeriod(db, fromTs, toTs);
    const sales = completed.reduce((acc, p) => Math.round((acc + Number(p.total_amount)) * 100) / 100, 0);
    return {
      customers: db.users.filter((u) => u.role === 'customer').length,
      products: db.products.length,
      purchases: completed.length,
      sales
    };
  }

  function runDataAccuracyChecks() {
    const db = global.CPBAStorage.loadDb();

    // AC-01: purchase total differs from sum of its lines
    const sumByPurchase = new Map();
    for (const d of db.purchase_details) {
      sumByPurchase.set(
        d.purchase_id,
        Math.round(((sumByPurchase.get(d.purchase_id) || 0) + Number(d.subtotal)) * 100) / 100
      );
    }
    const ac01Mismatches = db.purchases.filter((p) => {
      const lineSum = sumByPurchase.get(p.purchase_id) || 0;
      return Math.abs(lineSum - Number(p.total_amount)) > 0.009;
    }).length;

    // AC-02: line subtotal differs from quantity * unit_price
    const ac02Mismatches = db.purchase_details.filter((d) => {
      const expected = Math.round(Number(d.quantity) * Number(d.unit_price) * 100) / 100;
      return Math.abs(expected - Number(d.subtotal)) > 0.009;
    }).length;

    // AC-03: negative stock
    const ac03NegativeStock = db.products.filter((p) => Number(p.stock_quantity) < 0).length;

    return {
      ac01Mismatches,
      ac02Mismatches,
      ac03NegativeStock,
      allPassed: ac01Mismatches === 0 && ac02Mismatches === 0 && ac03NegativeStock === 0
    };
  }

  global.CPBAAnalytics = {
    getDefaultPeriod,
    getPeriod,
    popularProducts,
    categorySales,
    customerSpending,
    monthlyTrend,
    dashboardTotals,
    runDataAccuracyChecks
  };
})(window);
