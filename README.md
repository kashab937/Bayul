# Bayul

Bayul is a static HTML, CSS, and JavaScript prototype.

## Project layout

The website and shopping app are in `public/`. Their styles and scripts are kept in `public/css/` and `public/js/`. The service worker caches the app shell and provides an offline fallback page.

## Run locally

Serve the `public/` directory with a local HTTP server and open its `index.html`. Service workers require HTTPS or a localhost origin; opening the HTML directly as a `file://` URL will not enable offline support.

The shop is a demo only: it does not process orders, payments, or delivery.
