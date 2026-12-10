import { expect, type Page, test } from "@playwright/test";
import { createUser } from "./session";

/** Opens `path` and returns what the browser refused because of the CSP. */
async function cspViolations(page: Page, path: string): Promise<string[]> {
	const refused: string[] = [];
	page.on("console", (m) => {
		if (/Content Security Policy/i.test(m.text())) refused.push(m.text());
	});
	await page.goto(path);
	await page.waitForLoadState("networkidle");
	return refused;
}

test("every page carries a CSP with this request's nonce and no unsafe scripts (SEC-012)", async ({
	request,
}) => {
	const first = (await request.get("/")).headers()["content-security-policy"] ?? "";
	const second = (await request.get("/")).headers()["content-security-policy"] ?? "";
	expect(first).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
	expect(first).toContain("frame-ancestors 'none'");
	expect(first.match(/script-src[^;]*/)?.[0]).not.toContain("unsafe-inline");
	expect(first).not.toBe(second);
});

test("the security headers of SEC-012 are on every response", async ({ request }) => {
	const headers = (await request.get("/privacy")).headers();
	expect(headers["x-content-type-options"]).toBe("nosniff");
	expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
	expect(headers["strict-transport-security"]).toContain("max-age=63072000");
	expect(headers["permissions-policy"]).toContain("camera=()");
});

for (const path of ["/", "/privacy", "/sign-in", "/no-existe"])
	test(`${path} runs with nothing blocked by the CSP, theme script included`, async ({ page }) => {
		await page.addInitScript(() => localStorage.setItem("iter-tema", "oscuro"));
		expect(await cspViolations(page, path)).toEqual([]);
		await expect(page.locator("html")).toHaveClass(/dark-mode/);
	});

test("/home runs with nothing blocked by the CSP", async ({ page, context }) => {
	const user = await createUser();
	try {
		await user.signIn(context);
		expect(await cspViolations(page, "/home")).toEqual([]);
		await page.getByRole("button", { name: user.name }).click();
		await expect(page.getByRole("menuitem", { name: "Cerrar sesión" })).toBeVisible();
	} finally {
		await user.remove();
	}
});
