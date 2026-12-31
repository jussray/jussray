import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const ROOT = resolve(fileURLToPath(new URL("../site/", import.meta.url)));
const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"
};
const server = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url || "/", "http://127.0.0.1").pathname);
  const requested = pathname === "/" ? "/index.html" : pathname;
  const file = resolve(ROOT, "." + requested);
  if (file !== ROOT && !file.startsWith(ROOT + sep)) {
    response.writeHead(403); response.end("forbidden"); return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) {
    response.writeHead(404); response.end("not found"); return;
  }
  response.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  response.end(readFileSync(file));
});
await new Promise(resolveListen => server.listen(0, "127.0.0.1", resolveListen));
const base = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const checks = [];
function check(condition, message) {
  assert.ok(condition, message);
  checks.push(message);
}
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://fonts.googleapis.com/**", route => route.abort());
    await page.route("https://fonts.gstatic.com/**", route => route.abort());
    let highestAmountCents = null;
    let interestPayload = null;
    await page.route("**/api/acquisition/targets", async route => {
      await route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify({
          enabled: true,
          targets: [
            { id: "founder-control-room", name: "Founder Control Room", kind: "product", category: "Founder software", description: "Founder workspace.", highestAmountCents, updatedAt: highestAmountCents == null ? null : "2026-12-31T20:00:00.000Z" },
            { id: "sekret-bip", name: "Se’kret Bip", kind: "product", category: "Family product", description: "Family product.", highestAmountCents: null, updatedAt: null }
          ]
        })
      });
    });
    await page.route("**/api/acquisition/interest", async route => {
      interestPayload = route.request().postDataJSON();
      await route.fulfill({
        status: 202, contentType: "application/json",
        body: JSON.stringify({ success: true, verificationRequired: true, submissionId: "11111111-1111-4111-8111-111111111111" })
      });
    });
    await page.route("**/api/acquisition/verify", async route => {
      highestAmountCents = 10000000;
      await route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify({ success: true, targetId: "founder-control-room", highestAmountCents, updatedAt: "2026-12-31T20:00:00.000Z" })
      });
    });
    await page.goto(base + "products.html", { waitUntil: "domcontentloaded" });
    check(await page.locator("#acquisition-interest").isVisible(), "public acquisition section renders at " + viewport.width + "px");
    await page.waitForFunction(() => {
      const select = document.querySelector('select[name="targetId"]');
      return !!select && Array.from(select.options).some(option => option.value === "founder-control-room");
    });
    check(await page.locator(".acquisition-target-card").count() === 2, "separate target cards render at " + viewport.width + "px");
    await page.locator('select[name="targetId"]').selectOption("founder-control-room");
    await page.locator('input[name="company"]').fill("Playwright Test Holdings");
    await page.locator('input[name="email"]').fill("buyer@example.test");
    await page.locator('input[name="amount"]').fill("100000");
    await page.locator('input[name="adultAttestation"]').check();
    await page.locator('input[name="authorizedRepresentative"]').check();
    await page.locator('input[name="nonBindingAcknowledged"]').check();
    await page.locator('input[name="privacyAcknowledged"]').check();
    await page.locator('[data-acquisition-form] button[type="submit"]').click();
    await page.locator("[data-acquisition-verification]").waitFor({ state: "visible" });
    check(interestPayload?.adultAttestation === true && interestPayload?.authorizedRepresentative === true, "adult and authority attestations are sent at " + viewport.width + "px");
    check(interestPayload?.nonBindingAcknowledged === true && interestPayload?.privacyAcknowledged === true, "non-binding and privacy acknowledgements are sent at " + viewport.width + "px");
    await page.locator('input[name="code"]').fill("123456");
    await page.locator("[data-acquisition-verify]").click();
    await page.locator(".acquisition-target-card[data-target-id='founder-control-room'] .acquisition-counter-value").filter({ hasText: "$100,000" }).waitFor();
    const publicText = await page.locator("#acquisition-interest").innerText();
    check(!publicText.includes("Playwright Test Holdings") && !publicText.includes("buyer@example.test"), "public interface does not reveal bidder identity at " + viewport.width + "px");
    const widthCheck = await page.evaluate(() => {
      const panel = document.querySelector("#acquisition-interest .acquisition-panel");
      return panel.getBoundingClientRect().right <= window.innerWidth + 1 &&
        document.documentElement.scrollWidth <= window.innerWidth + 1;
    });
    check(widthCheck, "acquisition layout has no horizontal overflow at " + viewport.width + "px");
    check(errors.length === 0, "no browser exceptions on public acquisition page at " + viewport.width + "px");
    await context.close();
  }

  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const denied = await adminContext.newPage();
  await denied.route("**/api/acquisition/admin", route => route.fulfill({
    status: 401, contentType: "application/json", body: JSON.stringify({ error: "admin_access_required" })
  }));
  await denied.goto(base + "acquisition-review.html", { waitUntil: "domcontentloaded" });
  await denied.locator("[data-admin-status]").filter({ hasText: "Access required" }).waitFor();
  check((await denied.locator("[data-admin-records]").innerText()) === "", "private review interface reveals no records without authorization");
  await denied.close();

  const authorized = await adminContext.newPage();
  let retryCalled = false;
  await authorized.route("**/api/acquisition/admin", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({
      enabled: false,
      targets: [{
        id: "founder-control-room", name: "Founder Control Room", kind: "product",
        submissions: [{
          id: "22222222-2222-4222-8222-222222222222",
          targetId: "founder-control-room", company: "Private Test Holdings",
          email: "private@example.test", amountCents: 12500000, status: "verified",
          createdAt: "2026-12-31T19:00:00.000Z", verifiedAt: "2026-12-31T19:01:00.000Z",
          notificationState: "uncertain", verificationEmailState: "sent"
        }]
      }]
    })
  }));
  await authorized.route("**/api/acquisition/admin/notify", async route => {
    retryCalled = true;
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, notificationState: "sent" }) });
  });
  await authorized.goto(base + "acquisition-review.html", { waitUntil: "domcontentloaded" });
  await authorized.getByText("private@example.test").waitFor();
  check((await authorized.locator("[data-admin-records]").innerText()).includes("Private Test Holdings"), "authorized review interface renders private company details");
  await authorized.getByRole("button", { name: "Retry private notification" }).click();
  await authorized.waitForTimeout(100);
  check(retryCalled, "founder console exposes a private notification retry action");
  await adminContext.close();
  console.log("PASS: " + checks.length + " acquisition UI checks");
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
