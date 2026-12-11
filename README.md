# Bayul

Bayul is a static HTML, CSS, and JavaScript prototype.

## Project layout

The website and shopping app are in `public/`. Their styles and scripts are kept in `public/css/` and `public/js/`. The site is installable as a web app; the installed app opens at login, and the signup form is available only inside the app. Login has a demo-access option for the sample buyer, seller, delivery, and admin dashboards. Demo access is not real authentication; credentials are not checked or stored, and demo actions are not saved.

## Run locally

Serve the `public/` directory with a local HTTP server and open its `index.html`. PWA installation requires HTTPS or localhost; opening the HTML directly as a `file://` URL will not enable it.

The shop is a demo only: it does not process orders, payments, or delivery.
