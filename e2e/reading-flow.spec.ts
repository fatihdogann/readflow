import { expect, test } from "@playwright/test";

test("metin ekleme, doğal düzenleme, not ve yerel AI özeti birlikte çalışır", async ({ page }) => {
  const original = "Readflow E2E Belgesi\n\nBu, korunması gereken orijinal paragraftır.";
  const edited = "Readflow E2E Belgesi\n\nBu paragraf doğal düzenleme yüzeyinde değiştirildi.";

  await page.goto("/");
  await page.getByPlaceholder("Bağlantı ekle, metin yapıştır veya dosya bırak…").fill(original);
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page).toHaveURL(/\/doc\/\d+$/);

  await page.getByRole("button", { name: "Düzenlemeye başla" }).click();
  const editor = page.getByLabel("Düzenlenmiş metin (kullanıcı sürümü)");
  await expect(editor).toBeVisible();
  expect((await editor.boundingBox())?.height).toBeGreaterThan(480);
  await editor.fill(edited);
  await page.getByRole("button", { name: /Kaydet \(⌘\/Ctrl\+S\)/ }).click();
  await expect(page.getByRole("status").filter({ hasText: "Kaydedildi" }).first()).toBeVisible();

  await page.getByRole("tab", { name: "Orijinal" }).click();
  await expect(page.getByText("Bu, korunması gereken orijinal paragraftır.")).toBeVisible();
  await page.getByRole("tab", { name: "Düzenlenmiş" }).click();
  await expect(editor).toHaveValue(edited);

  await page.getByRole("button", { name: "Not" }).click();
  const note = page.getByLabel("Kişisel not (otomatik kaydedilir)");
  await note.fill("Bu fikir sonraki okumada geliştirilecek.");
  await page.getByRole("button", { name: /Kaydet \(⌘\/Ctrl\+S\)/ }).last().click();
  await expect(page.getByText(/Kaydedildi/).last()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Not" })).toBeFocused();

  await page.locator("summary").filter({ hasText: "Özetle ve düzenle" }).click();
  await page.getByText("Çalıştırma ayarları", { exact: true }).click();
  await page.getByLabel("Notu AI'a ekle").check();
  await page.getByRole("button", { name: "Özetle" }).click();
  await expect(page.getByRole("tab", { name: /Özet/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("tab", { name: /Özet/ }).click();
  await expect(page.getByRole("heading", { name: "Mock Özet" })).toBeVisible({ timeout: 15_000 });
});

test("uzun metnin kısa özeti kendiliğinden gelir, aynı bağlantı yeniden eklenmez", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Bağlantı veya metin").fill("Otomatik Özet\n\n" + "Uzun bir paragrafın cümlesi. ".repeat(80));
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page).toHaveURL(/\/doc\/\d+$/);
  await expect(page.getByRole("region", { name: "Kısa özet" })).toContainText("Mock Özet", { timeout: 15_000 });

  const html = `<html><head><title>Tek Kayıt</title></head><body><article><h1>Tek Kayıt</h1><p>${"Aynı sayfa. ".repeat(60)}</p></article></body></html>`;
  const sourceUrl = `https://example.com/tek-${Date.now()}`;
  // Tarayıcı içinden: Secure oturum çerezi http üzerinde page.request ile gitmez.
  const first = await page.evaluate(
    async (body) =>
      (await fetch("/api/documents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })).json() as Promise<{ id: number }>,
    { html, sourceUrl },
  );
  await page.goto("/");
  await page.getByLabel("Bağlantı veya metin").fill(sourceUrl);
  await page.getByRole("button", { name: "Kaydet", exact: true }).click();
  await expect(page.getByText("Bu bağlantı zaten arşivindeydi")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/doc/${first.id}$`));
});

test("klasör belge sayısı sayfa yenilenmeden güncellenir", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Masaüstü sidebar davranışı");

  await page.goto("/");
  await page.getByLabel("Yeni klasör adı").fill("Canlı Sayaç");
  await page.getByLabel("Yeni klasör adı").press("Enter");
  await expect(page.getByRole("link", { name: "Canlı Sayaç", exact: true }).locator("..")).toContainText("0");

  await page.getByPlaceholder("Bağlantı ekle, metin yapıştır veya dosya bırak…").fill("Sayaç belgesi\n\nKlasöre taşınacak içerik.");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page).toHaveURL(/\/doc\/\d+$/);
  await page.locator("summary").filter({ hasText: "Diğer" }).click();
  await page.getByLabel("Klasör:").selectOption({ label: "Canlı Sayaç" });

  await expect(page.getByRole("link", { name: "Canlı Sayaç", exact: true }).locator("..")).toContainText("1");
});

test("mobil menü klavye ile kapanır ve odağı geri verir", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium", "Mobil gezinme davranışı");

  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Menüyü aç" });
  await trigger.click();
  await expect(page.getByRole("dialog", { name: "Gezinme menüsü" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Gezinme menüsü" })).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("mobilde bağımsız not klasöre bırakılıp basılı tutarak etiketlenir", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium", "Mobil not akışı");

  await page.goto("/");
  await page.getByRole("button", { name: "Menüyü aç" }).click();
  const menu = page.getByRole("dialog", { name: "Gezinme menüsü" });
  await menu.getByLabel("Yeni klasör adı").fill("Finans");
  await menu.getByLabel("Yeni klasör adı").press("Enter");
  await page.getByRole("button", { name: "Menüyü aç" }).click();
  const reopenedMenu = page.getByRole("dialog", { name: "Gezinme menüsü" });
  await reopenedMenu.getByRole("link", { name: "Notlar" }).click();

  await page.getByLabel("Not başlığı").fill("Bilanço fikri");
  await page.getByLabel("Not içeriği").fill("Faiz kararı öncesi kontrol edilecek.");
  await page.getByLabel("Klasör", { exact: true }).selectOption({ label: "Finans" });
  await page.getByRole("button", { name: "Notu kaydet" }).click();

  const note = page.getByRole("article", { name: "Bilanço fikri" });
  await note.dispatchEvent("pointerdown", { pointerType: "touch" });
  await page.waitForTimeout(550);
  await note.dispatchEvent("pointerup", { pointerType: "touch" });
  await expect(page.getByRole("dialog", { name: "Not işlemleri" })).toBeVisible();

  await page.getByLabel("Etiket ekle").fill("takip");
  await page.getByRole("button", { name: "Etiketi ekle" }).click();
  await expect(note).toContainText("takip");
  await expect(note).toContainText("Finans");

  await page.getByRole("button", { name: "Not işlemlerini kapat" }).click();
  await page.getByRole("button", { name: "Menüyü aç" }).click();
  await expect(page.getByRole("dialog", { name: "Gezinme menüsü" }).getByRole("link", { name: "Finans", exact: true }).locator("..")).toContainText("1");
});

test("çevrimdışıyken daha önce açılan belge önbellekten okunur", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Service worker tek projede yeterli");

  await page.goto("/");
  await page.getByPlaceholder("Bağlantı ekle, metin yapıştır veya dosya bırak…").fill("Çevrimdışı Belge\n\nUçakta da okunabilmeli.");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page).toHaveURL(/\/doc\/\d+$/);
  const docUrl = page.url();

  // Service worker devreye girsin ve sayfayı önbelleğe alsın.
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15_000 });
  await page.reload();
  await expect(page.getByText("Uçakta da okunabilmeli.")).toBeVisible();

  await context.setOffline(true);
  try {
    await page.goto(docUrl);
    await expect(page.getByText("Uçakta da okunabilmeli.")).toBeVisible();

    // Hiç açılmamış sayfa: çevrimdışı bilgilendirmesi gelir, hata ekranı değil.
    await page.goto("/doc/999999");
    await expect(page.getByRole("heading", { name: "Çevrimdışısın" })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("güvenlik başlıkları uygulanır ve CSP sayfayı bozmaz", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-chromium", "Başlıklar projeden bağımsız");

  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy|Refused to/i.test(message.text())) violations.push(message.text());
  });

  const response = await page.goto("/");
  const headers = response?.headers() ?? {};
  expect(headers["content-security-policy"]).toMatch(/script-src [^;]*'nonce-/);
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");

  // Tema script'i (nonce'lu satır içi) çalıştıysa sınıf bilgisi uygulanmıştır.
  await expect(page.getByRole("heading", { name: "Okumak için bir yer aç." })).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15_000 });
  expect(violations).toEqual([]);
});
