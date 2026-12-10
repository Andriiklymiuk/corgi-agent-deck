/**
 * The demo video, from the plugin's own key renderer. Left: a Stream Deck
 * with the keys the plugin really draws. Right: a sketch of the Mac, so a
 * press shows what it does there. It is a drawing, not a film of a device.
 *
 *   npm run video     # docs/media/store/demo.mp4, 1920×1080
 */
import { createHash } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { renderBudgetKey, renderMuteKey, renderPromptKey, renderReviewsKey, renderSvg, renderTalkKey, type Frame, type KeyInput, type ReviewsFace, type TalkState } from "../src/render/key";

const out = "docs/media/video";
const NOW = new Date("2026-11-06T14:00:00");
const inHours = (h: number): string => new Date(NOW.getTime() + h * 3600 * 1000).toISOString();
const decode = (uri: string): string => decodeURIComponent(uri.replace(/^data:image\/svg\+xml[,;][^,]*,?/, ""));
const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

type Session = KeyInput;
const session = (index: number, label: string, status: KeyInput["status"], elapsedS: number, detail: string, context: number, extra: Partial<KeyInput> = {}): Session => ({
	index, sessionId: label, label, profile: "default", status, elapsedS, detail, context, host: "vscode-terminal", ...extra,
});

/** One editor window on the sketched Mac: a session's terminal. */
interface Pane {
	name: string;
	lines: string[];
	/** The permission question Claude Code is showing. */
	asks?: string;
	/** What sits in the input box. */
	input?: string;
	/** A pull request page instead of a terminal. */
	pull?: { title: string; ref: string; state: string };
}

interface Scene {
	sessions: Session[];
	allow?: { tool: string; subject: string; risk: string };
	talk?: TalkState;
	muted?: boolean;
	reviews: ReviewsFace;
	/** Back to front. */
	panes: Pane[];
}

const api: Pane = { name: "acme-api", lines: ["● Edit auth.go", "  ⎿ 12 lines changed", "● Bash go build ./..."] };
const web: Pane = { name: "web", lines: ["● Bash npm test", "  ⎿ 212 passed", "● Read cart/total.ts"] };
const mobile: Pane = { name: "mobile", lines: ["● Read Home.tsx", "● Edit Home.tsx", "  ⎿ 4 lines changed"] };
const pull: Pane = { name: "api#418", lines: [], pull: { title: "Refresh tokens get a short grace window", ref: "acme/api #418", state: "Approved · checks passed" } };

const start: Scene = {
	sessions: [
		session(0, "acme-api", "working", 95, "Edit auth.go", 34),
		session(1, "web", "working", 40, "Bash npm test", 52),
		session(2, "mobile", "working", 210, "Read Home.tsx", 21),
		session(3, "docs", "working", 15, "Write guide.md", 12),
		session(4, "billing", "done", 660, "", 44),
		session(5, "infra", "stale", 2400, "", 68),
		session(6, "shop", "working", 130, "Bash go test", 71, { profile: "work" }),
		{ index: 7, empty: true, label: "acme-api" },
	],
	reviews: { ready: 2, toReview: 1, ref: "api#418" },
	panes: [mobile, web, api],
};

const withSession = (scene: Scene, s: Session, edits: Partial<Scene> = {}): Scene => {
	const sessions = [...scene.sessions];
	sessions[s.index] = s;
	return { ...scene, ...edits, sessions };
};
const front = (scene: Scene, pane: Pane): Pane[] => [...scene.panes.filter((p) => p.name !== pane.name), pane];

const asking: Pane = { ...web, asks: "Bash go test" };
const needs = withSession(start, session(1, "web", "needs_input", 45, "permission: Bash go test", 52, { pending: "Bash", risk: "reads" }), {
	allow: { tool: "Bash", subject: "go test", risk: "reads" },
	panes: [mobile, asking, api],
});
const answered: Pane = { ...web, lines: ["● Bash npm test", "  ⎿ 212 passed", "● Bash go test ./...", "  ⎿ running"] };
const allowed = withSession(start, session(1, "web", "working", 50, "Bash go test", 53), { panes: [mobile, answered, api] });
const jumped: Scene = { ...allowed, panes: front(allowed, mobile) };
const prompt = "run the tests and fix what fails";
const typed = (scene: Scene, text: string): Scene => ({ ...scene, panes: front(scene, { ...mobile, input: text }) });
const sent = withSession({ ...jumped, panes: front(jumped, { ...mobile, lines: ["● Edit Home.tsx", `> ${prompt}`, "● Bash npm test"] }) }, session(2, "mobile", "working", 3, "Bash npm test", 22));
const said = "also update the changelog";
const recording = (text: string): Scene => ({ ...sent, talk: "rec", panes: front(sent, { ...mobile, lines: ["● Edit Home.tsx", `> ${prompt}`, "● Bash npm test"], input: text }) });
const spoken: Scene = { ...sent, panes: front(sent, { ...mobile, lines: [`> ${prompt}`, "● Bash npm test", `> ${said}`] }) };
const opened: Scene = { ...spoken, panes: [...spoken.panes, pull] };
const quiet: Scene = { ...opened, muted: true };

const TALK = 10;
const PROMPT_TESTS = 11;
const REVIEWS = 9;
const MUTE = 14;
const MOBILE = 2;

/** Grid order on a Stream Deck MK.2: the board, then the keys you place. */
const faces = (scene: Scene, frame: Frame): string[] => [
	...scene.sessions.map((s) => renderSvg(s, frame)),
	decode(renderPromptKey("/compact", true)),
	decode(renderReviewsKey(scene.reviews)),
	decode(renderTalkKey(scene.talk ?? "idle", scene.allow)),
	decode(renderPromptKey(prompt, true)),
	decode(renderBudgetKey({ profile: "default", fiveHour: 38, sevenDay: 21, resetsAt: inHours(2) }, NOW)),
	decode(renderBudgetKey({ profile: "work", fiveHour: 88, sevenDay: 64, resetsAt: inHours(1), unsafe: true }, NOW)),
	decode(renderMuteKey(scene.muted ? inHours(1) : undefined, true, NOW)),
];

interface Beat {
	scene: Scene;
	title: string;
	text: string;
	seconds: number;
	press?: number;
	pulse?: boolean;
	/** Keys the caption is about: the rest dim a little. */
	about?: number[];
}

const beats: Beat[] = [];
const say = (title: string, text: string, ...steps: Omit<Beat, "title" | "text">[]): void => {
	for (const step of steps) {
		beats.push({ title, text, ...step });
	}
};
const typing = (make: (text: string) => Scene, text: string, about: number[]): Omit<Beat, "title" | "text">[] => {
	const words = text.split(" ");
	return words.map((_, i) => ({ scene: make(words.slice(0, i + 1).join(" ")), seconds: 0.22, about }));
};

say("Every session has a key", "Indigo is working, green is done. The bar along the bottom is its context window.",
	{ scene: start, seconds: 5, about: [0, 1, 2, 3, 4, 5, 6] });
say("One of them needs you", "Its key pulses amber, and Talk becomes Allow with the tool it asks for.",
	{ scene: needs, seconds: 4.4, pulse: true, about: [1, TALK] });
say("Press to allow, hold to deny", "You answer from the deck. The window you work in stays in front.",
	{ scene: needs, seconds: 0.6, press: TALK, about: [1, TALK] },
	{ scene: allowed, seconds: 3.4, about: [1, TALK] });
say("Press a key to go there", "That session's window and terminal tab come to the front.",
	{ scene: allowed, seconds: 1.2, about: [MOBILE] },
	{ scene: allowed, seconds: 0.6, press: MOBILE, about: [MOBILE] },
	{ scene: jumped, seconds: 3.2, about: [MOBILE] });
say("The lines you type most", "A Prompt key types its line into the session in front, then Enter.",
	{ scene: jumped, seconds: 1.2, about: [PROMPT_TESTS, 8] },
	{ scene: jumped, seconds: 0.6, press: PROMPT_TESTS, about: [PROMPT_TESTS, 8] },
	...typing((text) => typed(jumped, text), prompt, [PROMPT_TESTS, 8]),
	{ scene: sent, seconds: 2.6, about: [PROMPT_TESTS, 8] });
say("Or say it", "Press Talk, speak, press again to send. It uses the dictation your Mac already has.",
	{ scene: sent, seconds: 0.6, press: TALK, about: [TALK] },
	{ scene: recording(""), seconds: 0.8, about: [TALK] },
	...typing(recording, said, [TALK]),
	{ scene: recording(said), seconds: 0.6, press: TALK, about: [TALK] },
	{ scene: spoken, seconds: 2.4, about: [TALK] });
say("Pull requests that wait for you", "Green is yours, approved with passing checks. A press opens the one on the key.",
	{ scene: spoken, seconds: 2.2, about: [REVIEWS] },
	{ scene: spoken, seconds: 0.6, press: REVIEWS, about: [REVIEWS] },
	{ scene: opened, seconds: 3.2, about: [REVIEWS] });
say("How much is left", "One Budget key per account: the five-hour window as a ring, the week as a bar, and when it resets.",
	{ scene: opened, seconds: 4.4, about: [12, 13] });
say("Quiet for an hour", "Mute stops every ring and push. The key counts down.",
	{ scene: opened, seconds: 0.6, press: MUTE, about: [MUTE] },
	{ scene: quiet, seconds: 3.2, about: [MUTE] });
say("Corgi Agent Deck", "It draws the board that corgi keeps on your Mac. corgi is free and open source.",
	{ scene: quiet, seconds: 5 });

const paneHtml = (pane: Pane, place: number, count: number): string => {
	const isFront = place === count - 1;
	const left = 26 + place * 44;
	const top = 24 + place * 50;
	const body = pane.pull
		? `<div class="pull"><div class="ref">${esc(pane.pull.ref)}</div><div class="ptitle">${esc(pane.pull.title)}</div><div class="pstate"><i></i>${esc(pane.pull.state)}</div><div class="rows"><b></b><b></b><b style="width:46%"></b></div></div>`
		: `<div class="term">${pane.lines.map((l) => `<div>${esc(l)}</div>`).join("")}</div>
		   <div class="input${pane.input !== undefined ? " live" : ""}">&gt; ${esc(pane.input ?? "")}${pane.input !== undefined ? '<u></u>' : ""}</div>`;
	return `<div class="pane${isFront ? " front" : ""}${pane.asks ? " waits" : ""}" style="left:${left}px;top:${top}px">
	  <div class="bar"><s></s><s></s><s></s><span>${esc(pane.name)}</span>${pane.asks ? `<em>asks: ${esc(pane.asks)}</em>` : ""}</div>${body}</div>`;
};

const inline = (svg: string): string => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
const page = (beat: Beat, frame: Frame): string => `<!doctype html><meta charset="utf-8">
<style>
  html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#0c0d10;color:#f2f4f7;font-family:-apple-system,"SF Pro Text",Helvetica,Arial,sans-serif}
  .copy{position:absolute;left:96px;top:124px;width:1500px}
  h1{font-size:60px;line-height:1.1;margin:0 0 16px;letter-spacing:-.02em;font-weight:650}
  p{font-size:30px;line-height:1.4;color:#a3a9b5;margin:0}
  .deck{position:absolute;left:96px;top:368px;background:#1b1d22;border:1px solid #2c2f36;border-radius:34px;padding:48px 52px}
  .grid{display:grid;grid-template-columns:repeat(5,144px);gap:24px}
  .key{width:144px;height:144px;border-radius:20px;background:#000;outline:5px solid #26292f;overflow:hidden;transition:none}
  .key img{width:144px;height:144px;display:block}
  .key.rest{opacity:.38}
  .key.press{transform:scale(.92);outline:5px solid #fff}
  .mac{position:absolute;left:1090px;top:368px;width:734px;height:578px;border-radius:22px;background:#15171b;border:1px solid #2c2f36;overflow:hidden}
  .pane{position:absolute;width:590px;height:420px;border-radius:12px;background:#17191d;border:1px solid #2a2d34;overflow:hidden}
  .pane .term,.pane .input{visibility:hidden}
  .pane .bar{background:#1c1e23;color:#6e7582}
  .pane.front{background:#1d2026;border-color:#4a4f5a;box-shadow:0 18px 40px rgba(0,0,0,.45)}
  .pane.front .term,.pane.front .input{visibility:visible}
  .pane.front .bar{background:#24272e;color:#c4c9d4}
  .pane.waits{border-color:#F5A623}
  .bar em{margin-left:auto;font-style:normal;font-weight:600;color:#F5A623}
  .bar{height:38px;display:flex;align-items:center;gap:7px;padding:0 14px;background:#24272e;font-size:17px;color:#a3a9b5}
  .bar s{width:11px;height:11px;border-radius:50%;background:#3a3e47}
  .bar span{margin-left:10px}
  .term{padding:16px 18px 0;font:19px/1.6 ui-monospace,Menlo,monospace;color:#c4c9d4;height:300px;box-sizing:border-box;white-space:pre}
  .input{position:absolute;left:14px;right:14px;bottom:14px;height:46px;box-sizing:border-box;border:1px solid #30343c;border-radius:8px;padding:0 12px;font:19px/44px ui-monospace,Menlo,monospace;color:#6e7582;white-space:pre;overflow:hidden}
  .input.live{border-color:#8A94F5;color:#f2f4f7}
  .input u{display:inline-block;width:10px;height:22px;background:#f2f4f7;vertical-align:-4px;margin-left:2px}
  .pull{padding:22px 24px}
  .ref{font:17px ui-monospace,Menlo,monospace;color:#8f98a8}
  .ptitle{font-size:27px;line-height:1.25;font-weight:600;margin:8px 0 14px}
  .pstate{font-size:19px;color:#30A46C;font-weight:600}
  .pstate i{display:inline-block;width:11px;height:11px;border-radius:50%;background:#30A46C;margin-right:9px}
  .rows b{display:block;height:12px;border-radius:6px;background:#2b2f37;margin-top:16px;width:82%}
  .rows b:first-child{margin-top:26px;width:68%}
</style>
<div class="copy"><h1>${esc(beat.title)}</h1><p>${esc(beat.text)}</p></div>
<div class="deck"><div class="grid">${faces(beat.scene, frame).map((svg, i) => `<div class="key${beat.press === i ? " press" : ""}${beat.about && !beat.about.includes(i) ? " rest" : ""}"><img src="${inline(svg)}"></div>`).join("")}</div></div>
<div class="mac">${beat.scene.panes.slice(-3).map((p, i, shown) => paneHtml(p, i, shown.length)).join("")}</div>`;

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const pulseEvery = 0.55;
const list: string[] = [];
const seen = new Set<string>();
const shot = (beat: Beat, frame: Frame, seconds: number): void => {
	const html = page(beat, frame);
	const name = createHash("sha1").update(html).digest("hex").slice(0, 12);
	if (!seen.has(name)) {
		seen.add(name);
		writeFileSync(`${out}/${name}.html`, html);
	}
	list.push(`file '${name}.png'\nduration ${seconds.toFixed(3)}`);
};
for (const beat of beats) {
	if (!beat.pulse) {
		shot(beat, 0, beat.seconds);
		continue;
	}
	for (let t = 0, f = 0; t < beat.seconds; t += pulseEvery, f++) {
		shot(beat, (f % 2) as Frame, Math.min(pulseEvery, beat.seconds - t));
	}
}
// The concat demuxer drops the last entry's duration unless the file is named again.
writeFileSync(`${out}/list.txt`, list.join("\n") + `\n${list[list.length - 1].split("\n")[0]}\n`);
console.log(`${seen.size} frames, ${beats.reduce((n, b) => n + b.seconds, 0).toFixed(1)} seconds`);
