// Threads at once, on a real server: which place's limit holds for a coordinator, and who may change it. That the
// server keeps to it is in `e2e.test.ts` and `reports.test.ts`.

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { after, before, describe, it } from "node:test";
import {
	BACKGROUND_CONTEXT as context,
	type Reference,
	type SessionId,
	Workspace,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { ids, person, TEST_MODEL_PROVIDER, testServer } from "@earendil-works/pi-roam/v1/testing";
import { FIRST_SETTINGS, SettingsKind } from "../contract.ts";
import {
	as,
	asAgents,
	coordinatorAnswering,
	holding,
	makePlace,
	pluginCopy,
	seeded,
	settingsIn,
	showing,
	type Tea,
	type World,
	worldOf,
} from "./world.ts";

describe("threads at once", () => {
	let world: World;
	let plugin: string;

	before(async () => {
		plugin = await pluginCopy();
		world = await worldOf(await testServer({ plugins: [plugin, TEST_MODEL_PROVIDER] }, context));
	});

	after(async () => {
		const { errors } = world.t;
		await world.t.close(context);
		await rm(plugin, { recursive: true, force: true });
		assert.deepEqual(errors, []);
	});

	/** The limit the coordinator of `tea` works under. */
	async function limitOf(tea: Tea): Promise<number> {
		return (await asAgents(world, tea, tea.session, (ref, ctx) => ref.look({}, ctx))).limit;
	}

	/** Changes a limit to `limit` as someone who may; answers whether that is so. */
	async function changed(ref: Reference<typeof SettingsKind.contract>, limit: number, ctx: typeof context) {
		const edit = withTicks(ref, "edit");
		await edit?.setLimit({ limit }, ctx);
		return edit !== undefined;
	}

	it("are as many as the nearest place says: Pi, the project or the coordinator", async () => {
		const project = await makePlace(world, world.pi, Project.name, "Shop", { folder: world.t.home });
		const tea = await coordinatorAnswering(world, ["Hi."], { in: project });
		assert.equal(await limitOf(tea), FIRST_SETTINGS.limit);
		const pis = await seeded(world, SettingsKind);
		const everywhere = (limit: number) =>
			holding(world, world.owner, SettingsKind, world.pi, pis, (ref, ctx) => changed(ref, limit, ctx));
		await everywhere(7);
		try {
			assert.equal(await limitOf(tea), 7);
			const projects = await settingsIn(world, project, { limit: 2 });
			assert.equal(await limitOf(tea), 2);
			// Disabled: the first limit, not Pi's.
			await showing(world, tea.place, projects, false);
			assert.equal(await limitOf(tea), FIRST_SETTINGS.limit);
			await showing(world, tea.place, projects, true);
			await settingsIn(world, tea.place, { limit: 1 });
			assert.equal(await limitOf(tea), 1);
		} finally {
			await everywhere(FIRST_SETTINGS.limit);
		}
	});

	it("are an Editor's to change; a Viewer and a Participant see them", async () => {
		const tea = await coordinatorAnswering(world, ["Hi."]);
		const thing = await settingsIn(world, tea.place, { limit: 3 });
		const may = async (role: "viewer" | "participant" | "editor") => {
			const who = await person(world.t, { name: role, in: [tea.place], role }, context);
			return holding(world, who, SettingsKind, tea.place, thing, async (ref, ctx) => {
				assert.equal(withTicks(ref, "read")!.limit.value, 3);
				return changed(ref, 5, ctx);
			});
		};
		assert.equal(await may("viewer"), false);
		assert.equal(await may("participant"), false);
		assert.equal(await limitOf(tea), 3);
		assert.equal(await may("editor"), true);
		assert.equal(await limitOf(tea), 5);
	});

	it("are an agent's to change only as Admin, never the coordinator's by itself", async () => {
		const tea = await coordinatorAnswering(world, ["Hi."]);
		const thing = ids.thing(await settingsIn(world, tea.place, { limit: 3 }), SettingsKind);
		const mayAgent = async (session: SessionId) =>
			(await world.t.client({ kind: "worker", session }, context)).root(
				async (ctx) => changed(await ctx.get(SettingsKind.contract, { workspace: tea.place, thing }), 5, ctx),
				context,
			);
		const give = (role: "editor" | "admin") =>
			as(world, world.owner, async (ctx) => {
				const place = withTicks(await ctx.get(Workspace, { workspace: tea.place }), "share")!;
				await place.setRole({ party: { kind: "agent", session: tea.session }, role }, ctx);
			});
		await give("editor");
		assert.equal(await mayAgent(tea.session), false);
		await give("admin");
		assert.equal(await mayAgent(tea.session), true);
		assert.equal(await limitOf(tea), 5);
	});
});
