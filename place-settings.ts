// The Coordinator settings on the server: each thing's values, one value per thing, and those that hold for a
// coordinated workspace (`settingsAt`): the nearest thing's at or above it, unless that is disabled there.
//
// A coordinator refused for want of room isn't told at a change of the limit itself: one in Pi may concern every
// coordinator, and the sweep, once a minute, tells each that has room now (`reports.ts`).

import {
	type Ctx,
	type FacetHost,
	type PiRoamPrincipal,
	ThingsList,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { FIRST_SETTINGS, PlaceSettings, SettingsKind } from "./contract.ts";
import { coordinatorPlugin } from "./plugin.ts";
import { valueOnce } from "./read-once.ts";

const Values = coordinatorPlugin.thingValue(SettingsKind, "settings-values", {
	version: 1,
	schema: PlaceSettings,
	empty: FIRST_SETTINGS,
});

/** Serves the Coordinator settings on `host`. */
export function serveSettings(host: FacetHost<PiRoamPrincipal>): void {
	thingServer(host, SettingsKind, {
		values: [Values],
		implement: ({ thing, self }) => {
			const values = Values.at(self, thing);
			return {
				limit: () => self.derive([values.value], ([{ limit }]) => limit),
				worktreeFolder: () => self.derive([values.value], ([{ worktreeFolder }]) => worktreeFolder),
				setLimit: ({ limit }, ctx) => values.update((now) => ({ ...now, limit }), ctx),
				setWorktreeFolder: ({ folder }, ctx) => values.update((now) => ({ ...now, worktreeFolder: folder }), ctx),
			};
		},
		making: async ({ thing, input }, ctx) => {
			await Values.start(thing, { ...FIRST_SETTINGS, ...input }, ctx);
		},
	});
}

/** The settings in effect at `workspace`; `FIRST_SETTINGS` where they are disabled. */
export async function settingsAt(workspace: WorkspaceId, root: Ctx<PiRoamPrincipal>): Promise<PlaceSettings> {
	const things = await root.get(ThingsList, { workspace, kind: SettingsKind.name, from: "" });
	// Nearest last. Disabling one hides those further up too.
	const nearest = (await valueOnce(things.list, root)).rows.findLast((row) => !row.hidden);
	if (nearest === undefined) return FIRST_SETTINGS;
	const read = withTicks(await root.get(SettingsKind.contract, { workspace, thing: nearest.thing }), "read");
	return read === undefined ? FIRST_SETTINGS : { limit: read.limit.value, worktreeFolder: read.worktreeFolder.value };
}
