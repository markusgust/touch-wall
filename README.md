# Touch Wall

A colorful animated background on a big screen. Visitors scan the QR code, get the same background on their phone, and every touch makes a ripple in their own color on the big screen. Any number of phones can play at the same time.

![Big screen](docs/screenshot-screen.png)

## How it works

```
phones ──MQTT over WebSocket──▶ LavinMQ (CloudAMQP) ──▶ big screen
```

- `GET /` is the big screen. It subscribes to `touchwall/touch` and `touchwall/presence`.
- `GET /play` is the phone page. It publishes touches (`{u, h, x, y, k}`, with x/y normalized to 0..1) and a presence heartbeat every 5 s.
- The Node server only serves static files, the QR code (`/qr.svg`) and the broker settings (`/config.js`). All real-time traffic goes through LavinMQ.

## Run on CloudAMQP

1. Create a LavinMQ instance on [CloudAMQP](https://customer.cloudamqp.com/).
2. Browsers receive the MQTT credentials, so create a dedicated user for the wall in the LavinMQ management UI, with permissions limited to MQTT:
   - configure / write / read: `^mqtt\..*`
3. Start the app:

```bash
npm install
MQTT_URL=wss://<your-host>.lmq.cloudamqp.com/mqtt \
MQTT_USERNAME=<vhost>:<wall-user> \
MQTT_PASSWORD=<password> \
PUBLIC_URL=https://<where-this-app-is-hosted> \
npm start
```

On CloudAMQP the MQTT username is `vhost:username`. The vhost name is shown on the instance details page.

## Run locally

With LavinMQ running locally (MQTT over WebSocket is served on the management port at `/mqtt`):

```bash
npm install && npm start
```

Defaults: `MQTT_URL=ws://localhost:15672/mqtt`, `guest`/`guest`. To try it with phones on the same Wi-Fi, set `PUBLIC_URL=http://<your-lan-ip>:3000` so the QR code points somewhere they can reach.

## Configuration

| Variable | Default | |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `MQTT_URL` | `ws://localhost:15672/mqtt` | Broker WebSocket URL |
| `MQTT_USERNAME` | `guest` | |
| `MQTT_PASSWORD` | `guest` | |
| `TOPIC_PREFIX` | `touchwall` | Use different prefixes to run several walls on one broker |
| `PUBLIC_URL` | from request `Host` | Base URL encoded in the QR code |
