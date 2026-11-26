import express from "express";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";
import { buildReport } from "./report.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

// Trust the first proxy (needed on Render/Vercel/etc. so rate limits see the real client IP,
// not the proxy's). Safe on localhost — no proxy, no effect.
app.set("trust proxy", 1);

// Rate limiter for the audit endpoint:
//   - 10 requests per IP per minute (burst protection)
//   - 100 requests per IP per day (abuse cap)
// Both are "sliding windows". Hitting either returns 429 Too Many Requests.
const burstLimit = rateLimit({
  windowMs: 60 * 1000,         // 1 minute
  limit: 10,
  standardHeaders: "draft-7",  // modern RateLimit-* response headers
  legacyHeaders: false,
  message: { error: "Too many requests. Try again in a minute." },
});

const dailyLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Daily limit reached (100 audits/day). Try again tomorrow." },
});

// Parse JSON bodies for the /api/report endpoint
app.use(express.json({ limit: "1mb" }));

// Serve the frontend
app.use(express.static(path.join(__dirname, "public")));

// Generate a branded PDF from audit results the frontend sends us.
// Body: { url, totalScore, sections: [{ name, score, checks: [{s,t,d}] }] }
app.post("/api/report", burstLimit, (req, res) => {
  const data = req.body;
  if (!data || !Array.isArray(data.sections)) {
    return res.status(400).json({ error: "Invalid report data" });
  }
  const safeName = (data.url || "report")
    .replace(/^https?:\/\//, "")
    .replace(/[^a-z0-9.-]/gi, "_")
    .slice(0, 40);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="audit-${safeName}.pdf"`);
  buildReport(res, data);
});

// Fetch any URL's HTML and return it. The frontend's audit checks then run on it.
app.get("/api/audit", burstLimit, dailyLimit, async (req, res) => {
  const target = req.query.url;
  if (!target) return res.status(400).json({ error: "Missing ?url= parameter" });

  // Validate: only http/https, never file:// or anything weird.
  let parsed;
  try {
    parsed = new URL(target);
    if (!/^https?:$/.test(parsed.protocol)) throw new Error("only http/https allowed");
  } catch {
    return res.status(400).json({ error: "Invalid URL. Must start with http:// or https://" });
  }

  // Block requests to private networks so this can't be used to scan your own LAN.
  const host = parsed.hostname;
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|::1)/i.test(host)) {
    return res.status(400).json({ error: "Private/local addresses are blocked" });
  }

  try {
    const r = await fetch(target, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; AuditTool/1.0)",
        "Accept": "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
    });

    const ct = r.headers.get("content-type") || "";
    if (!ct.includes("html")) {
      return res.status(400).json({ error: `Not an HTML page (content-type: ${ct})` });
    }

    // Cap the response at 2MB. Two layers:
    //   1. Fast path: trust Content-Length if the server sent one and reject early.
    //   2. Slow path: stream bytes and abort once the running total exceeds the cap.
    // The cap matters because: without it, an attacker points the tool at a 10GB
    // "zip bomb" style URL and your server downloads the whole thing into RAM.
    const MAX_BYTES = 2 * 1024 * 1024;
    const declared = Number(r.headers.get("content-length"));
    if (declared && declared > MAX_BYTES) {
      return res.status(413).json({ error: `Page too large (${Math.round(declared/1024)}KB, max ${MAX_BYTES/1024}KB)` });
    }

    const reader = r.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel();  // closes the connection, stops downloading
        return res.status(413).json({ error: `Page exceeded ${MAX_BYTES/1024}KB limit while downloading` });
      }
      chunks.push(value);
    }
    const html = Buffer.concat(chunks.map(c => Buffer.from(c))).toString("utf8");

    res.json({
      url: r.url,         // final URL after redirects
      status: r.status,
      bytes: html.length,
      html,
    });
  } catch (e) {
    const msg = e.name === "TimeoutError" ? "Request timed out (10s)" : e.message;
    res.status(500).json({ error: msg });
  }
});

app.listen(PORT, () => {
  console.log(`\nAudit tool running at http://localhost:${PORT}\n`);
});
