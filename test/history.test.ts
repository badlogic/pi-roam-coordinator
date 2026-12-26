// The same request card can be a question with a reply in the conversation or a gate that wakes a tool directly.

import assert from "node:assert/strict";
import { it } from "node:test";
import { Question, type SessionRequestRow } from "@earendil-works/pi-roam/v1";
import { type EntryRecord, fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { readRun, spokenIn } from "../history.ts";

function card(request: string, id: number): EntryRecord {
	return {
		kind: "pi.things.request",
		data: { request },
		id: id as EntryRecord["id"],
		conversationId: 1 as EntryRecord["conversationId"],
	};
}

const source = { back: async () => [], whole: () => undefined };

it("reports work after gates that woke their tools without a reply in the conversation", async () => {
	const entries = [card("first", 1), card("second", 2)];
	const request = async (id: string) =>
		({ type: "test.gate", status: id === "first" ? "resolved" : "declined" }) as const;
	const run = await readRun(entries, { ...source, request });
	assert.deepEqual(run.asks, []);
	assert.deepEqual(run.said, []);
	assert.ok(run.work && run.news);
});

it("still waits for an open card and for a question whose reply will come in the next run", async () => {
	const requests: Record<string, Pick<SessionRequestRow, "type" | "status">> = {
		gate: { type: "test.gate", status: "resolved" },
		pending: { type: "test.gate", status: "open" },
		question: { type: Question.name, status: "resolved" },
	};
	const entries = [card("gate", 1), card("pending", 2), card("question", 3)];
	const run = await readRun(entries, { ...source, request: async (id) => requests[id]! });
	assert.deepEqual(
		run.asks.map(({ request }) => request),
		["pending", "question"],
	);
});

it("does not quote a permission tool's arguments as a person's question when reading the thread", async () => {
	const edit = fauxToolCall("edit", { path: "note" });
	const entry = { ...card("gate", 2), data: { request: "gate", toolCall: edit.id } };
	const call = { ...card("", 1), kind: "pi.assistant", model: [fauxAssistantMessage([edit])] };
	const words = await spokenIn(entry, { ...source, back: async () => [call] });
	assert.match(words!.text, /not known whole here/);
	assert.doesNotMatch(words!.text, /undefined/);
});
