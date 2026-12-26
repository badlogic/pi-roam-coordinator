// The Coordinator's Settings part: its goal, saved with Save; read only for a reader who doesn't configure it.

import { Button, Field, TextArea } from "@earendil-works/elanor-react";
import {
	type Access,
	ErrorLine,
	RowList,
	RowNote,
	TextRow,
	type ThingSettingsProps,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import styles from "./app.module.css";
import { type CoordinatorKind, GOAL_MAX } from "./contract.ts";
import { messages } from "./messages.ts";
import { useTextDraft } from "./text-draft.ts";

/** What the part reads. */
export const SETTINGS_READ = ["goal"] as const;

/** A Coordinator as Configure gives it. */
type Configure = Access<typeof CoordinatorKind.contract, "configure">;

/** The Settings part (see the file's head). */
export function CoordinatorSettings({
	held,
	readOnly,
}: ThingSettingsProps<typeof CoordinatorKind, typeof SETTINGS_READ>) {
	const { t } = useMessages(messages);
	const { goal } = held.data;
	if (goal === null) return <RowNote data={{ "data-coordinator-settings": "" }}>{t("guestNote")}</RowNote>;
	const configure = readOnly ? undefined : held.can.configure;
	if (configure === undefined)
		return (
			<RowList data={{ "data-coordinator-settings": "" }}>
				<TextRow empty={t("goalNone")} text={goal} whole />
			</RowList>
		);
	return <GoalField configure={configure} goal={goal} />;
}

/** The goal, typed in place. */
function GoalField({ goal, configure }: { readonly goal: string; readonly configure: Configure }) {
	const { t } = useMessages(messages);
	const draft = useTextDraft(goal, configure, (text, ctx) => configure.setGoal({ goal: text }, ctx));
	return (
		<div className={styles.goalField} data-coordinator-settings="">
			<Field.Root>
				<Field.Label>{t("goalLabel")}</Field.Label>
				<TextArea
					data-coordinator-goal=""
					maxLength={GOAL_MAX}
					onValueChange={draft.type}
					rows={4}
					value={draft.text}
				/>
				<Field.Description>{t("goalUse")}</Field.Description>
			</Field.Root>
			<ErrorLine text={draft.error} />
			{draft.changed ? (
				<Button data-coordinator-save="" onClick={draft.save} pending={draft.pending}>
					{t("save")}
				</Button>
			) : null}
		</div>
	);
}
