/** @param {import("@playwright/test").Page} page @param {string} name */
export async function openWorkspaceView(page, name) {
  await page.getByRole("main").waitFor();
  const picker = page.getByLabel("Go to view", { exact: true });
  if (await picker.isVisible()) {
    await picker.selectOption(name);
    return;
  }
  const nav = page.getByRole("navigation", { name: "Workspace navigation" });
  const button = nav.getByRole("button", {
    name: name === "Findings" ? /^Findings(?:\s*\d+)?$/ : name,
    exact: true,
  });
  if (!(await button.isVisible())) await nav.locator("summary").click();
  await button.click();
}
