// Uploads a ZIP to one Chrome Web Store item and submits it for publishing,
// using the Chrome Web Store API v2 and a service account. No dependencies.
//
// Usage: node .github/scripts/chrome-web-store-publish.mjs <item-id> <path-to-zip>
//
// Environment:
//   CWS_SERVICE_ACCOUNT_KEY  JSON key of the service account added in the Developer Dashboard
//   CWS_PUBLISHER_ID         Publisher ID (Developer Dashboard > Settings)
//
// API docs: https://developer.chrome.com/docs/webstore/api

import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

const SCOPE = "https://www.googleapis.com/auth/chromewebstore";
const API = "https://chromewebstore.googleapis.com";
const POLL_INTERVAL_MS = 5_000;
const POLL_ATTEMPTS = 60;

const [itemId, zipPath] = process.argv.slice(2);
if (!itemId || !zipPath) {
    fail("Usage: chrome-web-store-publish.mjs <item-id> <path-to-zip>");
}
const publisherId = requireEnv("CWS_PUBLISHER_ID");
const serviceAccount = JSON.parse(requireEnv("CWS_SERVICE_ACCOUNT_KEY"));
const itemUrl = `publishers/${encodeURIComponent(publisherId)}/items/${encodeURIComponent(itemId)}`;

const token = await getAccessToken(serviceAccount);

console.log(`Uploading ${zipPath} to item ${itemId} ...`);
const upload = await call("POST", `${API}/upload/v2/${itemUrl}:upload`, {
    headers: { "Content-Type": "application/zip" },
    body: readFileSync(zipPath),
});
console.log(`Upload state: ${upload.uploadState}`);
if (upload.uploadState === "IN_PROGRESS") {
    await waitForUpload();
} else if (upload.uploadState !== "SUCCEEDED") {
    fail(`Upload failed: ${JSON.stringify(upload)}`);
}

console.log("Submitting for publishing ...");
const publish = await call("POST", `${API}/v2/${itemUrl}:publish`, {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
});
console.log(`Item state: ${publish.state}`);
if (publish.warningInfo) {
    console.log(`Warnings: ${JSON.stringify(publish.warningInfo)}`);
}
if (["REJECTED", "CANCELLED"].includes(publish.state)) {
    fail(`Publishing did not go through: ${JSON.stringify(publish)}`);
}
console.log("Done. Google's review may still take a while; check the Developer Dashboard for its outcome.");

async function waitForUpload() {
    for (let attempt = 1; attempt <= POLL_ATTEMPTS; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        const status = await call("GET", `${API}/v2/${itemUrl}:fetchStatus`);
        const state = status.lastAsyncUploadState;
        console.log(`Upload state (poll ${attempt}): ${state}`);
        if (state === "SUCCEEDED") return;
        if (state && state !== "IN_PROGRESS") fail(`Upload failed: ${JSON.stringify(status)}`);
    }
    fail("Timed out waiting for the upload to finish.");
}

// OAuth 2.0 JWT bearer grant with the service account's private key.
async function getAccessToken({ client_email, private_key, token_uri }) {
    const tokenUri = token_uri || "https://oauth2.googleapis.com/token";
    const now = Math.floor(Date.now() / 1000);
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
        iss: client_email,
        scope: SCOPE,
        aud: tokenUri,
        iat: now,
        exp: now + 3600,
    })}`;
    const signature = createSign("RSA-SHA256").update(unsigned).sign(private_key, "base64url");

    const response = await fetch(tokenUri, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
            assertion: `${unsigned}.${signature}`,
        }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token) {
        fail(`Could not get an access token (HTTP ${response.status}): ${JSON.stringify(data)}`);
    }
    return data.access_token;
}

async function call(method, url, { headers = {}, body } = {}) {
    const response = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...headers },
        body,
    });
    const text = await response.text();
    if (!response.ok) {
        fail(`${method} ${url} failed with HTTP ${response.status}: ${text}`);
    }
    return text ? JSON.parse(text) : {};
}

function requireEnv(name) {
    const value = process.env[name];
    if (!value) fail(`Missing environment variable ${name}.`);
    return value;
}

function fail(message) {
    console.error(message);
    process.exit(1);
}
