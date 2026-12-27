# Marl

An online store for homeware, with a customer storefront and an admin dashboard. Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, Prisma 7, MySQL 8, Zustand and Stripe Checkout.

## What's in it

**Storefront.** Homepage with banners, categories, search, filters (colour, size, price, stock) and sorting, products with colour and size variants, a bag that follows signed-in customers between devices, wishlist, guest or account checkout, promo codes, Stripe payment, order tracking, saved addresses, password reset.

**Admin (`/admin`).** Sales overview, products with image upload, categories, inventory with a history of every change, orders (prepare, ship with tracking, deliver, cancel, refund through Stripe), customer accounts, promo codes.

## Run it on your computer

You need **Node.js 20.19 or newer** and **MySQL 8**.

### 1. Install

```bash
npm install
```

### 2. Create the MySQL database

Open a MySQL prompt as an administrator (`mysql -u root -p`) and run this with a password of your own:

```sql
CREATE DATABASE marl_store CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'marl'@'%' IDENTIFIED BY 'change_me';
GRANT ALL PRIVILEGES ON marl_store.* TO 'marl'@'%';
```

If you want to change the schema with `npm run db:migrate:dev`, Prisma also needs to create a temporary database:

```sql
GRANT CREATE, ALTER, DROP, REFERENCES ON *.* TO 'marl'@'%';
```

No MySQL yet? With Docker:

```bash
docker run --name marl-mysql -p 3306:3306 -d -e MYSQL_ROOT_PASSWORD=change_me_root \
  -e MYSQL_DATABASE=marl_store -e MYSQL_USER=marl -e MYSQL_PASSWORD=change_me mysql:8.0
```

### 3. Add your settings

```bash
cp .env.example .env
```

Edit `.env`: put your MySQL password in `DATABASE_URL`, choose `SEED_ADMIN_PASSWORD` and `SEED_CUSTOMER_PASSWORD`, and add your Stripe test keys (next step). `.env` is ignored by Git. If you leave the seed passwords empty, random ones are printed when you seed.

### 4. Connect Stripe in test mode

1. Copy the **Secret key** (`sk_test_…`) from <https://dashboard.stripe.com/test/apikeys> into `STRIPE_SECRET_KEY`.
2. Install the [Stripe CLI](https://docs.stripe.com/stripe-cli), then run:
   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
3. Copy the `whsec_…` value it prints into `STRIPE_WEBHOOK_SECRET`. Leave the command running while you test.

Pay with card `4242 4242 4242 4242`, any future date and any CVC. Everything except checkout works without Stripe keys.

### 5. Create the tables, add sample data, start

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:3000>. Sign in with the admin account from your `.env` to reach <http://localhost:3000/admin>.

The seed adds 24 products and also **invented** customers and orders so the dashboard has something to show. Set `SEED_SAMPLE_ORDERS="false"` before seeding to skip those.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start in development |
| `npm run build` then `npm start` | Build and run for production |
| `npm run lint`, `npm run typecheck` | Check the code |
| `npm run db:migrate` | Apply migrations |
| `npm run db:migrate:dev` | Create a migration after editing `prisma/schema.prisma` |
| `npm run db:seed` | Add sample data to an empty database |
| `npm run db:reset` | **Erase everything**, then migrate and seed again |
| `npm run db:studio` | Browse the database |
| `npm test` | Unit tests |
| `npm run test:integration` | Order, stock and payment tests against MySQL |
| `npm run test:e2e` | Browser tests (run `npm run build` first) |

### Running the database and browser tests

They erase their database, so they only run against one whose name ends in `_test`:

```sql
CREATE DATABASE marl_store_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON marl_store_test.* TO 'marl'@'%';
```

Set `TEST_DATABASE_URL` in `.env`, run `npx playwright install chromium` once, and you're ready. The tests use a local stand-in for Stripe (`tests/stripe-stand-in.ts`), not Stripe itself.

## How it's organised

```
prisma/            schema, migrations, sample catalogue and seed script
src/app/(store)/   customer pages
src/app/admin/     admin pages
src/app/api/       Stripe webhook, checkout cancel, image upload, health check
src/components/    ui (shared), store, admin
src/server/        server-only code: auth, catalogue, cart, orders, email, analytics
src/server/actions/  Server Actions called from the browser
src/lib/           database client, validation, pricing, shipping, formatting
src/store/         Zustand bag
src/proxy.ts       Content-Security-Policy
tests/             unit, integration and browser tests
```

### How orders and stock work

1. **Continue to payment** re-prices the bag from the database, reserves stock and creates an unpaid order in one transaction, then opens Stripe Checkout.
2. When Stripe confirms, by webhook or when the customer returns, the order becomes paid. Repeated confirmations do nothing.
3. If the customer goes back, or 31 minutes pass, the order is cancelled and its stock is released.

Money is stored in whole cents. Orders keep a copy of product names and prices, so changing the catalogue never changes past orders.

### Security

- Passwords are hashed with scrypt. Session and reset tokens are stored as hashes. Cookies are HTTP-only.
- Every admin page **and** every admin action checks the role on the server.
- All input is validated with Zod. Prices and totals from the browser are never trusted.
- Sign-in, registration, password reset and checkout are rate limited in MySQL.
- Uploads are decoded and re-encoded, which rejects disguised files. Webhooks must carry a valid Stripe signature.
- Each page has a Content-Security-Policy with a fresh nonce.

## Making it yours

| To change | Edit |
| --- | --- |
| Shipping prices, free-shipping limit, countries | `src/lib/shipping.ts` |
| Support email | `src/lib/site.ts` |
| Colours and fonts | `src/app/globals.css` |
| Homepage banners | `src/app/(store)/page.tsx`, `public/images/scenes/` |
| Name | Search for "Marl" in `src/` |

## Going live

- **Host:** any Node.js server. Run `npm run db:migrate`, `npm run build`, `npm start` behind HTTPS, and set `APP_URL` to your real address.
- **Uploads** are saved to `UPLOAD_DIR` on disk. Use a persistent disk. Serverless hosts such as Vercel don't have one, so there you'd change `src/server/uploads.ts` to use object storage such as S3 or R2.
- **Proxy:** make your reverse proxy set `X-Real-IP`, which rate limiting uses.
- **Stripe:** switch to live keys and add a webhook endpoint at `https://your-domain/api/stripe/webhook` for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired` and `charge.refunded`.
- **Email:** set `SMTP_URL` and `EMAIL_FROM`. Without them, order and password emails are not sent.
- **Not included:** sales tax or VAT calculation. Prices are charged exactly as shown.
- **Legal pages** (`/privacy`, `/terms`, `/help`) are starting points. Have them checked for your business and country.
