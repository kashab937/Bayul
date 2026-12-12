# Bayul

Bayul is a static HTML, CSS, and JavaScript marketplace frontend using Firebase Authentication and Cloud Firestore.

## Project layout

The marketing website and Firebase-powered marketplace app are in `public/`. The app entry point is `public/app/index.html`; it supports Buyer, Seller / Producer, and Admin accounts. Email/password authentication, user profiles, seller approval, product listings, and order records use the Firebase project configured in `public/app/js/firebase-config.js`. Marketplace orders calculate a 10% platform fee and 90% seller payout; payment collection is not implemented.

## Firebase setup

1. In the Firebase console for `bayul-marketplace`, enable **Authentication → Email/Password** and create a **Cloud Firestore** database.
2. Deploy the repository's Firestore rules with the Firebase CLI: `firebase deploy --only firestore:rules --project bayul-marketplace`.
3. Create a normal Buyer or Seller account through the app. To provision the first Admin, find that account's UID in Authentication and change its `users/{uid}` document's `role` to `admin` in the Firestore console. Admin accounts cannot be self-selected in signup.
4. Approve Seller accounts from the Admin dashboard before they can add products.

Firebase web configuration is public by design. Access control is enforced by `firestore.rules`; deploy and review those rules before production use. Configure the Firebase project's authorized domains to include the deployed Bayul domain.

## Run locally

Serve the `public/` directory with a local HTTP server and open its `index.html`. PWA installation requires HTTPS or localhost; opening the HTML directly as a `file://` URL will not enable it.

The app records order requests and inventory changes but does not process payments, refunds, shipping, or delivery.
