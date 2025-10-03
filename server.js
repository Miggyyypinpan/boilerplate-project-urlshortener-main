require("dotenv").config();
const express = require("express");
const cors = require("cors");
const dns = require("dns");

const app = express();

// Basic Configuration
const port = process.env.PORT || 3003;

app.use(cors());
app.use("/public", express.static(`${process.cwd()}/public`));

// FCC index page
app.get("/", function (req, res) {
    res.sendFile(process.cwd() + "/views/index.html");
});

// Example API
app.get("/api/hello", function (req, res) {
    res.json({ greeting: "hello API" });
});

// Body parsing (form submissions from FCC use urlencoded)
app.use(
    express.urlencoded({
        limit: "10mb",
        extended: true,
    })
);

// In-memory storage (1-based short_url)
const originalURLs = [];

/**
 * Validate URL format and DNS
 * - Uses URL constructor to parse/ensure http/https
 * - Uses dns.lookup on hostname to verify it resolves
 */
function validateUrlWithDns(input, callback) {
    let parsed;
    try {
        parsed = new URL(input);
    } catch {
        return callback(new Error("invalid"));
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
        return callback(new Error("invalid"));
    }

    dns.lookup(parsed.hostname, (err) => {
        if (err) return callback(new Error("invalid"));
        callback(null, parsed); // valid and resolvable
    });
}

// Create short URL
app.post("/api/shorturl", (req, res) => {
    const input = req.body.url;

    validateUrlWithDns(input, (err, parsed) => {
        if (err) {
            return res.json({ error: "invalid url" });
        }

        // Normalize by using parsed.href to avoid minor variations
        const normalized = parsed.href;

        // Idempotent: reuse existing short id if already stored
        const existingIndex = originalURLs.indexOf(normalized);
        if (existingIndex >= 0) {
            return res.json({
                original_url: normalized,
                short_url: existingIndex + 1, // 1-based
            });
        }

        // Store new and return 1-based short id
        originalURLs.push(normalized);
        return res.json({
            original_url: normalized,
            short_url: originalURLs.length,
        });
    });
});

// Redirect by short URL
app.get("/api/shorturl/:value", (req, res) => {
    const shortId = Number(req.params.value);

    // Must be a positive integer within range
    if (
        !Number.isInteger(shortId) ||
        shortId < 1 ||
        shortId > originalURLs.length
    ) {
        return res.json({ error: "invalid url" });
    }

    const target = originalURLs[shortId - 1];
    return res.redirect(target);
});

app.listen(port, function () {
    console.log(`Listening on port ${port}`);
});
