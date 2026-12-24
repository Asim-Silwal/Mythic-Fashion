# Mythic Essentials

Orders, bills, payments, ad spend and profit in one place. Next.js + Supabase.

## Set up (once)

1. **Install Node.js LTS**, then open a new PowerShell window:
   `winget install OpenJS.NodeJS.LTS`
2. **Create a Supabase project** at supabase.com. Mumbai (ap-south-1) is the closest region to Nepal.
3. **Load the database.** In Supabase open SQL Editor, paste all of `supabase/migrations/0001_init.sql` and press Run, then do the same with `0002_pick_and_drop.sql`, `0003_per_piece_and_discount.sql`, `0004_order_delivery_area.sql`, `0005_order_tracking.sql`, `0006_forget_test_parcel.sql`, `0007_delete_order.sql`, `0008_delivered_and_pnd_sync.sql`, `0009_push_notifications.sql`, `0010_customers.sql`, `0011_pnd_status_matching.sql`, `0012_track_first_name.sql`, `0013_shop_products.sql`, `0014_shop_photos.sql`, `0015_colour_photos.sql`, `0016_store.sql`, `0017_store_preview.sql`, `0018_web_orders.sql`, `0019_codes_reviews.sql`, `0020_review_photos.sql`, `0021_shop_intro.sql`, `0022_hero_image.sql` and `0023_order_colours.sql`, in that order. Do this once, before step 5.
4. **Turn off public sign-up.** Authentication > Sign In / Providers > switch off "Allow new users to sign up".
5. **Create your login.** Authentication > Users > Add user > Create new user, with "Auto Confirm User" ticked. This also creates your shop. Then add your products on the Products page, with cost and selling price per piece.
6. **Add the keys.** Copy `.env.example` to `.env.local`. Fill in the Project URL and the *publishable* key from Project Settings. Never use the secret key here.

## Run

In this folder:

    npx pnpm install
    npm run dev

Open http://localhost:3000 and sign in. Then go to Settings and enter your phone, address and starting balances.

**On your phone:** put the project on GitHub, import it in Vercel, and add the same two keys as environment variables. Open the Vercel link on your phone and choose "Add to Home screen".

Free Supabase projects pause after about a week without use. If the app stops loading, open the Supabase dashboard and restore the project.

## Pick & Drop

An order that has not been picked up shows **Send to Pick & Drop**. It books the parcel through Pick & Drop's API, saves the parcel code and moves the order to Delivery Processed. Cancelling the order in this app cancels the parcel too.

- Add `PND_BASE_URL`, `PND_API_KEY` and `PND_API_SECRET` to `.env.local` (see `.env.example`). Leave them out and the button is hidden.
- Try it first on the test server, `https://app-t.pickndropnepal.com`, with the demo key and secret from Pick & Drop > Apps > API Integration. Orders sent there show a **Test server** tag and book nothing real.
- For real parcels, press Generate API Key in that same page, then set `PND_BASE_URL=https://pickndropnepal.com` with your own key and secret. Keep them only in `.env.local` and in Vercel's environment variables. Never name them `NEXT_PUBLIC_`.
- The customer's phone must be 10 digits. Cash to collect is the bill total for Cash on Delivery orders and Rs 0 for prepaid ones.
- If Pick & Drop's delivery charge differs from the one on the order, the order page says so. Profit keeps using the order's charge.
- Undo does not cancel a parcel. To cancel one, use Cancel order.
- On New order, pick the **Delivery area (Pick & Drop)** and the delivery charge is filled in from Pick & Drop's rate (including any surge) from your pickup branch. You can still change it. The pickup branch is your first business address in Pick & Drop; set `PND_PICKUP_BRANCH` to use another one.

## How money is counted

- Balances are always the sum of the rows in `ledger_entries`. Nothing is edited or deleted; undo adds a reversing row.
- An order counts toward profit on the day it is delivered. Return losses count on the day of the return.
- Prepaid delivery charges are taken from Pick & Drop when the order is delivered, so that balance can go below zero.
- Ad money counts as spent on the day you load it: dollars × rate, rounded to the rupee, plus any bank charge. It leaves My Bank that day.
- Packaging and Stock purchase expenses lower My Bank but not profit, because each order already counts those costs.
- Delivery charge and prices cannot be edited after an order is created. Cancel it and make a new one.

## Automatic tests

`npm test` runs the money rules against a temporary in-memory database. It never touches your real data.

## Test checklist

The numbers assume both balances start at Rs 0 and you do (a) to (d) in order. Use a women's socks pack (Rs 699) with Rs 150 delivery paid by the customer.

**(a) Prepaid order**
- [ ] Create it as Prepaid. Bill total Rs 849. My Bank goes up to Rs 849 at once.
- [ ] Open the bill: it says "Paid by bank transfer". Print or save it as PDF.
- [ ] Tap Next: Packed, Delivery Processed, Picked Up, then Delivered. It becomes Settled by itself.
- [ ] Accounts shows you owe Pick & Drop Rs 150. Order profit is Rs 289.

**(b) COD order**
- [ ] Create it as Cash on Delivery. Pending at Pick & Drop is Rs 849. My Bank does not change.
- [ ] Tap Next until Delivered. It shows "Usually withdrawable from" a date 3 days later.
- [ ] Tap Next: Completed. Pending is Rs 0. Available is Rs 549 (Rs 699 for this order, minus the Rs 150 from (a)).
- [ ] In Withdrawals select the order. The amount fills in as Rs 549. Keep the fee at Rs 10 and confirm.
- [ ] The order is Settled, available is Rs 0, My Bank is Rs 1,388. Order profit is Rs 279.

**(c) Returned order**
- [ ] Create a COD order and tap Next until Picked Up. Choose "Customer refused, mark returned" and confirm.
- [ ] Pending goes back to Rs 0. Accounts shows you owe Pick & Drop Rs 150.
- [ ] The order shows a loss of Rs 200 (Rs 150 delivery and Rs 50 packaging).

**(d) Rs 12,000 withdrawal**
- [ ] In Settings, set Pick & Drop to 12000. Note your My Bank balance.
- [ ] In Withdrawals enter 12000 with a fee of 10 and confirm.
- [ ] Pick & Drop is Rs 0 and My Bank went up by exactly Rs 11,990.

**(e) Ad top-up**
- [ ] In Ad spend enter $10 at 147.90. The box shows Rs 1,479 before you save.
- [ ] Save it. My Bank and this month's net profit both go down by Rs 1,479.

These steps leave test data behind. Do them before real use, then delete your user in Supabase (Authentication > Users) and add it again. That erases everything and starts the shop fresh.
