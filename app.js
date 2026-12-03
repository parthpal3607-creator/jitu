/**
 * CPBA Main Application Controller
 * Implements Public, Customer, and Administrator modules in pure Vanilla JS.
 */
(function (global) {
  'use strict';

  const V = global.CPBAValidation;
  const S = global.CPBAStorage;
  const A = global.CPBAAnalytics;
  const C = global.CPBACharts;

  let flashMessages = [];
  let confirmResolver = null;
  let activePeriodState = null;

  // DOM References
  const el = {
    brandLink: document.getElementById('brandLink'),
    sidebarToggleBtn: document.getElementById('sidebarToggleBtn'),
    topNavToggleBtn: document.getElementById('topNavToggleBtn'),
    topNavCollapse: document.getElementById('topNavCollapse'),
    topNavLinks: document.getElementById('topNavLinks'),
    topNavUser: document.getElementById('topNavUser'),
    adminSidebar: document.getElementById('adminSidebar'),
    adminSidebarNav: document.getElementById('adminSidebarNav'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    flashContainer: document.getElementById('flashContainer'),
    appView: document.getElementById('appView'),
    confirmModal: document.getElementById('confirmModal'),
    confirmModalTitle: document.getElementById('confirmModalTitle'),
    confirmModalBody: document.getElementById('confirmModalBody'),
    confirmModalClose: document.getElementById('confirmModalClose'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    confirmOkBtn: document.getElementById('confirmOkBtn')
  };

  /* -------------------- Flash & Modal Helpers -------------------- */
  function flash(type, msg) {
    flashMessages.push({ type, msg });
  }

  function renderFlashes() {
    const icons = {
      success: '&#10003;',
      danger: '&#9888;',
      warning: '&#9888;',
      info: '&#8505;'
    };
    const items = flashMessages.splice(0, flashMessages.length);
    if (!items.length) {
      el.flashContainer.innerHTML = '';
      return;
    }
    el.flashContainer.innerHTML = items
      .map(
        (item, idx) =>
          '<div class="alert alert-' +
          V.e(item.type) +
          '" role="alert">' +
          '<div class="alert-content">' +
          '<span class="alert-icon" aria-hidden="true">' +
          (icons[item.type] || '&#8505;') +
          '</span>' +
          '<span>' +
          V.e(item.msg) +
          '</span>' +
          '</div>' +
          '<button type="button" class="alert-close" data-dismiss-alert="' +
          idx +
          '" aria-label="Dismiss">&times;</button>' +
          '</div>'
      )
      .join('');

    el.flashContainer.querySelectorAll('[data-dismiss-alert]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const box = btn.closest('.alert');
        if (box) box.remove();
      });
    });
  }

  function askConfirm(message, title = 'Confirm action', okLabel = 'Confirm') {
    return new Promise((resolve) => {
      confirmResolver = resolve;
      el.confirmModalTitle.textContent = title;
      el.confirmModalBody.textContent = message;
      el.confirmOkBtn.textContent = okLabel;
      el.confirmModal.hidden = false;
      el.confirmOkBtn.focus();
    });
  }

  function closeConfirm(result) {
    el.confirmModal.hidden = true;
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(result);
    }
  }

  el.confirmOkBtn.addEventListener('click', () => closeConfirm(true));
  el.confirmCancelBtn.addEventListener('click', () => closeConfirm(false));
  el.confirmModalClose.addEventListener('click', () => closeConfirm(false));
  el.confirmModal.addEventListener('click', (ev) => {
    if (ev.target === el.confirmModal) closeConfirm(false);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !el.confirmModal.hidden) closeConfirm(false);
  });

  /* -------------------- Session & Access Control -------------------- */
  function currentUser() {
    const sess = S.loadSession();
    if (!sess.userId) return null;

    const settings = S.getSettings();
    const nowSec = Math.floor(Date.now() / 1000);
    if (sess.lastActive && nowSec - sess.lastActive > settings.sessionTimeout) {
      sess.userId = null;
      sess.lastActive = null;
      S.saveSession(sess);
      flash('warning', 'Your session expired. Please log in again.');
      return null;
    }

    const user = S.findUserById(sess.userId);
    if (!user) {
      sess.userId = null;
      S.saveSession(sess);
      return null;
    }

    sess.lastActive = nowSec;
    S.saveSession(sess);
    return user;
  }

  function homeHashForRole(user) {
    if (!user) return '#/login';
    return user.role === 'admin' ? '#/admin/dashboard' : '#/customer/products';
  }

  function requireRole(role) {
    const u = currentUser();
    if (!u) {
      navigate('#/login');
      return null;
    }
    if (u.role !== role) {
      navigate(homeHashForRole(u));
      return null;
    }
    return u;
  }

  function getUserCart(userId) {
    const sess = S.loadSession();
    return Object.assign({}, (sess.carts && sess.carts[userId]) || {});
  }

  function setUserCart(userId, cart) {
    const sess = S.loadSession();
    if (!sess.carts) sess.carts = {};
    sess.carts[userId] = cart;
    S.saveSession(sess);
  }

  function getCartItemCount(userId) {
    const cart = getUserCart(userId);
    return Object.values(cart).reduce((acc, q) => acc + (parseInt(q, 10) || 0), 0);
  }

  /* -------------------- Routing & Navigation -------------------- */
  function parseHash() {
    const raw = (global.location.hash || '#/home').replace(/^#/, '');
    const qIdx = raw.indexOf('?');
    const path = qIdx === -1 ? raw : raw.slice(0, qIdx);
    const queryStr = qIdx === -1 ? '' : raw.slice(qIdx + 1);
    const params = new URLSearchParams(queryStr);
    return { path: path || '/home', params };
  }

  function navigate(hash) {
    if (global.location.hash === hash) {
      renderRoute();
    } else {
      global.location.hash = hash;
    }
  }

  function closeMobileMenus() {
    el.topNavCollapse.classList.remove('open');
    el.topNavToggleBtn.setAttribute('aria-expanded', 'false');
    el.adminSidebar.classList.remove('open');
    el.sidebarBackdrop.hidden = true;
    el.sidebarToggleBtn.setAttribute('aria-expanded', 'false');
  }

  el.topNavToggleBtn.addEventListener('click', () => {
    const isOpen = el.topNavCollapse.classList.toggle('open');
    el.topNavToggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

  el.sidebarToggleBtn.addEventListener('click', () => {
    const isOpen = el.adminSidebar.classList.toggle('open');
    el.sidebarBackdrop.hidden = !isOpen;
    el.sidebarToggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

  el.sidebarBackdrop.addEventListener('click', closeMobileMenus);

  function renderNavigation(user, currentPath) {
    el.brandLink.setAttribute('href', user ? homeHashForRole(user) : '#/home');

    if (user && user.role === 'admin') {
      // Admin uses left-hand sidebar menu (Section 3.6)
      el.adminSidebar.hidden = false;
      el.sidebarToggleBtn.hidden = false;
      el.topNavToggleBtn.hidden = true;
      el.topNavLinks.innerHTML = '';

      const adminLinks = [
        { href: '#/admin/dashboard', path: '/admin/dashboard', label: 'Dashboard' },
        { href: '#/admin/customers', path: '/admin/customers', label: 'Customers' },
        { href: '#/admin/categories', path: '/admin/categories', label: 'Categories' },
        { href: '#/admin/products', path: '/admin/products', label: 'Products' },
        { href: '#/admin/purchases', path: '/admin/purchases', label: 'Purchases' },
        { href: '#/admin/reports', path: '/admin/reports', label: 'Reports' },
        { href: '#/admin/settings', path: '/admin/settings', label: 'Data & Settings' }
      ];

      el.adminSidebarNav.innerHTML =
        adminLinks
          .map(
            (l) =>
              '<a class="sidebar-link' +
              (currentPath === l.path ? ' active' : '') +
              '" href="' +
              l.href +
              '">' +
              V.e(l.label) +
              '</a>'
          )
          .join('') +
        '<hr class="sidebar-divider">' +
        '<a class="sidebar-link" href="#/logout">Logout</a>';

      el.topNavUser.innerHTML =
        '<span class="user-pill">' +
        V.e(user.name) +
        ' (' +
        V.e(user.role) +
        ')</span>' +
        '<a class="nav-link" href="#/logout">Logout</a>';
    } else if (user && user.role === 'customer') {
      // Customer uses top menu (Section 3.6)
      el.adminSidebar.hidden = true;
      el.sidebarToggleBtn.hidden = true;
      el.topNavToggleBtn.hidden = false;

      const cartCount = getCartItemCount(user.user_id);
      const custLinks = [
        { href: '#/customer/products', path: '/customer/products', label: 'Products' },
        {
          href: '#/customer/record_purchase',
          path: '/customer/record_purchase',
          label: 'Record purchase',
          badgeCount: cartCount
        },
        { href: '#/customer/history', path: '/customer/history', label: 'Purchase history' },
        { href: '#/customer/profile', path: '/customer/profile', label: 'My profile' }
      ];

      el.topNavLinks.innerHTML = custLinks
        .map(
          (l) =>
            '<a class="nav-link' +
            (currentPath === l.path ? ' active' : '') +
            '" href="' +
            l.href +
            '">' +
            V.e(l.label) +
            (l.badgeCount ? ' <span class="nav-badge">' + l.badgeCount + '</span>' : '') +
            '</a>'
        )
        .join('');

      el.topNavUser.innerHTML =
        '<span class="user-pill">' +
        V.e(user.name) +
        ' (' +
        V.e(user.role) +
        ')</span>' +
        '<a class="nav-link" href="#/logout">Logout</a>';
    } else {
      // Public visitor
      el.adminSidebar.hidden = true;
      el.sidebarToggleBtn.hidden = true;
      el.topNavToggleBtn.hidden = false;

      el.topNavLinks.innerHTML =
        '<a class="nav-link' +
        (currentPath === '/home' ? ' active' : '') +
        '" href="#/home">Home</a>';

      el.topNavUser.innerHTML =
        '<a class="nav-link' +
        (currentPath === '/login' ? ' active' : '') +
        '" href="#/login">Login</a>' +
        '<a class="nav-link' +
        (currentPath === '/register' ? ' active' : '') +
        '" href="#/register">Register</a>';
    }
  }

  /* -------------------- Public Views -------------------- */
  function renderHome() {
    const u = currentUser();
    if (u) {
      navigate(homeHashForRole(u));
      return;
    }
    el.appView.innerHTML =
      '<section class="hero-box mb-4">' +
      '<h1>Customer Purchasing Behaviour Analysis</h1>' +
      '<p class="lead">Record purchases, track what customers buy, and see the patterns behind every transaction — built for small businesses in pure HTML5, CSS3, and JavaScript.</p>' +
      '<div class="d-flex flex-wrap gap-2">' +
      '<a class="btn btn-primary" href="#/login">Log in</a>' +
      '<a class="btn btn-outline-secondary" href="#/register">Create an account</a>' +
      '</div>' +
      '</section>' +
      '<section class="grid grid-4">' +
      '<div class="card kpi"><div class="card-body"><div class="label">Module 1</div><div class="fw-semibold mb-2">Registration &amp; Login</div><div class="small text-muted">Role-based access for customers and administrator with hashed passwords and session protection.</div></div></div>' +
      '<div class="card kpi teal"><div class="card-body"><div class="label">Module 2</div><div class="fw-semibold mb-2">Products &amp; Categories</div><div class="small text-muted">Search products by name, filter by category, and manage stock and product status.</div></div></div>' +
      '<div class="card kpi amber"><div class="card-body"><div class="label">Module 3</div><div class="fw-semibold mb-2">Purchase Tracking</div><div class="small text-muted">Atomic purchase recording with real-time stock checks, unit price history, and cancellations.</div></div></div>' +
      '<div class="card kpi green"><div class="card-body"><div class="label">Module 4</div><div class="fw-semibold mb-2">Analytics &amp; Reports</div><div class="small text-muted">Dashboard charts, customer segments (High, Regular, Occasional), print view, and CSV export.</div></div></div>' +
      '</section>';
  }

  function renderRegister(savedValues, errors) {
    const u = currentUser();
    if (u) {
      navigate(homeHashForRole(u));
      return;
    }

    const v = savedValues || { name: '', email: '', mobile: '' };
    const errs = errors || {};

    function fieldHtml(id, label, type, ph) {
      const val = type === 'password' ? '' : V.e(v[id] || '');
      const invalidCls = errs[id] ? ' is-invalid' : '';
      return (
        '<div class="mb-3">' +
        '<label class="form-label" for="' + id + '">' + V.e(label) + '</label>' +
        '<input class="form-control' + invalidCls + '" id="' + id + '" name="' + id + '" type="' + type + '" value="' + val + '" placeholder="' + V.e(ph) + '">' +
        (errs[id] ? '<div class="invalid-feedback"><span aria-hidden="true">&#9888;</span> ' + V.e(errs[id]) + '</div>' : '') +
        '</div>'
      );
    }

    el.appView.innerHTML =
      '<div class="auth-wrap"><div class="card"><div class="card-body">' +
      '<h1 class="page-title mb-3">Create your account</h1>' +
      '<form id="registerForm" novalidate>' +
      fieldHtml('name', 'Full name', 'text', 'Enter your name') +
      fieldHtml('email', 'Email address', 'email', 'name@example.com') +
      fieldHtml('mobile', 'Mobile number', 'text', '10-digit mobile number') +
      fieldHtml('password', 'Password', 'password', 'At least 8 characters') +
      fieldHtml('confirm', 'Confirm password', 'password', 'Re-enter password') +
      '<div class="form-check mb-3">' +
      '<input class="form-check-input" type="checkbox" id="regShowPw">' +
      '<label class="form-check-label" for="regShowPw">Show password</label>' +
      '</div>' +
      '<button class="btn btn-primary w-100" type="submit">Register</button>' +
      '</form>' +
      '<p class="mt-3 mb-0 text-center small">Already registered? <a href="#/login">Log in</a></p>' +
      '</div></div></div>';

    document.getElementById('regShowPw').addEventListener('change', (ev) => {
      const t = ev.target.checked ? 'text' : 'password';
      document.getElementById('password').type = t;
      document.getElementById('confirm').type = t;
    });

    document.getElementById('registerForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const nextV = {
        name: V.clean(form.name.value),
        email: form.email.value.trim().toLowerCase(),
        mobile: form.mobile.value.trim()
      };
      const pw = form.password.value;
      const pw2 = form.confirm.value;
      const nextErr = {};

      if (!V.validName(nextV.name)) {
        nextErr.name = 'Enter your full name (letters and spaces, 2 to 60 characters)';
      }
      if (!V.validEmail(nextV.email)) {
        nextErr.email = 'Enter a valid email address';
      } else if (S.findUserByEmail(nextV.email)) {
        nextErr.email = 'Email already registered';
      }
      if (!V.validMobile(nextV.mobile)) {
        nextErr.mobile = 'Enter a 10-digit mobile number';
      }
      if (!V.strongPassword(pw)) {
        nextErr.password = 'Password needs 8 or more characters with a letter and a digit';
      } else if (pw !== pw2) {
        nextErr.confirm = 'Passwords do not match';
      }

      if (Object.keys(nextErr).length > 0) {
        renderRegister(nextV, nextErr);
        return;
      }

      try {
        S.registerCustomer({
          name: nextV.name,
          email: nextV.email,
          mobile_number: nextV.mobile,
          password: pw
        });
        flash('success', 'Registration successful. Please log in.');
        navigate('#/login');
      } catch (err) {
        nextErr.email = err.message;
        renderRegister(nextV, nextErr);
      }
    });
  }

  function renderLogin(savedEmail = '', inlineError = '') {
    const u = currentUser();
    if (u) {
      navigate(homeHashForRole(u));
      return;
    }

    const db = S.loadDb();
    const sampleCustomer = db.users.find((x) => x.role === 'customer');

    el.appView.innerHTML =
      '<div class="auth-wrap-sm"><div class="card"><div class="card-body">' +
      '<h1 class="page-title mb-3">Log in</h1>' +
      (inlineError
        ? '<div class="alert alert-danger" role="alert"><div class="alert-content"><span class="alert-icon">&#9888;</span><span>' +
          V.e(inlineError) +
          '</span></div></div>'
        : '') +
      '<form id="loginForm" novalidate>' +
      '<div class="mb-3"><label class="form-label" for="loginEmail">Email address</label>' +
      '<input class="form-control" id="loginEmail" name="email" type="email" value="' + V.e(savedEmail) + '" placeholder="name@example.com"></div>' +
      '<div class="mb-2"><label class="form-label" for="loginPassword">Password</label>' +
      '<input class="form-control" id="loginPassword" name="password" type="password" placeholder="Enter password"></div>' +
      '<div class="form-check mb-3">' +
      '<input class="form-check-input" type="checkbox" id="loginShowPw">' +
      '<label class="form-check-label" for="loginShowPw">Show password</label>' +
      '</div>' +
      '<button class="btn btn-primary w-100" type="submit">Log in</button>' +
      '</form>' +
      '<p class="mt-3 mb-0 text-center small">New customer? <a href="#/register">Register here</a></p>' +
      '<div class="demo-box">' +
      '<div class="small fw-semibold mb-2">Sample Accounts (from seeded data)</div>' +
      '<div class="d-flex flex-wrap gap-2">' +
      '<button type="button" class="btn btn-sm btn-outline-secondary" id="fillAdminBtn">Fill Admin</button>' +
      (sampleCustomer
        ? '<button type="button" class="btn btn-sm btn-outline-secondary" id="fillCustomerBtn">Fill Customer</button>'
        : '') +
      '</div>' +
      '<div class="small text-muted mt-2">Admin: <code>admin@cpba.local</code> / <code>Admin@123</code><br>' +
      (sampleCustomer
        ? 'Customer: <code>' + V.e(sampleCustomer.email) + '</code> / <code>Customer@123</code>'
        : '') +
      '</div>' +
      '</div>' +
      '</div></div></div>';

    document.getElementById('loginShowPw').addEventListener('change', (ev) => {
      document.getElementById('loginPassword').type = ev.target.checked ? 'text' : 'password';
    });

    document.getElementById('fillAdminBtn').addEventListener('click', () => {
      document.getElementById('loginEmail').value = 'admin@cpba.local';
      document.getElementById('loginPassword').value = 'Admin@123';
    });

    const fillCustBtn = document.getElementById('fillCustomerBtn');
    if (fillCustBtn && sampleCustomer) {
      fillCustBtn.addEventListener('click', () => {
        document.getElementById('loginEmail').value = sampleCustomer.email;
        document.getElementById('loginPassword').value = 'Customer@123';
      });
    }

    document.getElementById('loginForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const email = form.email.value.trim().toLowerCase();
      const pw = form.password.value;
      const sess = S.loadSession();
      const settings = S.getSettings();
      const nowSec = Math.floor(Date.now() / 1000);

      if (sess.blockUntil && sess.blockUntil > nowSec) {
        const mins = Math.ceil((sess.blockUntil - nowSec) / 60);
        renderLogin(email, 'Too many wrong attempts. Try again in ' + mins + ' minute(s).');
        return;
      }

      if (!email || !pw) {
        renderLogin(email, 'Enter email and password');
        return;
      }

      const user = S.findUserByEmail(email);
      if (user && V.verifyPassword(pw, user.password)) {
        sess.userId = user.user_id;
        sess.lastActive = nowSec;
        sess.fails = 0;
        sess.blockUntil = 0;
        S.saveSession(sess);
        navigate(homeHashForRole(user));
        return;
      }

      sess.fails = (sess.fails || 0) + 1;
      if (sess.fails >= settings.maxFails) {
        sess.blockUntil = nowSec + settings.blockSeconds;
        sess.fails = 0;
      }
      S.saveSession(sess);
      renderLogin(email, 'Invalid email or password');
    });
  }

  function handleLogout() {
    const sess = S.loadSession();
    sess.userId = null;
    sess.lastActive = null;
    S.saveSession(sess);
    flash('success', 'You have been logged out.');
    navigate('#/login');
  }

  /* -------------------- Customer Views -------------------- */
  function renderCustomerProducts(params) {
    const u = requireRole('customer');
    if (!u) return;

    const db = S.loadDb();
    const search = V.clean(params.get('q') || '');
    const catFilter = params.get('category') || '';
    const catMap = new Map(db.categories.map((c) => [c.category_id, c.category_name]));

    let products = db.products.filter((p) => p.status === 'Active');
    if (search) {
      const needle = search.toLowerCase();
      products = products.filter((p) => p.product_name.toLowerCase().includes(needle));
    }
    if (V.validInt(catFilter, 1)) {
      const cid = parseInt(catFilter, 10);
      products = products.filter((p) => p.category_id === cid);
    }
    products.sort((a, b) => a.product_name.localeCompare(b.product_name));

    const categories = [...db.categories].sort((a, b) => a.category_name.localeCompare(b.category_name));

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">Available products</h1>' +
      '<a class="btn btn-teal" href="#/customer/record_purchase">Go to purchase list (' +
      getCartItemCount(u.user_id) +
      ')</a></div>' +
      '<form class="filter-bar mb-3" id="prodFilterForm">' +
      '<div class="filter-field"><label class="form-label" for="searchQ">Search product</label>' +
      '<input class="form-control" id="searchQ" name="q" value="' + V.e(search) + '" placeholder="Search product name"></div>' +
      '<div class="filter-field"><label class="form-label" for="filterCat">Category</label>' +
      '<select class="form-select" id="filterCat" name="category"><option value="">All categories</option>' +
      categories
        .map(
          (c) =>
            '<option value="' +
            c.category_id +
            '"' +
            (String(c.category_id) === String(catFilter) ? ' selected' : '') +
            '>' +
            V.e(c.category_name) +
            '</option>'
        )
        .join('') +
      '</select></div>' +
      '<div><button class="btn btn-primary" type="submit">Search</button> ' +
      (search || catFilter ? '<a class="btn btn-outline-secondary" href="#/customer/products">Reset</a>' : '') +
      '</div></form>' +
      '<div class="table-responsive"><table class="table">' +
      '<thead><tr><th>Product</th><th>Category</th><th class="text-end">Price</th><th class="text-end">Stock</th><th style="width:220px">Add to purchase list</th></tr></thead>' +
      '<tbody>' +
      (products.length
        ? products
            .map(
              (p) =>
                '<tr>' +
                '<td><strong>' + V.e(p.product_name) + '</strong>' +
                (p.description ? '<div class="small text-muted">' + V.e(p.description) + '</div>' : '') +
                '</td>' +
                '<td>' + V.e(catMap.get(p.category_id) || '') + '</td>' +
                '<td class="text-end">' + V.money(p.price) + '</td>' +
                '<td class="text-end">' + Number(p.stock_quantity) + '</td>' +
                '<td>' +
                (p.stock_quantity > 0
                  ? '<form class="d-flex gap-2 add-cart-form" data-pid="' + p.product_id + '">' +
                    '<input class="form-control form-control-sm" type="number" name="qty" value="1" min="1" max="' +
                    Number(p.stock_quantity) +
                    '" style="width:82px" aria-label="Quantity for ' + V.e(p.product_name) + '">' +
                    '<button class="btn btn-sm btn-teal" type="submit">Add</button></form>'
                  : '<span class="text-danger fw-semibold">Out of stock</span>') +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="5" class="text-center text-muted py-4">No products found.</td></tr>') +
      '</tbody></table></div>';

    document.getElementById('prodFilterForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const qVal = V.clean(ev.target.q.value);
      const cVal = ev.target.category.value;
      const qs = new URLSearchParams();
      if (qVal) qs.set('q', qVal);
      if (cVal) qs.set('category', cVal);
      const suffix = qs.toString() ? '?' + qs.toString() : '';
      navigate('#/customer/products' + suffix);
    });

    el.appView.querySelectorAll('.add-cart-form').forEach((form) => {
      form.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const pid = parseInt(form.getAttribute('data-pid'), 10);
        const qtyRaw = form.qty.value.trim();
        const latestDb = S.loadDb();
        const prod = latestDb.products.find((x) => x.product_id === pid && x.status === 'Active');

        if (!prod) {
          flash('danger', 'Product not found');
          renderRoute();
          return;
        }
        if (!V.validInt(qtyRaw, 1)) {
          flash('danger', 'Enter a whole number of 1 or more');
          renderRoute();
          return;
        }
        const qty = parseInt(qtyRaw, 10);
        const cart = getUserCart(u.user_id);
        const nextQty = (cart[pid] || 0) + qty;
        if (nextQty > prod.stock_quantity) {
          flash('danger', 'Only ' + prod.stock_quantity + ' units of ' + prod.product_name + ' available');
          renderRoute();
          return;
        }
        cart[pid] = nextQty;
        setUserCart(u.user_id, cart);
        flash('success', prod.product_name + ' added to your purchase list');
        renderRoute();
      });
    });
  }

  function renderRecordPurchase() {
    const u = requireRole('customer');
    if (!u) return;

    const db = S.loadDb();
    const cart = getUserCart(u.user_id);
    const items = [];
    let total = 0;

    Object.entries(cart).forEach(([pidStr, qtyVal]) => {
      const pid = Number(pidStr);
      const qty = parseInt(qtyVal, 10);
      const prod = db.products.find((p) => p.product_id === pid);
      if (prod && qty > 0) {
        const amount = Math.round(prod.price * qty * 100) / 100;
        total = Math.round((total + amount) * 100) / 100;
        items.push({
          product_id: prod.product_id,
          product_name: prod.product_name,
          price: prod.price,
          stock_quantity: prod.stock_quantity,
          qty,
          amount
        });
      }
    });

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">Your purchase list</h1></div>' +
      (!items.length
        ? '<div class="alert alert-info"><div class="alert-content"><span>Your list is empty. Choose products from the <a href="#/customer/products">product page</a>.</span></div></div>'
        : '<div class="table-responsive mb-3"><table class="table">' +
          '<thead><tr><th>Item</th><th class="text-end">Price</th><th class="text-end">Qty</th><th class="text-end">Amount</th><th></th></tr></thead>' +
          '<tbody>' +
          items
            .map(
              (i) =>
                '<tr>' +
                '<td>' + V.e(i.product_name) + '</td>' +
                '<td class="text-end">' + V.money(i.price) + '</td>' +
                '<td class="text-end">' + i.qty + '</td>' +
                '<td class="text-end">' + V.money(i.amount) + '</td>' +
                '<td class="text-end"><button type="button" class="btn btn-sm btn-outline-danger remove-item-btn" data-pid="' +
                i.product_id +
                '">Remove</button></td>' +
                '</tr>'
            )
            .join('') +
          '</tbody>' +
          '<tfoot><tr><th colspan="3" class="text-end">Total amount</th><th class="text-end">' +
          V.money(total) +
          '</th><th></th></tr></tfoot>' +
          '</table></div>' +
          '<div class="d-flex flex-wrap gap-2">' +
          '<button type="button" class="btn btn-success" id="confirmPurchaseBtn">Confirm purchase</button>' +
          '<button type="button" class="btn btn-outline-secondary" id="clearListBtn">Clear list</button>' +
          '<a class="btn btn-teal ms-auto" href="#/customer/products">Add more products</a>' +
          '</div>');

    el.appView.querySelectorAll('.remove-item-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = Number(btn.getAttribute('data-pid'));
        const nextCart = getUserCart(u.user_id);
        delete nextCart[pid];
        setUserCart(u.user_id, nextCart);
        renderRoute();
      });
    });

    const clearBtn = document.getElementById('clearListBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        setUserCart(u.user_id, {});
        renderRoute();
      });
    }

    const confirmBtn = document.getElementById('confirmPurchaseBtn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        try {
          const newId = S.savePurchase(u.user_id, getUserCart(u.user_id));
          setUserCart(u.user_id, {});
          flash('success', 'Purchase confirmed. Your purchase number is P-' + newId + '.');
          navigate('#/customer/history?id=' + newId);
        } catch (err) {
          flash('danger', err.message);
          renderRoute();
        }
      });
    }
  }

  function renderCustomerHistory(params) {
    const u = requireRole('customer');
    if (!u) return;

    const db = S.loadDb();
    const idParam = params.get('id');

    if (V.validInt(idParam, 1)) {
      const pid = parseInt(idParam, 10);
      const purchase = db.purchases.find((p) => p.purchase_id === pid && p.user_id === u.user_id);
      if (!purchase) {
        el.appView.innerHTML =
          '<div class="alert alert-warning"><div class="alert-content"><span>Purchase not found.</span></div></div>' +
          '<a class="btn btn-outline-secondary" href="#/customer/history">Back to history</a>';
        return;
      }

      const prodMap = new Map(db.products.map((p) => [p.product_id, p.product_name]));
      const lines = db.purchase_details.filter((d) => d.purchase_id === pid);

      el.appView.innerHTML =
        '<div class="page-header">' +
        '<h1 class="page-title">Purchase P-' + purchase.purchase_id + ' ' + V.badge(purchase.purchase_status) + '</h1>' +
        '</div>' +
        '<p class="text-muted">' + V.e(V.fmtDatetime(purchase.purchase_date)) + '</p>' +
        '<div class="table-responsive mb-3"><table class="table">' +
        '<thead><tr><th>Item</th><th class="text-end">Qty</th><th class="text-end">Unit price</th><th class="text-end">Subtotal</th></tr></thead>' +
        '<tbody>' +
        lines
          .map(
            (l) =>
              '<tr><td>' +
              V.e(prodMap.get(l.product_id) || 'Product #' + l.product_id) +
              '</td><td class="text-end">' +
              Number(l.quantity) +
              '</td><td class="text-end">' +
              V.money(l.unit_price) +
              '</td><td class="text-end">' +
              V.money(l.subtotal) +
              '</td></tr>'
          )
          .join('') +
        '</tbody>' +
        '<tfoot><tr><th colspan="3" class="text-end">Total</th><th class="text-end">' +
        V.money(purchase.total_amount) +
        '</th></tr></tfoot></table></div>' +
        '<a class="btn btn-outline-secondary" href="#/customer/history">Back to history</a>';
      return;
    }

    const myPurchases = db.purchases
      .filter((p) => p.user_id === u.user_id)
      .sort((a, b) => (a.purchase_date < b.purchase_date ? 1 : -1));

    const detailQtyByPurchase = new Map();
    for (const d of db.purchase_details) {
      detailQtyByPurchase.set(
        d.purchase_id,
        (detailQtyByPurchase.get(d.purchase_id) || 0) + Number(d.quantity)
      );
    }

    let completedCount = 0;
    let totalSpent = 0;
    myPurchases.forEach((p) => {
      if (p.purchase_status === 'Completed') {
        completedCount += 1;
        totalSpent = Math.round((totalSpent + Number(p.total_amount)) * 100) / 100;
      }
    });

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">My purchase history</h1></div>' +
      '<div class="table-responsive mb-3"><table class="table">' +
      '<thead><tr><th>Purchase</th><th>Date</th><th class="text-end">Items</th><th class="text-end">Total</th><th>Status</th><th></th></tr></thead>' +
      '<tbody>' +
      (myPurchases.length
        ? myPurchases
            .map(
              (p) =>
                '<tr>' +
                '<td>P-' + p.purchase_id + '</td>' +
                '<td>' + V.e(V.fmtDate(p.purchase_date)) + '</td>' +
                '<td class="text-end">' + (detailQtyByPurchase.get(p.purchase_id) || 0) + '</td>' +
                '<td class="text-end">' + V.money(p.total_amount) + '</td>' +
                '<td>' + V.badge(p.purchase_status) + '</td>' +
                '<td class="text-end"><a class="btn btn-sm btn-teal" href="#/customer/history?id=' +
                p.purchase_id +
                '">View details</a></td>' +
                '</tr>'
            )
            .join('')
        : '<tr><td colspan="6" class="text-center text-muted py-4">No purchases yet.</td></tr>') +
      '</tbody></table></div>' +
      '<p><strong>Completed purchases:</strong> ' +
      completedCount +
      ' &nbsp;&nbsp; <strong>Total spent:</strong> ' +
      V.money(totalSpent) +
      '</p>';
  }

  function renderCustomerProfile(savedValues, errors) {
    const u = requireRole('customer');
    if (!u) return;

    const vals = savedValues || { name: u.name, mobile: u.mobile_number };
    const errs = errors || {};

    function pf(id, label, type, val, readonly = false) {
      const invalidCls = errs[id] ? ' is-invalid' : '';
      return (
        '<div class="mb-3">' +
        '<label class="form-label" for="' + id + '">' + V.e(label) + '</label>' +
        '<input class="form-control' + invalidCls + '" id="' + id + '" name="' + id + '" type="' + type + '" value="' + V.e(val) + '"' + (readonly ? ' readonly' : '') + '>' +
        (errs[id] ? '<div class="invalid-feedback"><span aria-hidden="true">&#9888;</span> ' + V.e(errs[id]) + '</div>' : '') +
        '</div>'
      );
    }

    el.appView.innerHTML =
      '<div class="auth-wrap" style="margin-left:0;max-width:540px;"><div class="card"><div class="card-body">' +
      '<h1 class="page-title mb-3">My profile</h1>' +
      '<form id="profileForm" novalidate>' +
      pf('name', 'Full name', 'text', vals.name) +
      pf('email', 'Email (cannot be changed)', 'email', u.email, true) +
      pf('mobile', 'Mobile number', 'text', vals.mobile) +
      '<hr style="border:0;border-top:1px solid var(--border);margin:1.25rem 0;">' +
      '<p class="small text-muted mb-2">Fill the next two fields only if you want to change your password.</p>' +
      pf('current', 'Current password', 'password', '') +
      pf('new_password', 'New password', 'password', '') +
      '<button class="btn btn-primary" type="submit">Save changes</button>' +
      '</form></div></div></div>';

    document.getElementById('profileForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const name = V.clean(form.name.value);
      const mobile = form.mobile.value.trim();
      const cur = form.current.value;
      const newPw = form.new_password.value;
      const nextErr = {};

      if (!V.validName(name)) nextErr.name = 'Enter your full name';
      if (!V.validMobile(mobile)) nextErr.mobile = 'Enter a 10-digit mobile number';
      if (newPw !== '') {
        if (!V.verifyPassword(cur, u.password)) {
          nextErr.current = 'Current password is wrong';
        } else if (!V.strongPassword(newPw)) {
          nextErr.new_password = 'Password needs 8 or more characters with a letter and a digit';
        }
      }

      if (Object.keys(nextErr).length > 0) {
        renderCustomerProfile({ name, mobile }, nextErr);
        return;
      }

      S.updateCustomerProfile(u.user_id, {
        name,
        mobile_number: mobile,
        newPassword: newPw || null
      });
      flash('success', 'Profile updated');
      renderRoute();
    });
  }

  /* -------------------- Administrator Views -------------------- */
  function getEffectivePeriod(params) {
    const rawFrom = params.get('from');
    const rawTo = params.get('to');
    if (!rawFrom && !rawTo && activePeriodState) {
      return A.getPeriod(activePeriodState.fromDate, activePeriodState.toDate);
    }
    const p = A.getPeriod(rawFrom, rawTo);
    if (p.error) {
      flash('danger', p.error);
    }
    activePeriodState = { fromDate: p.fromDate, toDate: p.toDate };
    return p;
  }

  function renderAdminDashboard(params) {
    const u = requireRole('admin');
    if (!u) return;

    const period = getEffectivePeriod(params);
    renderFlashes();

    const totals = A.dashboardTotals(period.fromTs, period.toTs);
    const pop = A.popularProducts(period.fromTs, period.toTs, 5);
    const cat = A.categorySales(period.fromTs, period.toTs);
    const mon = A.monthlyTrend(period.fromDate, period.toDate);
    const topCustomers = A.customerSpending(period.fromTs, period.toTs).slice(0, 5);

    el.appView.innerHTML =
      '<div class="page-header">' +
      '<h1 class="page-title">Dashboard</h1>' +
      '<form class="filter-bar no-print" id="dashPeriodForm">' +
      '<div class="filter-field-sm"><label class="form-label small mb-0" for="dashFrom">From</label>' +
      '<input class="form-control form-control-sm" id="dashFrom" type="date" name="from" value="' + V.e(period.fromDate) + '"></div>' +
      '<div class="filter-field-sm"><label class="form-label small mb-0" for="dashTo">To</label>' +
      '<input class="form-control form-control-sm" id="dashTo" type="date" name="to" value="' + V.e(period.toDate) + '"></div>' +
      '<div><button class="btn btn-sm btn-primary" type="submit">Apply</button></div>' +
      '</form></div>' +
      '<div class="grid grid-4 mb-4">' +
      '<div class="card kpi"><div class="card-body"><div class="label">Total customers</div><div class="value">' + totals.customers + '</div></div></div>' +
      '<div class="card kpi teal"><div class="card-body"><div class="label">Total products</div><div class="value">' + totals.products + '</div></div></div>' +
      '<div class="card kpi amber"><div class="card-body"><div class="label">Purchases in period</div><div class="value">' + totals.purchases + '</div></div></div>' +
      '<div class="card kpi green"><div class="card-body"><div class="label">Sales in period</div><div class="value">' + V.money(totals.sales) + '</div></div></div>' +
      '</div>' +
      (!pop.length
        ? '<div class="alert alert-info"><div class="alert-content"><span>No purchases in this period.</span></div></div>'
        : '') +
      '<div class="grid grid-charts mb-4">' +
      '<div class="card"><div class="card-body"><h2 class="card-title-sm">Most purchased products (units)</h2><div class="chart-box"><canvas id="chartPopular"></canvas></div></div></div>' +
      '<div class="card"><div class="card-body"><h2 class="card-title-sm">Category share of sales</h2><div class="chart-box"><canvas id="chartCategory"></canvas></div></div></div>' +
      '<div class="card"><div class="card-body"><h2 class="card-title-sm">Purchases per month</h2><div class="chart-box"><canvas id="chartMonthly"></canvas></div></div></div>' +
      '</div>' +
      '<h2 class="section-title">Top customers in this period</h2>' +
      '<div class="table-responsive"><table class="table">' +
      '<thead><tr><th>Customer</th><th class="text-end">Purchases</th><th class="text-end">Total spent</th><th>Segment</th></tr></thead>' +
      '<tbody>' +
      (topCustomers.length
        ? topCustomers
            .map(
              (r) =>
                '<tr><td>' + V.e(r.name) + '</td><td class="text-end">' +
                r.purchase_count +
                '</td><td class="text-end">' +
                V.money(r.total_spent) +
                '</td><td>' +
                V.badge(r.segment) +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="4" class="text-center text-muted py-3">No purchases in this period.</td></tr>') +
      '</tbody></table></div>' +
      '<p class="mt-3"><a href="#/admin/reports?from=' +
      V.e(period.fromDate) +
      '&to=' +
      V.e(period.toDate) +
      '">Open detailed reports &rarr;</a></p>';

    C.clearCharts();
    C.renderChart('chartPopular', 'bar', pop.map((r) => r.product_name), pop.map((r) => r.units_sold), 'Units sold');
    C.renderChart('chartCategory', 'pie', cat.map((r) => r.category_name), cat.map((r) => r.sales), 'Sales');
    C.renderChart('chartMonthly', 'line', mon.map((r) => r.month), mon.map((r) => r.purchases), 'Purchases');

    document.getElementById('dashPeriodForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      navigate(
        '#/admin/dashboard?from=' +
          encodeURIComponent(ev.target.from.value) +
          '&to=' +
          encodeURIComponent(ev.target.to.value)
      );
    });
  }

  function renderAdminCustomers(params) {
    const u = requireRole('admin');
    if (!u) return;

    const db = S.loadDb();
    const search = V.clean(params.get('q') || '');

    const completedCounts = new Map();
    for (const p of db.purchases) {
      if (p.purchase_status === 'Completed') {
        completedCounts.set(p.user_id, (completedCounts.get(p.user_id) || 0) + 1);
      }
    }

    let customers = db.users.filter((x) => x.role === 'customer');
    if (search) {
      const needle = search.toLowerCase();
      customers = customers.filter(
        (x) => x.name.toLowerCase().includes(needle) || x.email.toLowerCase().includes(needle)
      );
    }
    customers.sort((a, b) => a.name.localeCompare(b.name));

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">Customers (' + customers.length + ')</h1></div>' +
      '<form class="filter-bar mb-3" id="custSearchForm">' +
      '<div class="filter-field"><label class="form-label" for="custQ">Search customers</label>' +
      '<input class="form-control" id="custQ" name="q" value="' + V.e(search) + '" placeholder="Search by name or email"></div>' +
      '<div><button class="btn btn-primary" type="submit">Search</button> ' +
      (search ? '<a class="btn btn-outline-secondary" href="#/admin/customers">Reset</a>' : '') +
      '</div></form>' +
      '<div class="table-responsive"><table class="table">' +
      '<thead><tr><th>Name</th><th>Email</th><th>Mobile</th><th>Registered</th><th class="text-end">Purchases</th><th></th></tr></thead>' +
      '<tbody>' +
      (customers.length
        ? customers
            .map(
              (c) =>
                '<tr>' +
                '<td>' + V.e(c.name) + '</td>' +
                '<td>' + V.e(c.email) + '</td>' +
                '<td>' + V.e(c.mobile_number) + '</td>' +
                '<td>' + V.e(V.fmtDate(c.registration_date)) + '</td>' +
                '<td class="text-end">' + (completedCounts.get(c.user_id) || 0) + '</td>' +
                '<td class="text-end text-nowrap">' +
                '<a class="btn btn-sm btn-teal" href="#/admin/purchases?user=' + c.user_id + '">Purchases</a> ' +
                '<button type="button" class="btn btn-sm btn-outline-danger del-cust-btn" data-uid="' +
                c.user_id +
                '">Delete</button>' +
                '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="6" class="text-center text-muted py-4">No customers found.</td></tr>') +
      '</tbody></table></div>';

    document.getElementById('custSearchForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const qVal = V.clean(ev.target.q.value);
      navigate('#/admin/customers' + (qVal ? '?q=' + encodeURIComponent(qVal) : ''));
    });

    el.appView.querySelectorAll('.del-cust-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const uid = Number(btn.getAttribute('data-uid'));
        const ok = await askConfirm('Delete this customer?', 'Confirm delete', 'Delete');
        if (!ok) return;
        try {
          S.deleteCustomer(uid);
          flash('success', 'Customer deleted');
        } catch (err) {
          flash('danger', err.message);
        }
        renderRoute();
      });
    });
  }

  function renderAdminCategories(params) {
    const u = requireRole('admin');
    if (!u) return;

    const db = S.loadDb();
    const editId = params.get('edit');
    const editCat = V.validInt(editId, 1)
      ? db.categories.find((c) => c.category_id === parseInt(editId, 10)) || null
      : null;

    const prodCounts = new Map();
    for (const p of db.products) {
      prodCounts.set(p.category_id, (prodCounts.get(p.category_id) || 0) + 1);
    }

    const categories = [...db.categories].sort((a, b) => a.category_name.localeCompare(b.category_name));

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">Categories</h1></div>' +
      '<div class="grid grid-admin-split">' +
      '<div class="card"><div class="card-body">' +
      '<h2 class="card-title-sm">' + (editCat ? 'Edit category' : 'Add category') + '</h2>' +
      '<form id="categoryForm">' +
      '<input type="hidden" name="category_id" value="' + (editCat ? editCat.category_id : '') + '">' +
      '<div class="mb-2"><label class="form-label" for="catName">Name</label>' +
      '<input class="form-control" id="catName" name="category_name" maxlength="50" value="' + V.e(editCat ? editCat.category_name : '') + '"></div>' +
      '<div class="mb-3"><label class="form-label" for="catDesc">Description</label>' +
      '<input class="form-control" id="catDesc" name="description" maxlength="255" value="' + V.e(editCat ? editCat.description || '' : '') + '"></div>' +
      '<div class="d-flex gap-2">' +
      '<button class="btn btn-primary" type="submit">' + (editCat ? 'Update' : 'Add') + '</button>' +
      (editCat ? '<a class="btn btn-outline-secondary" href="#/admin/categories">Cancel</a>' : '') +
      '</div></form></div></div>' +
      '<div class="table-responsive"><table class="table">' +
      '<thead><tr><th>Name</th><th>Description</th><th class="text-end">Products</th><th></th></tr></thead>' +
      '<tbody>' +
      categories
        .map(
          (c) =>
            '<tr><td>' + V.e(c.category_name) + '</td><td>' + V.e(c.description || '') + '</td>' +
            '<td class="text-end">' + (prodCounts.get(c.category_id) || 0) + '</td>' +
            '<td class="text-end text-nowrap">' +
            '<a class="btn btn-sm btn-teal" href="#/admin/categories?edit=' + c.category_id + '">Edit</a> ' +
            '<button type="button" class="btn btn-sm btn-outline-danger del-cat-btn" data-cid="' + c.category_id + '">Delete</button>' +
            '</td></tr>'
        )
        .join('') +
      '</tbody></table></div></div>';

    document.getElementById('categoryForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const cid = form.category_id.value;
      const name = V.clean(form.category_name.value);
      const desc = V.clean(form.description.value);

      if (!name || name.length > 50) {
        flash('danger', 'Category name is required (up to 50 characters)');
        renderRoute();
        return;
      }
      if (desc.length > 255) {
        flash('danger', 'Description is too long');
        renderRoute();
        return;
      }

      try {
        const res = S.saveCategory({ category_id: cid || null, category_name: name, description: desc });
        flash('success', res.action === 'updated' ? 'Category updated' : 'Category added');
        navigate('#/admin/categories');
      } catch (err) {
        flash('danger', err.message);
        renderRoute();
      }
    });

    el.appView.querySelectorAll('.del-cat-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const cid = Number(btn.getAttribute('data-cid'));
        const ok = await askConfirm('Delete this category?', 'Confirm delete', 'Delete');
        if (!ok) return;
        try {
          S.deleteCategory(cid);
          flash('success', 'Category deleted');
        } catch (err) {
          flash('danger', err.message);
        }
        renderRoute();
      });
    });
  }

  function renderAdminProducts(params) {
    const u = requireRole('admin');
    if (!u) return;

    const db = S.loadDb();
    const editId = params.get('edit');
    const editProd = V.validInt(editId, 1)
      ? db.products.find((p) => p.product_id === parseInt(editId, 10)) || null
      : null;

    const categories = [...db.categories].sort((a, b) => a.category_name.localeCompare(b.category_name));
    const catMap = new Map(categories.map((c) => [c.category_id, c.category_name]));
    const products = [...db.products].sort((a, b) => a.product_name.localeCompare(b.product_name));

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">Products</h1></div>' +
      '<div class="card mb-4"><div class="card-body">' +
      '<h2 class="card-title-sm">' + (editProd ? 'Edit product' : 'Add product') + '</h2>' +
      '<form id="productForm" class="grid grid-4">' +
      '<input type="hidden" name="product_id" value="' + (editProd ? editProd.product_id : '') + '">' +
      '<div><label class="form-label" for="prodName">Name</label>' +
      '<input class="form-control" id="prodName" name="product_name" maxlength="100" value="' + V.e(editProd ? editProd.product_name : '') + '"></div>' +
      '<div><label class="form-label" for="prodCat">Category</label>' +
      '<select class="form-select" id="prodCat" name="category_id"><option value="">Choose</option>' +
      categories
        .map(
          (c) =>
            '<option value="' +
            c.category_id +
            '"' +
            (editProd && editProd.category_id === c.category_id ? ' selected' : '') +
            '>' +
            V.e(c.category_name) +
            '</option>'
        )
        .join('') +
      '</select></div>' +
      '<div><label class="form-label" for="prodPrice">Price (Rs.)</label>' +
      '<input class="form-control" id="prodPrice" name="price" value="' + V.e(editProd ? editProd.price : '') + '"></div>' +
      '<div class="grid grid-2" style="gap:0.5rem;">' +
      '<div><label class="form-label" for="prodStock">Stock</label>' +
      '<input class="form-control" id="prodStock" name="stock_quantity" value="' + V.e(editProd ? editProd.stock_quantity : '0') + '"></div>' +
      '<div><label class="form-label" for="prodStatus">Status</label>' +
      '<select class="form-select" id="prodStatus" name="status">' +
      '<option' + (!editProd || editProd.status === 'Active' ? ' selected' : '') + '>Active</option>' +
      '<option' + (editProd && editProd.status === 'Inactive' ? ' selected' : '') + '>Inactive</option>' +
      '</select></div></div>' +
      '<div style="grid-column:1 / -1;"><label class="form-label" for="prodDesc">Description</label>' +
      '<input class="form-control" id="prodDesc" name="description" value="' + V.e(editProd ? editProd.description || '' : '') + '"></div>' +
      '<div style="grid-column:1 / -1;" class="d-flex gap-2">' +
      '<button class="btn btn-primary" type="submit">' + (editProd ? 'Update product' : 'Add product') + '</button>' +
      (editProd ? '<a class="btn btn-outline-secondary" href="#/admin/products">Cancel</a>' : '') +
      '</div></form></div></div>' +
      '<div class="table-responsive"><table class="table">' +
      '<thead><tr><th>Product</th><th>Category</th><th class="text-end">Price</th><th class="text-end">Stock</th><th>Status</th><th></th></tr></thead>' +
      '<tbody>' +
      products
        .map(
          (p) =>
            '<tr><td>' + V.e(p.product_name) + '</td><td>' + V.e(catMap.get(p.category_id) || '') + '</td>' +
            '<td class="text-end">' + V.money(p.price) + '</td>' +
            '<td class="text-end">' + Number(p.stock_quantity) + '</td>' +
            '<td>' + V.badge(p.status) + '</td>' +
            '<td class="text-end text-nowrap">' +
            '<a class="btn btn-sm btn-teal" href="#/admin/products?edit=' + p.product_id + '">Edit</a> ' +
            '<button type="button" class="btn btn-sm btn-outline-danger del-prod-btn" data-pid="' + p.product_id + '">Delete</button>' +
            '</td></tr>'
        )
        .join('') +
      '</tbody></table></div>';

    document.getElementById('productForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const pid = form.product_id.value;
      const name = V.clean(form.product_name.value);
      const cat = form.category_id.value;
      const desc = form.description.value.trim();
      const price = form.price.value.trim();
      const stock = form.stock_quantity.value.trim();
      const status = form.status.value === 'Inactive' ? 'Inactive' : 'Active';

      if (!name || name.length > 100) {
        flash('danger', 'Product name is required');
        renderRoute();
        return;
      }
      if (!V.validInt(cat, 1)) {
        flash('danger', 'Choose a category');
        renderRoute();
        return;
      }
      if (!V.validPrice(price)) {
        flash('danger', 'Enter a valid price');
        renderRoute();
        return;
      }
      if (!V.validInt(stock, 0)) {
        flash('danger', 'Enter a valid stock quantity');
        renderRoute();
        return;
      }

      try {
        const res = S.saveProduct({
          product_id: pid || null,
          product_name: name,
          category_id: cat,
          description: desc,
          price,
          stock_quantity: stock,
          status
        });
        flash('success', res.action === 'updated' ? 'Product updated' : 'Product added');
        navigate('#/admin/products');
      } catch (err) {
        flash('danger', err.message);
        renderRoute();
      }
    });

    el.appView.querySelectorAll('.del-prod-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = Number(btn.getAttribute('data-pid'));
        const ok = await askConfirm('Delete this product?', 'Confirm delete', 'Delete');
        if (!ok) return;
        try {
          const res = S.deleteOrDeactivateProduct(pid);
          if (res.action === 'deactivated') {
            flash('warning', 'This product has been purchased, so it was marked Inactive instead of being deleted');
          } else {
            flash('success', 'Product deleted');
          }
        } catch (err) {
          flash('danger', err.message);
        }
        renderRoute();
      });
    });
  }

  function renderAdminPurchases(params) {
    const u = requireRole('admin');
    if (!u) return;

    const db = S.loadDb();
    const idParam = params.get('id');
    const userMap = new Map(db.users.map((x) => [x.user_id, x]));

    if (V.validInt(idParam, 1)) {
      const pid = parseInt(idParam, 10);
      const purchase = db.purchases.find((p) => p.purchase_id === pid);
      if (!purchase) {
        el.appView.innerHTML =
          '<div class="alert alert-warning"><div class="alert-content"><span>Purchase not found.</span></div></div>' +
          '<a class="btn btn-outline-secondary" href="#/admin/purchases">Back</a>';
        return;
      }
      const buyer = userMap.get(purchase.user_id);
      const prodMap = new Map(db.products.map((p) => [p.product_id, p.product_name]));
      const lines = db.purchase_details.filter((d) => d.purchase_id === pid);

      el.appView.innerHTML =
        '<div class="page-header"><h1 class="page-title">Purchase P-' +
        purchase.purchase_id +
        ' ' +
        V.badge(purchase.purchase_status) +
        '</h1></div>' +
        '<p class="text-muted">' +
        V.e(buyer ? buyer.name : 'Unknown') +
        (buyer ? ' (' + V.e(buyer.email) + ')' : '') +
        ' &middot; ' +
        V.e(V.fmtDatetime(purchase.purchase_date)) +
        '</p>' +
        '<div class="table-responsive mb-3"><table class="table">' +
        '<thead><tr><th>Item</th><th class="text-end">Qty</th><th class="text-end">Unit price</th><th class="text-end">Subtotal</th></tr></thead>' +
        '<tbody>' +
        lines
          .map(
            (l) =>
              '<tr><td>' +
              V.e(prodMap.get(l.product_id) || 'Product #' + l.product_id) +
              '</td><td class="text-end">' +
              Number(l.quantity) +
              '</td><td class="text-end">' +
              V.money(l.unit_price) +
              '</td><td class="text-end">' +
              V.money(l.subtotal) +
              '</td></tr>'
          )
          .join('') +
        '</tbody><tfoot><tr><th colspan="3" class="text-end">Total</th><th class="text-end">' +
        V.money(purchase.total_amount) +
        '</th></tr></tfoot></table></div>' +
        '<div class="d-flex gap-2">' +
        '<a class="btn btn-outline-secondary" href="#/admin/purchases">Back</a>' +
        (purchase.purchase_status !== 'Cancelled'
          ? '<button type="button" class="btn btn-outline-danger" id="cancelPurchaseBtn">Cancel purchase</button>'
          : '') +
        '</div>';

      const cancelBtn = document.getElementById('cancelPurchaseBtn');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', async () => {
          const ok = await askConfirm(
            'Cancel this purchase? Stock will be restored.',
            'Cancel purchase',
            'Cancel purchase'
          );
          if (!ok) return;
          try {
            S.cancelPurchase(purchase.purchase_id);
            flash('success', 'Purchase cancelled and stock restored');
          } catch (err) {
            flash('danger', err.message);
          }
          renderRoute();
        });
      }
      return;
    }

    const userFilter = params.get('user') || '';
    const fromFilter = params.get('from') || '';
    const toFilter = params.get('to') || '';

    let rows = [...db.purchases];
    if (V.validInt(userFilter, 1)) {
      const uid = parseInt(userFilter, 10);
      rows = rows.filter((p) => p.user_id === uid);
    }
    if (V.validDate(fromFilter)) {
      const fromTs = fromFilter + ' 00:00:00';
      rows = rows.filter((p) => p.purchase_date >= fromTs);
    }
    if (V.validDate(toFilter)) {
      const toTs = toFilter + ' 23:59:59';
      rows = rows.filter((p) => p.purchase_date <= toTs);
    }
    rows.sort((a, b) => (a.purchase_date < b.purchase_date ? 1 : -1));
    rows = rows.slice(0, 300);

    const customers = db.users
      .filter((x) => x.role === 'customer')
      .sort((a, b) => a.name.localeCompare(b.name));

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">All purchases</h1></div>' +
      '<form class="filter-bar mb-3" id="purFilterForm">' +
      '<div class="filter-field"><label class="form-label" for="purUser">Customer</label>' +
      '<select class="form-select" id="purUser" name="user"><option value="">All customers</option>' +
      customers
        .map(
          (c) =>
            '<option value="' +
            c.user_id +
            '"' +
            (String(c.user_id) === String(userFilter) ? ' selected' : '') +
            '>' +
            V.e(c.name) +
            '</option>'
        )
        .join('') +
      '</select></div>' +
      '<div class="filter-field-sm"><label class="form-label" for="purFrom">From</label>' +
      '<input class="form-control" id="purFrom" type="date" name="from" value="' + V.e(fromFilter) + '"></div>' +
      '<div class="filter-field-sm"><label class="form-label" for="purTo">To</label>' +
      '<input class="form-control" id="purTo" type="date" name="to" value="' + V.e(toFilter) + '"></div>' +
      '<div><button class="btn btn-primary" type="submit">Filter</button> ' +
      (userFilter || fromFilter || toFilter
        ? '<a class="btn btn-outline-secondary" href="#/admin/purchases">Reset</a>'
        : '') +
      '</div></form>' +
      '<div class="table-responsive"><table class="table">' +
      '<thead><tr><th>Purchase</th><th>Customer</th><th>Date</th><th class="text-end">Total</th><th>Status</th><th></th></tr></thead>' +
      '<tbody>' +
      (rows.length
        ? rows
            .map((r) => {
              const buyer = userMap.get(r.user_id);
              return (
                '<tr><td>P-' +
                r.purchase_id +
                '</td><td>' +
                V.e(buyer ? buyer.name : 'Unknown') +
                '</td><td>' +
                V.e(V.fmtDate(r.purchase_date)) +
                '</td><td class="text-end">' +
                V.money(r.total_amount) +
                '</td><td>' +
                V.badge(r.purchase_status) +
                '</td><td class="text-end"><a class="btn btn-sm btn-teal" href="#/admin/purchases?id=' +
                r.purchase_id +
                '">View</a></td></tr>'
              );
            })
            .join('')
        : '<tr><td colspan="6" class="text-center text-muted py-4">No purchases found.</td></tr>') +
      '</tbody></table></div>';

    document.getElementById('purFilterForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const qs = new URLSearchParams();
      if (ev.target.user.value) qs.set('user', ev.target.user.value);
      if (ev.target.from.value) qs.set('from', ev.target.from.value);
      if (ev.target.to.value) qs.set('to', ev.target.to.value);
      navigate('#/admin/purchases' + (qs.toString() ? '?' + qs.toString() : ''));
    });
  }

  function downloadCsv(filename, cols, rows) {
    const escapeCell = (cell) => {
      const s = String(cell == null ? '' : cell);
      if (/[",\n\r]/.test(s)) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };
    const lines = [cols.map(escapeCell).join(',')].concat(
      rows.map((r) => r.map(escapeCell).join(','))
    );
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderAdminReports(params) {
    const u = requireRole('admin');
    if (!u) return;

    const period = getEffectivePeriod(params);
    renderFlashes();

    const titles = {
      popular: 'Popular products',
      category: 'Category analysis',
      spending: 'Customer spending',
      monthly: 'Monthly purchases',
      frequency: 'Purchase frequency'
    };

    let type = params.get('type') || 'popular';
    if (!titles[type]) type = 'popular';

    let cols = [];
    let rows = [];
    let chart = null;

    if (type === 'popular') {
      const data = A.popularProducts(period.fromTs, period.toTs, 10);
      cols = ['Rank', 'Product', 'Category', 'Units sold', 'Sales (Rs.)'];
      rows = data.map((r, i) => [
        i + 1,
        r.product_name,
        r.category_name,
        r.units_sold,
        V.numberFmt(r.sales)
      ]);
      chart = {
        type: 'bar',
        labels: data.map((r) => r.product_name),
        values: data.map((r) => r.units_sold),
        label: 'Units sold'
      };
    } else if (type === 'category') {
      const data = A.categorySales(period.fromTs, period.toTs);
      cols = ['Category', 'Units sold', 'Sales (Rs.)', 'Share (%)'];
      rows = data.map((r) => [
        r.category_name,
        r.units_sold,
        V.numberFmt(r.sales),
        r.share
      ]);
      chart = {
        type: 'pie',
        labels: data.map((r) => r.category_name),
        values: data.map((r) => r.sales),
        label: 'Sales'
      };
    } else if (type === 'spending') {
      const data = A.customerSpending(period.fromTs, period.toTs);
      cols = ['Customer', 'Purchases', 'Total spent (Rs.)', 'Average per purchase (Rs.)', 'Last purchase'];
      rows = data.map((r) => [
        r.name,
        r.purchase_count,
        V.numberFmt(r.total_spent),
        V.numberFmt(r.avg_per_purchase),
        V.fmtDate(r.last_purchase)
      ]);
    } else if (type === 'monthly') {
      const data = A.monthlyTrend(period.fromDate, period.toDate);
      cols = ['Month', 'Purchases', 'Sales (Rs.)'];
      rows = data.map((r) => [r.month, r.purchases, V.numberFmt(r.sales)]);
      chart = {
        type: 'line',
        labels: data.map((r) => r.month),
        values: data.map((r) => r.purchases),
        label: 'Purchases'
      };
    } else {
      const data = A.customerSpending(period.fromTs, period.toTs).sort(
        (a, b) => b.purchase_count - a.purchase_count
      );
      cols = ['Customer', 'Purchases', 'Segment'];
      rows = data.map((r) => [r.name, r.purchase_count, r.segment]);
    }

    const qs = 'from=' + encodeURIComponent(period.fromDate) + '&to=' + encodeURIComponent(period.toDate);
    const hasRows =
      type === 'monthly'
        ? rows.some((r) => Number(r[1]) > 0)
        : rows.length > 0;

    el.appView.innerHTML =
      '<ul class="nav-pills no-print" role="tablist">' +
      Object.entries(titles)
        .map(
          ([k, label]) =>
            '<li><button type="button" class="pill-btn' +
            (k === type ? ' active' : '') +
            '" data-report-type="' +
            k +
            '">' +
            V.e(label) +
            '</button></li>'
        )
        .join('') +
      '</ul>' +
      '<form class="filter-bar mb-3 no-print" id="reportPeriodForm">' +
      '<div class="filter-field-sm"><label class="form-label small mb-0" for="repFrom">From</label>' +
      '<input class="form-control form-control-sm" id="repFrom" type="date" name="from" value="' + V.e(period.fromDate) + '"></div>' +
      '<div class="filter-field-sm"><label class="form-label small mb-0" for="repTo">To</label>' +
      '<input class="form-control form-control-sm" id="repTo" type="date" name="to" value="' + V.e(period.toDate) + '"></div>' +
      '<div><button class="btn btn-sm btn-primary" type="submit">Apply</button></div>' +
      '<div class="ms-auto d-flex gap-2">' +
      '<button type="button" class="btn btn-sm btn-outline-secondary" id="printReportBtn">Print report</button>' +
      '<button type="button" class="btn btn-sm btn-success" id="downloadCsvBtn">Download CSV</button>' +
      '</div></form>' +
      '<h1 class="page-title mb-2">' + V.e(titles[type]) + '</h1>' +
      '<p class="text-muted mb-3">Period: ' +
      V.e(V.fmtDate(period.fromDate)) +
      ' to ' +
      V.e(V.fmtDate(period.toDate)) +
      ' &middot; Completed purchases only &middot; ' +
      rows.length +
      ' row(s)</p>' +
      (!hasRows && type !== 'monthly'
        ? '<div class="alert alert-info"><div class="alert-content"><span>No purchases in this period.</span></div></div>'
        : (chart
            ? '<div class="card mb-3"><div class="card-body"><div class="chart-box"><canvas id="reportChart"></canvas></div></div></div>'
            : '') +
          '<div class="table-responsive"><table class="table">' +
          '<thead><tr>' +
          cols.map((c) => '<th>' + V.e(c) + '</th>').join('') +
          '</tr></thead><tbody>' +
          rows
            .map((r) => {
              return (
                '<tr>' +
                r
                  .map((cell, idx) => {
                    if (type === 'frequency' && idx === 2) {
                      return '<td>' + V.badge(cell) + '</td>';
                    }
                    return '<td>' + V.e(cell) + '</td>';
                  })
                  .join('') +
                '</tr>'
              );
            })
            .join('') +
          '</tbody></table></div>');

    C.clearCharts();
    if (chart && (hasRows || type === 'monthly')) {
      C.renderChart('reportChart', chart.type, chart.labels, chart.values, chart.label);
    }

    el.appView.querySelectorAll('[data-report-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate('#/admin/reports?type=' + btn.getAttribute('data-report-type') + '&' + qs);
      });
    });

    document.getElementById('reportPeriodForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      navigate(
        '#/admin/reports?type=' +
          encodeURIComponent(type) +
          '&from=' +
          encodeURIComponent(ev.target.from.value) +
          '&to=' +
          encodeURIComponent(ev.target.to.value)
      );
    });

    document.getElementById('printReportBtn').addEventListener('click', () => {
      global.print();
    });

    document.getElementById('downloadCsvBtn').addEventListener('click', () => {
      const filename = 'cpba_' + type + '_' + period.fromDate + '_' + period.toDate + '.csv';
      downloadCsv(filename, cols, rows);
    });
  }

  function runSelfTests() {
    const checks = [];
    const check = (id, what, actual, expected) => {
      checks.push({ id, what, ok: actual === expected, actual, expected });
    };

    check('UT-01', "validName('Ravi Kumar')", V.validName('Ravi Kumar'), true);
    check('UT-01', "validName('R4vi')", V.validName('R4vi'), false);
    check('UT-02', "validEmail('a@b.com')", V.validEmail('a@b.com'), true);
    check('UT-02', "validEmail('ab.com')", V.validEmail('ab.com'), false);
    check('UT-03', "validMobile('9876543210')", V.validMobile('9876543210'), true);
    check('UT-03', "validMobile('1234567890')", V.validMobile('1234567890'), false);
    check('UT-03', "validMobile('98765')", V.validMobile('98765'), false);
    check('UT-04', "strongPassword('abc12345')", V.strongPassword('abc12345'), true);
    check('UT-04', "strongPassword('abcdefgh')", V.strongPassword('abcdefgh'), false);
    check('UT-04', "strongPassword('12345678')", V.strongPassword('12345678'), false);
    check('UT-04', "strongPassword('ab12')", V.strongPassword('ab12'), false);
    check('UT-05', "validPrice('49.50')", V.validPrice('49.50'), true);
    check('UT-05', "validPrice('0')", V.validPrice('0'), false);
    check('UT-05', "validPrice('10.555')", V.validPrice('10.555'), false);
    check('UT-05', "validPrice('-5')", V.validPrice('-5'), false);
    check('UT-06', "validInt('5', 1)", V.validInt('5', 1), true);
    check('UT-06', "validInt('0', 1)", V.validInt('0', 1), false);
    check('UT-06', "validInt('2.5', 0)", V.validInt('2.5', 0), false);
    check('UT-07', "validDate('2026-11-30')", V.validDate('2026-11-30'), true);
    check('UT-07', "validDate('2026-02-30')", V.validDate('2026-02-30'), false);
    check('UT-08', 'classifyCustomer(5)', V.classifyCustomer(5), 'High');
    check('UT-08', 'classifyCustomer(4)', V.classifyCustomer(4), 'Regular');
    check('UT-08', 'classifyCustomer(2)', V.classifyCustomer(2), 'Regular');
    check('UT-08', 'classifyCustomer(1)', V.classifyCustomer(1), 'Occasional');

    const m = A.monthlyTrend('2001-01-01', '2001-06-30');
    check('UT-09', 'monthlyTrend 6 rows', m.length, 6);
    check(
      'UT-09',
      'all 6 months zero',
      m.reduce((acc, r) => acc + r.purchases, 0),
      0
    );

    const p = A.getPeriod('2026-12-01', '2026-01-01');
    check('UT-10', 'invalid period fallback', p.error, 'Choose a valid period');
    check('UT-11', "escapeHtml('<b>x</b>')", V.e('<b>x</b>'), '&lt;b&gt;x&lt;/b&gt;');
    check('UT-12', 'money(1234.5)', V.money(1234.5), 'Rs. 1,234.50');

    const ac = A.runDataAccuracyChecks();
    check('AC-01', 'Purchase totals match sum of lines', ac.ac01Mismatches, 0);
    check('AC-02', 'Line subtotals match qty * price', ac.ac02Mismatches, 0);
    check('AC-03', 'No negative product stock', ac.ac03NegativeStock, 0);

    return checks;
  }

  function renderAdminSettings() {
    const u = requireRole('admin');
    if (!u) return;

    const settings = S.getSettings();
    const ac = A.runDataAccuracyChecks();

    el.appView.innerHTML =
      '<div class="page-header"><h1 class="page-title">Data, Backup &amp; Settings</h1></div>' +
      '<div class="grid grid-2 mb-4">' +
      '<div class="card"><div class="card-body">' +
      '<h2 class="card-title-sm">Customer Segment Thresholds</h2>' +
      '<p class="small text-muted">Configure the minimum Completed purchases in the selected period for each customer segment.</p>' +
      '<form id="settingsForm">' +
      '<div class="mb-3"><label class="form-label" for="highMin">High frequency minimum (default 5)</label>' +
      '<input class="form-control" id="highMin" name="highMin" type="number" min="2" value="' + settings.highMin + '"></div>' +
      '<div class="mb-3"><label class="form-label" for="regularMin">Regular frequency minimum (default 2)</label>' +
      '<input class="form-control" id="regularMin" name="regularMin" type="number" min="1" value="' + settings.regularMin + '"></div>' +
      '<button class="btn btn-primary" type="submit">Save thresholds</button>' +
      '</form></div></div>' +
      '<div class="card"><div class="card-body">' +
      '<h2 class="card-title-sm">Database Backup &amp; Reset</h2>' +
      '<p class="small text-muted">Export all 5 relational tables as JSON, restore from a backup file, or reset to the 600-purchase sample dataset.</p>' +
      '<div class="d-flex flex-wrap gap-2 mb-3">' +
      '<button type="button" class="btn btn-teal" id="exportJsonBtn">Export JSON backup</button>' +
      '<label class="btn btn-outline-secondary mb-0" for="importJsonInput">Import JSON backup</label>' +
      '<input type="file" id="importJsonInput" accept="application/json,.json" hidden>' +
      '<button type="button" class="btn btn-outline-danger" id="resetSeedBtn">Reset sample data</button>' +
      '</div>' +
      '<div class="small">' +
      '<strong>Live Data Integrity Status:</strong> ' +
      (ac.allPassed ? V.badge('Completed') + ' All accuracy checks passed (0 mismatches)' : V.badge('Cancelled') + ' Integrity issue found') +
      '</div>' +
      '</div></div></div>' +
      '<div class="card"><div class="card-body">' +
      '<div class="d-flex justify-content-between align-items-center mb-3">' +
      '<h2 class="card-title-sm mb-0">Built-in Unit &amp; Data Accuracy Checks</h2>' +
      '<button type="button" class="btn btn-sm btn-primary" id="runTestsBtn">Run verification checks</button>' +
      '</div>' +
      '<div id="selfTestResults" class="small text-muted">Click "Run verification checks" to execute UT-01 through UT-12 and AC-01 through AC-03.</div>' +
      '</div></div>';

    document.getElementById('settingsForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const high = parseInt(ev.target.highMin.value, 10);
      const reg = parseInt(ev.target.regularMin.value, 10);
      if (!Number.isInteger(high) || !Number.isInteger(reg) || reg < 1 || high <= reg) {
        flash('danger', 'High threshold must be greater than Regular threshold (minimum 1).');
        renderRoute();
        return;
      }
      S.updateSettings({ highMin: high, regularMin: reg });
      flash('success', 'Segment thresholds updated.');
      renderRoute();
    });

    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const json = S.exportJsonBackup();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = 'cpba_backup_' + V.toYmd(new Date()) + '.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.getElementById('importJsonInput').addEventListener('change', (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          S.importJsonBackup(reader.result);
          flash('success', 'Database backup restored successfully.');
        } catch (err) {
          flash('danger', err.message);
        }
        renderRoute();
      };
      reader.readAsText(file);
    });

    document.getElementById('resetSeedBtn').addEventListener('click', async () => {
      const ok = await askConfirm(
        'Reset the database to the original 24 products, 40 customers, and 600 sample purchases?',
        'Reset sample data',
        'Reset database'
      );
      if (!ok) return;
      S.resetToSeedData();
      flash('success', 'Database reset to initial sample data.');
      renderRoute();
    });

    document.getElementById('runTestsBtn').addEventListener('click', () => {
      const results = runSelfTests();
      const passed = results.filter((r) => r.ok).length;
      const box = document.getElementById('selfTestResults');
      box.innerHTML =
        '<p class="mb-2"><strong>' +
        passed +
        ' / ' +
        results.length +
        ' checks passed</strong></p>' +
        '<div class="table-responsive"><table class="table">' +
        '<thead><tr><th>ID</th><th>Check</th><th>Status</th></tr></thead>' +
        '<tbody>' +
        results
          .map(
            (r) =>
              '<tr><td>' +
              V.e(r.id) +
              '</td><td><code>' +
              V.e(r.what) +
              '</code></td><td>' +
              (r.ok ? V.badge('Active').replace('Active', 'PASS') : V.badge('Cancelled').replace('Cancelled', 'FAIL')) +
              '</td></tr>'
          )
          .join('') +
        '</tbody></table></div>';
    });
  }

  /* -------------------- Router Dispatch -------------------- */
  function renderRoute() {
    closeMobileMenus();
    const { path, params } = parseHash();
    const user = currentUser();

    renderNavigation(user, path);
    renderFlashes();

    switch (path) {
      case '/home':
        renderHome();
        break;
      case '/register':
        renderRegister();
        break;
      case '/login':
        renderLogin();
        break;
      case '/logout':
        handleLogout();
        break;
      case '/customer/products':
        renderCustomerProducts(params);
        break;
      case '/customer/record_purchase':
        renderRecordPurchase();
        break;
      case '/customer/history':
        renderCustomerHistory(params);
        break;
      case '/customer/profile':
        renderCustomerProfile();
        break;
      case '/admin/dashboard':
        renderAdminDashboard(params);
        break;
      case '/admin/customers':
        renderAdminCustomers(params);
        break;
      case '/admin/categories':
        renderAdminCategories(params);
        break;
      case '/admin/products':
        renderAdminProducts(params);
        break;
      case '/admin/purchases':
        renderAdminPurchases(params);
        break;
      case '/admin/reports':
        renderAdminReports(params);
        break;
      case '/admin/settings':
        renderAdminSettings();
        break;
      default:
        el.appView.innerHTML =
          '<div class="card"><div class="card-body">' +
          '<h1 class="page-title mb-2">Page not found</h1>' +
          '<p class="text-muted">The requested page address does not exist.</p>' +
          '<a class="btn btn-primary" href="' + (user ? homeHashForRole(user) : '#/home') + '">Back to home</a>' +
          '</div></div>';
    }
  }

  // Initialize DB & Router
  S.loadDb();
  global.addEventListener('hashchange', renderRoute);
  renderRoute();
})(window);
