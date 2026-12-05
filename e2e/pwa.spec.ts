import { expect, test } from "@playwright/test";

// "Add to home screen": manifest, icons and the iOS meta tags. Device
// independent, so it runs only once (desktop project).
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "runs once");
});

test("manifest is linked and describes a standalone app", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(href).toBeTruthy();

  const res = await request.get(href!);
  expect(res.ok()).toBe(true);
  const manifest = await res.json();
  expect(manifest).toMatchObject({ short_name: "Playground", display: "standalone", start_url: "/" });

  const sizes = new Set<string>();
  for (const icon of manifest.icons as { src: string; sizes: string; type: string; purpose?: string }[]) {
    const png = await request.get(icon.src);
    expect(png.ok(), icon.src).toBe(true);
    expect(png.headers()["content-type"]).toBe("image/png");
    // PNG header: width/height as big-endian uint32 at bytes 16 and 20.
    const body = await png.body();
    const [w, h] = icon.sizes.split("x").map(Number);
    expect([body.readUInt32BE(16), body.readUInt32BE(20)], icon.src).toEqual([w, h]);
    sizes.add(`${icon.sizes}:${icon.purpose ?? "any"}`);
  }
  // Chrome needs 192 and 512 for installability; Android uses the maskable one.
  expect([...sizes]).toEqual(expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]));
});

test("iOS home screen: touch icon, web-app meta, safe-area viewport", async ({ page, request }) => {
  await page.goto("/");
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect(appleIcon).toBeTruthy();
  const png = await request.get(appleIcon!);
  expect(png.ok()).toBe(true);
  expect((await png.body()).readUInt32BE(16)).toBe(180);

  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Playground");
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1);
});
