// Simple ESP32 coffee scale simulator
// Run: node esp32simulator.js
// Env:
//   MODE=wifi | ws
//   URL=http://localhost:3000/api/scale-data
//   WS_URL=ws://localhost:3000/ws
//   RATE=200 (ms)

const http = require("http");

let WebSocket;
try { WebSocket = require("ws"); } catch (_) {}

const MODE = process.env.MODE || "wifi"; // wifi | ws
const URL = process.env.URL || "http://localhost:3000/api/scale-data";
const WS_URL = process.env.WS_URL || "ws://localhost:3000/ws";
const RATE = Number(process.env.RATE || 200);

const deviceId = "esp32-sim-001";

let timer = null;
let t = 0; // seconds
let weight = 0;
let phase = "idle";
let ws = null;

// ---- Brew simulation ----
function nextWeight(dt) {
  t += dt;

  switch (phase) {
    case "idle":
      weight = 0;
      break;

    case "bloom":
      weight += 0.5 * dt; // slow
      if (t > 5) phase = "pour";
      break;

    case "pour":
      weight += 2.5 * dt; // faster
      if (t > 20) phase = "finish";
      break;

    case "finish":
      weight += 0.3 * dt; // slow down
      if (t > 30) phase = "remove";
      break;

    case "remove":
      weight -= 10 * dt; // drop quickly
      if (weight <= 0) {
        weight = 0;
        phase = "idle";
        t = 0;
        stop();
      }
      break;
  }

  // add noise
  const noise = (Math.random() - 0.5) * 0.1;
  return Math.max(0, Number((weight + noise).toFixed(2)));
}

// ---- Send via HTTP ----
function sendHTTP(data) {
  const body = JSON.stringify(data);

  const url = URL
  const options = {
    hostname: 'localhost',
    port: 3000,
    path: '/api/scale-data',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    },
  };

  const req = http.request(options, (res) => {});
  req.on("error", (err) => console.error("HTTP error:", err.message));
  req.write(body);
  req.end();
}

// ---- Send via WebSocket ----
function connectWS() {
  if (!WebSocket) {
    console.error("Install ws: npm install ws");
    process.exit(1);
  }
  ws = new WebSocket(WS_URL);

  ws.on("open", () => console.log("WS connected"));
  ws.on("close", () => {
    console.log("WS disconnected, retrying...");
    setTimeout(connectWS, 2000);
  });
  ws.on("error", (e) => console.error("WS error:", e.message));
}

function sendWS(data) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

// ---- Main loop ----
function tick() {
  const dt = RATE / 1000;
  const w = nextWeight(dt);

  const payload = {
    deviceId,
    timestamp: Date.now(),
    weight: w,
  };

  console.log(payload);

  if (MODE === "wifi") sendHTTP(payload);
  if (MODE === "ws") sendWS(payload);
}

// ---- Controls ----
function start() {
  if (timer) return;
  console.log("Starting brew...");
  phase = "bloom";
  t = 0;
  timer = setInterval(tick, RATE);
}

function stop() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  console.log("Stopped");
}

// ---- Boot ----
if (MODE === "ws") connectWS();

// Auto start after 2s
setTimeout(start, 2000);

// Stop after 40s safety
setTimeout(stop, 40000);