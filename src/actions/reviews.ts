import { action, type DidReceiveSettingsEvent, type KeyAction, type KeyDownEvent, type KeyUpEvent, SingletonAction, type WillAppearEvent, type WillDisappearEvent } from "@elgato/streamdeck";

import type { Corgi } from "../corgi/cli";
import { renderReviewsKey, reviewsCacheKey, type ReviewsFace } from "../render/key";
import type { JsonValue } from "./settings";

export const reviewsUUID = "com.andriiklymiuk.corgi-agent-deck.reviews";

export type ReviewsSettings = {
	/** A hold merges the pull request named on the key. Off unless ticked. */
	holdMerges?: boolean;
	[key: string]: JsonValue;
};

/** One row of `corgi agent reviews --json`. */
export interface ReviewRow {
	group: string;
	mine?: boolean;
	ref: string;
	link: string;
}

/** The forge is asked this often while a key shows; a press asks at once. */
export const reviewsEveryMs = 120_000;
/** corgi reads the forge for this: slower than a board command. */
const forgeTimeoutMs = 20_000;
export const holdMs = 800;

/** The one a press opens: yours that is ready to merge first, else the first that waits for your review. */
export function topReview(rows: ReviewRow[]): ReviewRow | undefined {
	return rows.find((r) => r.mine && r.group === "ready") ?? rows.find((r) => r.group === "toReview");
}

export function reviewsFace(rows: ReviewRow[] | undefined, holdMerges: boolean): ReviewsFace {
	if (!rows) {
		return { ready: 0, toReview: 0, off: true };
	}
	const ready = rows.filter((r) => r.mine && r.group === "ready").length;
	return { ready, toReview: rows.filter((r) => r.group === "toReview").length, ref: topReview(rows)?.ref, holdMerges: holdMerges && ready > 0 };
}

export interface ReviewsDeps {
	corgi: Corgi;
	openUrl(url: string): Promise<void>;
	log: { info(msg: string): void; warn(msg: string): void };
}

/**
 * The pull requests that wait for a person: yours that are approved and
 * green, then the ones somebody asked you to review. A press opens the one
 * named on the key. With the setting ticked, a hold merges it the way its
 * repository's rules say (corgi agent reviews merge).
 */
@action({ UUID: reviewsUUID })
export class ReviewsAction extends SingletonAction<ReviewsSettings> {
	private readonly instances = new Map<string, { key: KeyAction<ReviewsSettings>; settings: ReviewsSettings }>();
	private readonly drawn = new Map<string, string>();
	private readonly downAt = new Map<string, number>();
	private rows: ReviewRow[] | undefined;
	private timer: NodeJS.Timeout | undefined;
	private reading = false;

	constructor(private readonly deps: ReviewsDeps) {
		super();
	}

	override onWillAppear(ev: WillAppearEvent<ReviewsSettings>): void {
		if (!ev.action.isKey()) {
			return;
		}
		this.instances.set(ev.action.id, { key: ev.action, settings: ev.payload.settings ?? {} });
		this.redraw();
		if (!this.timer) {
			this.timer = setInterval(() => void this.read(), reviewsEveryMs);
			void this.read();
		}
	}

	override onWillDisappear(ev: WillDisappearEvent<ReviewsSettings>): void {
		this.instances.delete(ev.action.id);
		this.drawn.delete(ev.action.id);
		this.downAt.delete(ev.action.id);
		if (this.instances.size === 0 && this.timer) {
			clearInterval(this.timer);
			this.timer = undefined;
		}
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<ReviewsSettings>): void {
		const instance = this.instances.get(ev.action.id);
		if (instance) {
			instance.settings = ev.payload.settings ?? {};
			this.redraw();
		}
	}

	override onKeyDown(ev: KeyDownEvent<ReviewsSettings>): void {
		this.downAt.set(ev.action.id, Date.now());
	}

	override async onKeyUp(ev: KeyUpEvent<ReviewsSettings>): Promise<void> {
		if (!ev.action.isKey()) {
			return;
		}
		const held = Date.now() - (this.downAt.get(ev.action.id) ?? Date.now());
		this.downAt.delete(ev.action.id);
		const top = topReview(this.rows ?? []);
		if (!top) {
			await this.read();
			await ev.action.showOk().catch(() => undefined);
			return;
		}
		const merge = held >= holdMs && ev.payload.settings?.holdMerges === true && top.mine === true && top.group === "ready";
		if (!merge) {
			await this.deps.openUrl(top.link).catch(async (error: unknown) => {
				this.deps.log.warn(`reviews: could not open the pull request: ${String((error as Error)?.message ?? error)}`);
				await ev.action.showAlert().catch(() => undefined);
			});
			return;
		}
		const result = await this.deps.corgi.run(["agent", "reviews", "merge", top.link], forgeTimeoutMs);
		if (!result.ok) {
			this.deps.log.warn(`reviews: merge refused: ${result.stderr.trim().split("\n")[0] ?? ""}`);
			await ev.action.showAlert().catch(() => undefined);
			return;
		}
		await ev.action.showOk().catch(() => undefined);
		await this.read();
	}

	/** Asks corgi for the list; a failed read keeps the last one a key showed. */
	async read(): Promise<void> {
		if (this.reading) {
			return;
		}
		this.reading = true;
		try {
			const result = await this.deps.corgi.runJson<{ reviews?: ReviewRow[] }>(["agent", "reviews", "--json"], forgeTimeoutMs);
			if ("value" in result) {
				this.rows = result.value.reviews ?? [];
			} else if ("error" in result) {
				this.deps.log.warn(`reviews: ${result.error.split("\n")[0]}`);
			}
		} finally {
			this.reading = false;
		}
		this.redraw();
	}

	redraw(): void {
		for (const [id, { key, settings }] of this.instances) {
			const face = reviewsFace(this.rows, settings.holdMerges === true);
			const cacheKey = reviewsCacheKey(face);
			if (this.drawn.get(id) === cacheKey) {
				continue;
			}
			this.drawn.set(id, cacheKey);
			key.setImage(renderReviewsKey(face)).catch((error: unknown) => {
				this.drawn.delete(id);
				this.deps.log.warn(`reviews: setImage failed: ${String((error as Error)?.message ?? error)}`);
			});
		}
	}
}
