// The value of something followed, read once (`valueOnce`): a list is sent only while it is followed.

import type { Ctx, PiRoamPrincipal, Watchable } from "@earendil-works/pi-roam/v1";

/** A member's value as it is now: followed for one look, then let go. */
export async function valueOnce<T>(member: Watchable<T>, ctx: Ctx<PiRoamPrincipal>): Promise<T> {
	const watched = await member.watch(ctx);
	const { value } = watched;
	await watched.stop();
	return value;
}
