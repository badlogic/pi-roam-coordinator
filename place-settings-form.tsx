// The Coordinator settings' Settings part and make form (Override here, which starts from what it overrides): how many
// threads work at once, saved at the pick, and the worktree folder, saved with Save or Enter; read only for a reader
// who doesn't edit them.

import { Button, Stack } from "@earendil-works/elanor-react";
import type { ThingId } from "@earendil-works/pi-roam/v1";
import {
	type Access,
	ErrorLine,
	InputRow,
	type MakeProps,
	RowList,
	RowNote,
	type ThingSettingsProps,
	useAction,
	useMakeState,
	useMessages,
	useOverriddenStart,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { LimitRow } from "@earendil-works/pi-roam/v1/web/harness";
import { useState } from "react";
import { FIRST_SETTINGS, LIMIT_MAX, type PlaceSettings, SettingsKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { useTextDraft } from "./text-draft.ts";

/** What the part and the form read. */
export const PLACE_SETTINGS_READ = ["limit", "worktreeFolder"] as const;

/** The limits offered: each up to six, then in steps; the one in effect is always among them. */
const LIMITS = [1, 2, 3, 4, 5, 6, 8, 10, 15, LIMIT_MAX];

type Make = MakeProps<PlaceSettings>;

/** The make form: starting from the settings it overrides, else the first ones. */
export function PlaceSettingsMake({ overrides, ...props }: Make) {
	return overrides === undefined ? (
		<MakeForm {...props} start={FIRST_SETTINGS} />
	) : (
		<FromThing {...props} thing={overrides} />
	);
}

/** The make form starting from `thing`'s settings. */
function FromThing({ thing, ...props }: Make & { readonly thing: ThingId }) {
	const { start } = useOverriddenStart(
		SettingsKind,
		props.workspace,
		thing,
		PLACE_SETTINGS_READ,
		({ limit, worktreeFolder }): PlaceSettings => ({ limit, worktreeFolder }),
		FIRST_SETTINGS,
	);
	return start === undefined ? null : <MakeForm {...props} start={start} />;
}

function MakeForm({ onState, prefill, start }: Make & { readonly start: PlaceSettings }) {
	const [values, setValues] = useState<PlaceSettings>({ ...start, ...prefill });
	useMakeState(
		onState,
		() => ({ kind: "ready", input: { ...values, worktreeFolder: values.worktreeFolder.trim() } }),
		[values],
	);
	return (
		<SettingsRows
			onFolder={(worktreeFolder) => setValues({ ...values, worktreeFolder })}
			onLimit={(limit) => setValues({ ...values, limit })}
			values={values}
		/>
	);
}

/** The settings as an Editor's Settings give them. */
type Edit = Access<typeof SettingsKind.contract, "edit">;

/** The Settings part. */
export function PlaceSettingsPart({
	held,
	readOnly,
}: ThingSettingsProps<typeof SettingsKind, typeof PLACE_SETTINGS_READ>) {
	const { limit, worktreeFolder } = held.data;
	const values = { limit, worktreeFolder };
	const edit = readOnly ? undefined : held.can.edit;
	return edit === undefined ? <SettingsRows values={values} /> : <EditedRows edit={edit} values={values} />;
}

/** The rows, each saved by itself. */
function EditedRows({ values, edit }: { readonly values: PlaceSettings; readonly edit: Edit }) {
	const { t } = useMessages(messages);
	const pick = useAction(edit);
	const draft = useTextDraft(values.worktreeFolder, edit, (folder, ctx) => edit.setWorktreeFolder({ folder }, ctx));
	return (
		<Stack align="stretch" gap="small">
			<SettingsRows
				onFolder={draft.type}
				onLimit={(limit) => void pick.run((ctx) => edit.setLimit({ limit }, ctx))}
				onSubmit={draft.save}
				pending={pick.pending}
				values={{ ...values, worktreeFolder: draft.text }}
			/>
			<ErrorLine text={pick.error ?? draft.error} />
			{draft.changed ? (
				<Button data-coordinator-worktree-folder-save="" onClick={draft.save} pending={draft.pending}>
					{t("save")}
				</Button>
			) : null}
		</Stack>
	);
}

/** Both settings as rows; read only without their handlers. */
function SettingsRows({
	values: { limit, worktreeFolder },
	onLimit,
	onFolder,
	onSubmit,
	pending = false,
}: {
	readonly values: PlaceSettings;
	readonly onLimit?: (limit: number) => void;
	readonly onFolder?: (folder: string) => void;
	readonly onSubmit?: () => void;
	readonly pending?: boolean;
}) {
	const { t } = useMessages(messages);
	return (
		<>
			<RowList data={{ "data-coordinator-place-settings": "" }}>
				<LimitRow
					data={{ "data-coordinator-limit": "" }}
					description={t("limitUse")}
					format={String}
					label={t("limit")}
					pending={pending}
					presets={LIMITS}
					value={limit}
					{...(onLimit === undefined ? {} : { onPick: onLimit })}
				/>
				{onFolder === undefined ? (
					<ValueRow label={t("worktreeFolder")} value={worktreeFolder || t("worktreeFolderOwn")} />
				) : (
					<InputRow
						data={{ "data-coordinator-worktree-folder": "" }}
						label={t("worktreeFolder")}
						onChange={onFolder}
						placeholder={t("worktreeFolderOwn")}
						value={worktreeFolder}
						{...(onSubmit === undefined ? {} : { onSubmit })}
					/>
				)}
			</RowList>
			<RowNote>{t("worktreeFolderNote")}</RowNote>
		</>
	);
}
