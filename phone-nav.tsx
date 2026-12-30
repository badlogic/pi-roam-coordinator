// The app's sidebar on a phone, as Coding has one there: a button at the title bar's start (in a bar shared with the
// host, the Radius shell, its left slot, empty otherwise) and a swipe open a drawer with the ways out of what shows:
// Home, Coding and every coordinator the reader sees. It is a sheet, so Back closes it. On a desktop nothing of it shows.

import { Drawer, IconButton } from "@earendil-works/elanor-react";
import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import {
	CallSplitIcon,
	ChoiceRow,
	CodeIcon,
	DockToRightIcon,
	HomeIcon,
	homePath,
	MenuIcon,
	RowHeading,
	RowList,
	useLinkHref,
	useLinks,
	useMessages,
	useNarrowViewport,
	useSheet,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem, usePhoneNavigation, useSharedPhoneBar } from "@earendil-works/pi-roam/v1/web/chrome";
import { useDrawerSwipe } from "@earendil-works/pi-roam/v1/web/coding";
import { type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import styles from "./app.module.css";
import { CoordinatorApp } from "./contract.ts";
import { useCoordinators } from "./coordinators.ts";
import { HoldState } from "./hold-state.tsx";
import { messages } from "./messages.ts";
import { coordinatorPlugin } from "./plugin.ts";

/** `children` with the phone's sidebar around them; `current` the coordinated workspace they show, if any. */
export function PhoneNav({
	current,
	children,
}: {
	readonly current: WorkspaceId | undefined;
	readonly children: ReactNode;
}) {
	const { t } = useMessages(messages);
	const narrow = useNarrowViewport();
	const shared = useSharedPhoneBar();
	const sheet = useSheet();
	const within = useRef<HTMLDivElement>(null);
	const isOpen = sheet.isOpen(NAVIGATION);
	const { open } = sheet;
	const onOpen = useCallback(() => open(NAVIGATION), [open]);
	const swipe = useDrawerSwipe({ side: "start", within, enabled: narrow, open: isOpen, onOpen });
	// Widened past the phone's form while open: closed through its sheet, so Back has no unseen entry to spend.
	useEffect(() => {
		if (!narrow && isOpen) sheet.close();
	}, [narrow, isOpen, sheet]);
	const button = useMemo(
		() =>
			narrow ? (
				<IconButton
					aria-label={t("navigation")}
					className={shared ? undefined : styles.navOpen}
					data-coordinator-nav-open=""
					density={shared ? "default" : "compact"}
					hierarchy="tertiary"
					onClick={onOpen}
				>
					{shared ? <DockToRightIcon /> : <MenuIcon />}
				</IconButton>
			) : null,
		[narrow, shared, onOpen, t],
	);
	const belowBar = shared ? styles.belowBar : undefined;
	return (
		<>
			{shared ? (
				<SharedBarButton button={button} />
			) : narrow ? (
				<TitleBarItem id={NAV_ITEM}>{button}</TitleBarItem>
			) : null}
			<div className={styles.within} ref={within}>
				{children}
			</div>
			{narrow ? (
				<Drawer.Root
					onOpenChange={(next) => (next ? undefined : sheet.close())}
					open={isOpen || swipe.swiping}
					swipeDirection="left"
				>
					<Drawer.Portal>
						<Drawer.Backdrop className={belowBar} ref={swipe.backdrop} />
						<Drawer.Viewport className={belowBar}>
							<Drawer.Popup
								aria-label={t("navigation")}
								className={styles.nav}
								data-coordinator-nav=""
								initialFocus={swipe.swiping ? false : undefined}
								ref={swipe.popup}
							>
								<Destinations current={current} />
							</Drawer.Popup>
						</Drawer.Viewport>
					</Drawer.Portal>
				</Drawer.Root>
			) : null}
		</>
	);
}

const NAVIGATION = "navigation";

/** The button's name in the bar, for a plugin that draws the bar its own way. */
const NAV_ITEM = coordinatorPlugin.id("nav-open");

/** Puts `button` in the left slot of the bar shared with the host. */
function SharedBarButton({ button }: { readonly button: ReactNode }) {
	usePhoneNavigation({ rail: button, row: undefined, notice: undefined });
	return null;
}

/** Where the drawer leads. Mounted while it is open alone, so a closed one holds nothing. */
function Destinations({ current }: { readonly current: WorkspaceId | undefined }) {
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const links = useLinks();
	const list = useCoordinators();
	return (
		<>
			<RowList>
				<ChoiceRow
					data={{ "data-coordinator-nav-home": "" }}
					href={href(homePath([]))}
					Icon={HomeIcon}
					name={t("home")}
				/>
				<CodingRow current={current} />
			</RowList>
			<RowHeading>{t("coordinators")}</RowHeading>
			{list.kind !== "ready" ? (
				<HoldState hold={list} />
			) : (
				<RowList>
					{list.rows.map(({ workspace, name }) => (
						<ChoiceRow
							current={workspace === current}
							data={{ "data-coordinator-nav-place": workspace }}
							href={links.href({ kind: "workspace", workspace }, { kind: "app", app: CoordinatorApp })}
							Icon={CallSplitIcon}
							key={workspace}
							name={name}
						/>
					))}
				</RowList>
			)}
		</>
	);
}

/**
 * Coding, on the session of the coordinator shown (its summary names it), where Coding's own sidebar lists everything
 * else; Coding's start without one.
 */
function CodingRow({ current }: { readonly current: WorkspaceId | undefined }) {
	const { t } = useMessages(messages);
	const href = useLinkHref();
	const links = useLinks();
	const hold = useWorkspace(current, ACTIVITY);
	const own = hold.kind === "ready" ? hold.held.data.activity.summary?.session : undefined;
	// Cast: a coordinated workspace's summary holds its session's id, `""` until that is made (`CoordinatedSummary`).
	const session = typeof own === "string" && own !== "" ? (own as SessionId) : undefined;
	return (
		<ChoiceRow
			data={{ "data-coordinator-nav-coding": "" }}
			href={
				session === undefined
					? href(homePath([], CodingApp))
					: links.href({ kind: "workspace", workspace: session }, { kind: "app", app: CodingApp })
			}
			Icon={CodeIcon}
			name={t("openInCoding")}
		/>
	);
}

const ACTIVITY = ["activity"] as const;
