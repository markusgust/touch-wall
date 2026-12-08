# Touch Wall

A colorful animated background on a big screen. Visitors scan the QR code, get the same background on their phone, and every touch makes a ripple in their own color on the big screen. Any number of phones can play at the same time.

![Big screen](docs/screenshot-screen.png)

## How it works

```
phones ──MQTT over WebSocket──▶ LavinMQ (CloudAMQP) ──▶ big screen
```

It is a static site in `site/`, no server needed:

- `index.html` is the big screen. It subscribes to `touchwall/touch` and `touchwall/presence` and shows a QR code to `play.html`.
- `play.html` is the phone page. It draws touches locally right away and publishes them in batches at most every 30 ms (`{u, c, p: [[pointer, x, y, kind], ...]}`, c is an index into the LavinMQ-colored player palette, x/y normalized to 0..1, kind `d`/`m`/`u`), plus a presence heartbeat every 5 s. The big screen interpolates between points so swipes become continuous trails.
- The big screen publishes its aspect ratio as a retained message on `touchwall/screen`. Phones show the wall in a frame with exactly that shape, so a touch lands on the same spot on the big screen.
- `config.js` holds the broker settings.

## Hosting (free)

1. **Broker**: create a free LavinMQ instance (Loyal Lemming plan) on [CloudAMQP](https://customer.cloudamqp.com/).
   - In the LavinMQ management UI, create a dedicated user for the wall with configure / write / read permissions set to `^mqtt\..*`. Browsers receive these credentials, so don't use the admin user.
   - The free plan allows 40 connections (one per phone and one per big screen) and 2M messages per month.
2. **Repo settings** (Settings → Secrets and variables → Actions). Each value can be a secret or a variable:
   - `MQTT_URL`: `wss://<your-host>.lmq.cloudamqp.com/mqtt`
   - `MQTT_USERNAME`: `<vhost>:<wall-user>` (CloudAMQP's MQTT username format)
   - `MQTT_PASSWORD`: the wall user's password
   - Optional `TOPIC_PREFIX` (default `touchwall`) to run several walls on one broker
3. **Pages**: run the *Deploy to GitHub Pages* workflow once (Actions tab → Run workflow). It publishes the site to the `gh-pages` branch. Then set Settings → Pages → Source: *Deploy from a branch*, branch `gh-pages`, folder `/ (root)`.

After changing secrets or variables, run the workflow again to redeploy.

The workflow writes these values into `config.js` at deploy time. The big screen is at `https://<user>.github.io/<repo>/` and the QR code points to `play.html` next to it.

## Run locally

Start LavinMQ locally (MQTT over WebSocket is served on the management port at `/mqtt`), then serve the folder:

```bash
python3 -m http.server 8000 -d site
```

Open http://localhost:8000/ for the big screen. The default `config.js` uses `ws://localhost:15672/mqtt` with `guest`/`guest`.
