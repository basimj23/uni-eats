# Uni Eats

A food ordering app for students on a budget, built as a thesis project. It goes after four problems students have with campus food: cost, time, nutrition and dietary restrictions.

It is a prototype. Payments run in Stripe test mode, the restaurants are fake, and it is not meant to be released.

## What it does

- **Dietary profile and filter.** Pick your diet (halal, vegan, ...) and allergies. Dishes that don't fit are hidden, every dish shows its macros, and you get a warning if you add something that clashes with your profile.
- **Daily intake.** Calories and protein from the orders you collected today, against your own targets.
- **Pre-order and live status.** Choose a pickup time or order now. Orders show their status and how many orders are ahead of yours, and update live.
- **Group orders.** One person starts a group order and shares a join code. Everyone adds dishes live, the host locks the cart, and each person pays their own items plus an equal share of the delivery fee. The order only goes to the restaurant once everyone has paid.
- **Favorites.** Save an order and reorder it in one tap. Availability and your dietary profile are checked again before checkout.
- **Nearby restaurants.** Distance and walking time to each restaurant, sorted nearest first, with a pickup-nearby filter. Restaurants are fake parody places around Pécs.

## Tech

- React Native with Expo (SDK 58) and Expo Router
- Supabase: Postgres with row level security, Realtime, Auth and Edge Functions
- Stripe Checkout (test mode), called only from Edge Functions
- Zustand for the cart, TanStack Query for server data

## Run it

You need Node.js and a Supabase project.

1. Install the packages.

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your Supabase URL and publishable key.

3. Set up the database. In the Supabase dashboard open the SQL Editor and run `supabase/schema.sql`. It creates the tables, security policies, helper functions and seed data (restaurants and dishes). It is written to be run once, top to bottom, and I have not re-run it on a brand new project.

4. In the dashboard go to Authentication > Sign In / Providers > Email and turn off "Confirm email", or sign-up will wait for an emailed link.

5. Deploy the server code. This needs the Supabase CLI, which is already a dev dependency.

   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase secrets set STRIPE_SECRET_KEY=sk_test_YOUR_KEY
   npx supabase functions deploy create-checkout
   npx supabase functions deploy confirm-order
   npx supabase functions deploy group-checkout
   npx supabase functions deploy group-confirm
   ```

6. Start the app.

   ```bash
   npx expo start -c --web
   ```

   This opens it in the browser at `http://localhost:8081`. For a phone, run `npx expo start -c` and scan the QR code with Expo Go on the same Wi-Fi.

On the web, every browser tab keeps its own login. That makes it possible to test two accounts side by side in one browser, and it means closing a tab logs you out.

## Demo

- **Test card:** `4242 4242 4242 4242`, any future date, any CVC.
- **Two accounts** are needed for the group order. Use two browsers, or the browser and a phone.
- **The restaurant side is simulated.** To move an order along, open the Supabase Table Editor, go to the `orders` table and change the `status` column. The app updates on its own. The values are `placed`, `preparing`, `ready`, `collected`, `delivered` and `cancelled`. Group orders wait as `awaiting_group` until everyone has paid.
- After paying on Stripe's page, close it and tap "I've paid" in the app to confirm the order.

A good order for a demo: set a diet and allergy in Profile, look at a menu and add a dish that clashes to see the warning, place an order, move its status in Supabase, collect it to see the intake card change, save it as a favorite, then do a group order with two accounts.

## Where things are

```
src/app/           screens (one file per route)
  (auth)/          login and sign up
  (tabs)/          home, orders, favorites, profile
  restaurant/      menu for one restaurant
  group/           group order and join screen
  checkout.tsx     checkout
components/        shared pieces (cards, buttons, banners)
lib/               Supabase client, location, helpers
store/             cart (Zustand)
utils/             pure logic with tests: dietary filter, intake, distance, pickup times
constants/         allergen and diet lists, theme
supabase/
  schema.sql       tables, security policies, functions, seed data
  functions/       Edge Functions: checkout and payment confirmation
```

If you are reading the code to judge it, these files show the main ideas:

| Idea | File |
|---|---|
| Who can see what (row level security) | `supabase/schema.sql` |
| Dietary filter and warning | `utils/dietFilter.ts` |
| Splitting a bill without losing cents | `supabase/functions/_shared/splitBill.ts` |
| Prices and payment checked on the server | `supabase/functions/create-checkout/index.ts` |
| Releasing a group order once everyone paid | `supabase/functions/group-confirm/index.ts` |
| Live order status and queue | `src/app/(tabs)/orders.tsx` |

## Tests

The pure logic has small self-checks that print `OK` when they pass:

```bash
node utils/dietFilter.test.mjs
node utils/pickupSlots.test.mjs
node utils/intake.test.mjs
node utils/distance.test.mjs
node supabase/functions/_shared/splitBill.test.mjs
```

Typecheck and lint:

```bash
npx tsc --noEmit
npx eslint src lib constants components utils store
```

There are no automated tests for the screens or the Edge Functions. I tested those by hand.

## Known limits

- **No Stripe webhook.** A payment is confirmed when the user taps "I've paid", not by Stripe calling the server. If someone pays and never taps it, no order is saved.
- **No restaurant dashboard.** Order status is changed by hand in the database.
- **Group orders have no timeout or cancel.** If a member never pays, the order stays waiting.
- **Allergen data is only as good as what restaurants enter.** The menu screen shows a disclaimer, and people with severe allergies should check with staff.
- **Pickup times** are not limited to opening hours.
- **Discount times** are compared in one fixed timezone (Europe/Amsterdam).
- **Daily intake** counts orders placed today that are marked collected or delivered, because there is no "collected at" time.
- **No push notification** when an order is ready. It would need a development build.
- **Money is shown in euros** to match Stripe, though the restaurants are in Hungary.
- Restaurant coordinates are made up. The faculty's coordinates come from the university's directory.
