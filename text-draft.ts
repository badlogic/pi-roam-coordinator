// A text a person edits in Settings and saves with Save (`useTextDraft`): what is typed stays until it is saved, also
// when a save is refused. The control it is typed in is each part's own.

import type { Context } from "@earendil-works/pi-roam/v1";
import { type Owned, useAction } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";

/** A text being edited: as it reads now, whether there is something to save, and how the last save went. */
export type TextDraft = {
	readonly text: string;
	readonly changed: boolean;
	readonly pending: boolean;
	readonly error: string | undefined;
	readonly type: (text: string) => void;
	readonly save: () => void;
};

/** The draft of the text kept as `kept`, which `write` saves on `of`, without the space around it. */
export function useTextDraft(
	kept: string,
	of: Owned,
	write: (text: string, ctx: Context) => Promise<unknown>,
): TextDraft {
	const action = useAction(of);
	const [draft, setDraft] = useState<string>();
	const save = async () => {
		if (draft === undefined) return;
		const saved = await action.run((ctx) => write(draft.trim(), ctx));
		// What was typed meanwhile stays.
		if (saved.kind === "done") setDraft((now) => (now === draft ? undefined : now));
	};
	return {
		text: draft ?? kept,
		changed: draft !== undefined && draft.trim() !== kept,
		pending: action.pending,
		error: action.error,
		type: setDraft,
		save: () => void save(),
	};
}
