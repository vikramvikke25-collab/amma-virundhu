# Amma Virundhu — Netlify order tracking

This is a complete Netlify project, **not a static-only HTML upload**. The existing branded home-made foods storefront, 110 menu entries and dish photos are retained. It adds a private order store, admin controls, and customer tracking. It has not been deployed to your Netlify account.

## 1. Deploy

Recommended: unzip this archive into a folder, create a private Git repository, and commit the contents of the folder (not only the ZIP, not only public/index.html). In Netlify, choose Add new project / Import an existing project and connect the repository. The included netlify.toml sets the publish directory to public and the Functions directory to netlify/functions; no frontend build command is required. Netlify installs the package dependency during the build. Node 22 is configured. Set the secrets below before the production deploy, or redeploy after adding them.

Alternative for a developer using Netlify CLI (requires Node.js 22 and npm, and access to a Netlify project):
    
    npm install
    npx netlify-cli@latest login
    npx netlify-cli@latest init
    npx netlify-cli@latest deploy --prod

For an existing site, use netlify link instead of init. Confirm the project points to the intended Netlify site. If selected Netlify workflow asks for publish directory, use public; make sure Functions are included. Do not use a static-only drag-and-drop of the HTML file or ZIP: the API would be missing. Consult https://docs.netlify.com/build/functions/overview/ and https://docs.netlify.com/build/blobs/overview/ for deployment details and current plan limits.

## 2. Private settings in Netlify

In the project dashboard, open Environment variables (under Project/Site configuration) and add:
* ADMIN_PASSWORD — choose a strong unique password with at least 14 characters (maximum 200).
* ADMIN_SESSION_SECRET — generate a random secret at least 32 characters long. Use this command on your computer:

      node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

Set the variables for the **Production** deploy context and Functions scope (where scope selection is available). Keep them private. Do not commit either secret or paste it into the website, WhatsApp or a public repository. Redeploy if needed. Netlify Blobs creates the private site-wide store amma-virundhu-orders-v1 when orders are saved. The checkout checks availability before presenting payment buttons.

## 3. Open your pages

Replace YOUR-SITE with your actual Netlify subdomain:
* Customer menu: https://YOUR-SITE.netlify.app/
* Owner login: https://YOUR-SITE.netlify.app/admin.html
* Customer tracking: https://YOUR-SITE.netlify.app/track.html
* Order service readiness: https://YOUR-SITE.netlify.app/api/orders/ready — must return {"ok":true}.

Bookmark the owner login privately. The admin page itself is publicly reachable, but order records and actions require a signed-in admin session. The session lasts up to eight hours. Keep the password secure and log out on shared devices.

## 4. Customer workflow

1. Select food with +/−, open cart and enter name, phone, delivery address, requested future date/time (IST), and delivery notes.
2. Confirm the food total and pay using UPI app or the dynamic amount QR. UPI ID: vikramselvi25012001-2@oksbi, payee Vikram. No cash on delivery.
3. Confirm payment and enter transaction reference. Consent to storing details and sharing via WhatsApp. Press the order button.
4. The server recalculates the menu prices/discount, validates all fields, creates an order ID and stores the order privately. A private tracking link appears. Save it and tap Send order via WhatsApp to open the message to +91 95145 43239. The customer must actually send the message in WhatsApp. The order request is already saved, even if WhatsApp is not sent.
5. The private tracking link shows statuses from the admin dashboard and payment verification status. The link includes a secret tracking code; only share it with the intended customer.

An order is a request, not confirmation. Check availability, food total and delivery fee with the customer. The site retains the prior 10% offer on food subtotal above ₹700, with the original separate delivery wording. Delivery fees outside the offer are agreed separately, not automatically calculated. 

## 5. Owner workflow

Sign in and choose the order month. Filter by status or search by order ID, name, phone or transaction reference. Open an order and manually compare its UPI reference, amount and receipt with your bank account. Only then mark it verified. Set Confirmed → Preparing → Out for delivery → Delivered. You can cancel an active order; refund arrangements are manual. Customers can tap Refresh status on their tracking page. Export the currently filtered orders as an Excel-compatible CSV. The monthly summary counts loaded orders, delivered orders, pending verification and verified food totals excluding cancelled orders.

## 6. Important before going live

* This is UPI intent/QR, **not a payment gateway or automated payment confirmation**. The customer can report a payment that was not actually received. Verify each payment directly with your bank before confirming or preparing food. The server does not access bank credentials, initiate refunds, or validate UTRs against a bank. Duplicate references must be checked manually.
* The site cannot send WhatsApp messages automatically. The customer taps the WhatsApp button and presses Send. Status updates are shown through tracking; automated WhatsApp notifications and GPS tracking are not included.
* The same submission can safely retry within the current checkout page after a network error. If a customer paid and the page was lost/closed or the order is not shown, contact Amma Virundhu to reconcile the reference before another payment. Do not pay twice. Save the receipt and tracking link.
* The store persists orders on the same Netlify site across deploys. No automated purge, deletion, scheduled backup, billing alerts or multi-admin accounts are included; configure retention/backup procedures and review privacy obligations before going live. Export order records periodically and protect files containing customer data. Creating a new Netlify site does not automatically migrate the existing store. Admin listing loads at most 500 orders per order month. If traffic grows, migrate to a paginated database solution. Verify current Netlify plan quotas and pricing before launching.
* Password-based access is for one owner. Rotating ADMIN_SESSION_SECRET invalidates existing admin sessions; already issued tracking links continue to work from stored hashes. A stolen admin session may remain valid until expiration unless the secret is rotated. No public list of orders is exposed. Customers only see limited delivery/payment status via a private token.
* The frontend scripts pass syntax checks and backend automated tests exercise validation, price calculation, order creation, idempotency, auth, privacy, verification and status transitions with in-memory storage. Run npm test to repeat. Hosted Netlify Blobs, rate limits, live UPI, mobile browser layouts, and WhatsApp delivery require a production smoke test; no live payment or account deploy has been performed.
* After deploying verify /api/orders/ready returns OK, test an order with a controlled payment only if you intend a real transfer, check order appears in admin, check verification/status/tracking, and verify WhatsApp recipient. Use the test suite for no-payment backend testing. Do not accept real customer orders until the setup is verified.
