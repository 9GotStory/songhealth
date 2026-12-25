// Whether headless Chromium draws on this workstation (#683 retro). A graphics card that hangs
// its driver leaves a page without frames: a read and a `goto` pass, and a click waits until the
// test's time limit at "waiting for element to be visible, enabled and stable", a screenshot
// likewise. Chromium's own software driver draws whatever the card does.
//
//   node scripts/browser-frames.ts
//
// Opens an empty page and waits two seconds for one frame. A frame came: prints nothing. None
// came: prints the file of the software driver that Playwright's Chromium ships, for
// scripts/dev-runtime-env.sh to hand to Chromium. Exits 0 in both cases, and 1 with the reason
// when Chromium does not start or the file is not there. It leaves without closing Chromium,
// which Playwright kills as this process exits: with a hung graphics process a close took 53
// seconds (#683).
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { chromium } from "@playwright/test";

const FRAME_WAIT_MS = 2000;

const browser = await chromium.launch();
const page = await browser.newPage();
const drew = await page.evaluate(
	(wait) =>
		new Promise<boolean>((resolve) => {
			requestAnimationFrame(() => resolve(true));
			setTimeout(() => resolve(false), wait);
		}),
	FRAME_WAIT_MS,
);
if (!drew) {
	const driver = join(dirname(chromium.executablePath()), "vk_swiftshader_icd.json");
	if (!existsSync(driver)) {
		console.error(`browser-frames: no frame in ${FRAME_WAIT_MS} ms, and no ${driver}`);
		process.exit(1);
	}
	console.log(driver);
}
process.exit(0);
