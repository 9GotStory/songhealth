// A pull request's body filled with its screenshots' tables (#703 retro): scripts/pr-body/plan.ts.

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fillBody } from "../../scripts/pr-body/plan.ts";

const NEWS =
	"| news-375 | ![Before: news-375](https://x/before-news-375.png) | ![After: news-375](https://x/after-news-375.png) |";
const HOME =
	"| home-375 | ![Before: home-375](https://x/before-home-375.png) | ![After: home-375](https://x/after-home-375.png) |";
const PRINTED = `evidence-branch: 4 images on evidence/021-703-screenshots at 5c4cd20
push:  git push origin evidence/021-703-screenshots
${NEWS}
${HOME}
heights (px):
| Page | | 375 px |
| --- | --- | ---: |
| \`home\` | before | 6,751 |
| | after | 7,263 |
pairs:
home-375  6,751 → 7,263 px high
`;

describe("fillBody", () => {
	it("puts the table of images and the heights where the template marks them", () => {
		assert.equal(
			fillBody("Top\n\n{{heights}}\n\n{{screenshots}}\n\nEnd\n", PRINTED),
			`Top

| Page | | 375 px |
| --- | --- | ---: |
| \`home\` | before | 6,751 |
| | after | 7,263 |

| Page | Before | After |
|---|---|---|
${HOME}
${NEWS}

End
`,
		);
	});

	it("refuses a template that marks a table nowhere or twice", () => {
		assert.throws(() => fillBody("{{heights}}\n", PRINTED), {
			message: "pr-body: the template has {{screenshots}} 0 times, not once",
		});
		assert.throws(() => fillBody("{{heights}}{{heights}}{{screenshots}}", PRINTED), {
			message: "pr-body: the template has {{heights}} 2 times, not once",
		});
	});

	it("refuses an output without a pair of images or without heights", () => {
		const template = "{{heights}}\n{{screenshots}}\n";
		assert.throws(() => fillBody(template, "heights (px):\n| Page | | 375 px |\n"), {
			message: "pr-body: the output of evidence-branch.sh holds no row of images",
		});
		assert.throws(() => fillBody(template, `${NEWS}\n`), {
			message: "pr-body: the output of evidence-branch.sh holds no table of heights",
		});
	});
});
