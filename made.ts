// What people can open of what lives in a thread (`madeIn`): its documents, widgets and boards, for its report's links.

import { type Ctx, type KindName, type PiRoamPrincipal, type SessionId, ThingsList } from "@earendil-works/pi-roam/v1";
import { type Made, RESULT_KINDS } from "./contract.ts";
import { valueOnce } from "./read-once.ts";

/** The most things a report links: beyond that the Context tab is the place. */
const MADE_MAX = 5;

/** A things list's filter for every kind. */
const ANY_KIND = "" as KindName;

/** The documents, widgets and boards living in `session`, the newest first. */
export async function madeIn(session: SessionId, ctx: Ctx<PiRoamPrincipal>): Promise<Made[]> {
	const things = await ctx.get(ThingsList, { workspace: session, kind: ANY_KIND, from: "here" });
	const { rows } = await valueOnce(things.list, ctx);
	const kinds = new Set<string>(RESULT_KINDS.map((kind) => kind.name));
	return rows
		.filter(({ kind }) => kinds.has(kind))
		.sort((a, b) => (a.thing < b.thing ? 1 : -1))
		.slice(0, MADE_MAX)
		.map(({ thing, kind, name }) => ({ thing, kind, name }));
}
