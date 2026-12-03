# Customer Purchasing Behaviour Analysis (CPBA)

A complete, working web application for **Customer Purchasing Behaviour Analysis (CPBA)** built strictly with **HTML5, CSS3, and Vanilla JavaScript (ES6)** — **no Node.js, no PHP/XAMPP, and no external CDNs required**.

## How to Run
1. Open `index.html` directly in any modern browser (**Google Chrome**, **Microsoft Edge**, or **Mozilla Firefox**), or serve the `cpba` folder with any lightweight static server.
2. On first load, the application automatically seeds `localStorage` with the complete demonstration dataset:
   - **Administrator**: `admin@cpba.local` / `Admin@123`
   - **5 Categories**: Groceries, Electronics, Stationery, Household, Personal care
   - **24 Products** with initial stock of `500` each
   - **40 Customers** (`Customer@123` for all seeded customer accounts)
   - **600 Purchases** spread over the last 180 days (~4% Cancelled)

## Modules Included
1. **User Registration and Login**: Full validation, hashed passwords, show-password toggle, login throttling (5 wrong attempts = 10-minute block), idle session timeout, and role-based routing.
2. **Product and Category Management**: Admin add/edit/delete/deactivate (purchased products become `Inactive` instead of deleting), customer live search and category filter.
3. **Customer Purchasing and Behaviour Tracking**: Purchase list, real-time stock validation, atomic purchase confirmation (stores `unit_price` snapshot and reduces stock), customer purchase history, and admin purchase cancellation with stock restoration.
4. **Data Analysis, Dashboard and Report Generation**: KPI cards, HTML5 Canvas bar/pie/line charts, 5 detailed reports (`Popular products`, `Category analysis`, `Customer spending`, `Monthly purchases`, `Purchase frequency` with `High`/`Regular`/`Occasional` segments), printable report layout, CSV export, JSON backup/restore, and built-in verification checks (`UT-01`–`UT-12` & `AC-01`–`AC-03`).

## Project Files
- `index.html` — Application shell, navigation bar, admin sidebar, and confirmation modal
- `css/style.css` — Responsive CSS3 design system (`360px` to desktop) and `@media print` rules
- `js/validation.js` — Validation rules, formatting helpers, segment classifier, and SHA-256 hashing
- `js/storage.js` — Relational `localStorage` schema (`users`, `categories`, `products`, `purchases`, `purchase_details`), deterministic PRNG seed (`2026`), atomic transactions, and backup/restore
- `js/analytics.js` — Period queries, aggregations, zero-filled monthly trend, and data accuracy checks
- `js/charts.js` — Pure HTML5 Canvas 2D charts (horizontal bar, pie, line) with hover tooltips
- `js/app.js` — Hash router, access control, all Public/Customer/Admin views, and CSV exporter
