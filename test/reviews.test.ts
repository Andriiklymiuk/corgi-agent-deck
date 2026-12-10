import { describe, expect, it } from "vitest";

import { reviewsFace, type ReviewRow, topReview } from "../src/actions/reviews";
import { ellipsizeMiddle, renderReviewsKey, renderTalkKey } from "../src/render/key";

const row = (ref: string, group: string, mine = true): ReviewRow => ({ ref, group, mine, link: `https://example.test/${ref}` });
const decode = (uri: string): string => decodeURIComponent(uri.slice(uri.indexOf(",") + 1));

describe("topReview", () => {
	it("opens yours that is ready before one that waits for your review", () => {
		const rows = [row("web#9", "open"), row("api#7", "toReview", false), row("api#418", "ready")];
		expect(topReview(rows)?.ref).toBe("api#418");
		expect(topReview(rows.slice(0, 2))?.ref).toBe("api#7");
		expect(topReview([row("web#9", "open"), row("web#10", "draft")])).toBeUndefined();
	});

	it("never picks somebody else's ready pull request to merge", () => {
		expect(topReview([row("api#1", "ready", false)])).toBeUndefined();
	});
});

describe("reviewsFace", () => {
	it("counts what waits and names the one on the key", () => {
		const rows = [row("api#418", "ready"), row("web#233", "ready"), row("api#7", "toReview", false), row("web#9", "open")];
		expect(reviewsFace(rows, false)).toEqual({ ready: 2, toReview: 1, ref: "api#418", holdMerges: false });
	});

	it("offers the hold only when it is ticked and something is ready", () => {
		expect(reviewsFace([row("api#418", "ready")], true).holdMerges).toBe(true);
		expect(reviewsFace([row("api#7", "toReview", false)], true).holdMerges).toBe(false);
	});

	it("is off until corgi has answered", () => {
		expect(reviewsFace(undefined, true)).toEqual({ ready: 0, toReview: 0, off: true });
	});
});

describe("renderReviewsKey", () => {
	it("says what a press does in the word along the bottom", () => {
		expect(decode(renderReviewsKey({ ready: 2, toReview: 1, ref: "api#418" }))).toContain("TO MERGE");
		expect(decode(renderReviewsKey({ ready: 2, toReview: 1, ref: "api#418", holdMerges: true }))).toContain("HOLD TO MERGE");
		expect(decode(renderReviewsKey({ ready: 0, toReview: 3, ref: "api#7" }))).toContain("TO REVIEW");
		expect(decode(renderReviewsKey({ ready: 0, toReview: 0 }))).toContain("NOTHING WAITS");
	});

	it("escapes a name from the forge", () => {
		expect(decode(renderReviewsKey({ ready: 1, toReview: 0, ref: "a<b>&c#1" }))).not.toContain("<b>");
	});
});

describe("ellipsizeMiddle", () => {
	it("keeps the number at the end of a long name", () => {
		expect(ellipsizeMiddle("api#418", 15)).toBe("api#418");
		const cut = ellipsizeMiddle("acme-storefront-web#1418", 15);
		expect(cut).toHaveLength(15);
		expect(cut.endsWith("#1418")).toBe(true);
	});
});

describe("renderTalkKey", () => {
	it("fits the recording word on the key", () => {
		const word = /PRESS TO SEND/.exec(decode(renderTalkKey("rec")))?.[0] ?? "";
		// 14 px bold caps with 1 px tracking run about 10 px a letter on a 144 px key.
		expect(word.length * 10).toBeLessThanOrEqual(144 - 8);
	});
});
