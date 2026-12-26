// The coordinator's names, as data every facet imports: the app, the coordinated workspace (opening with the app and
// made with a Coordinator), the Coordinator thing (its goal, its session and what it keeps of each thread), the settings
// a place may override (how many threads work at once, where their worktrees go) and what the page shows of what they
// made. A thread is an ordinary session right below the workspace, whoever made it: what people may do with it, who
// sees it and where it works are the session's own.

import {
	admin,
	arr,
	bool,
	defineSummary,
	EpochMs,
	editor,
	FolderPath,
	type IdOf,
	int,
	type KindName,
	listOf,
	lit,
	method,
	nul,
	obj,
	oneOf,
	opt,
	participant,
	SessionId,
	type Static,
	str,
	type ThingId,
	union,
	viewer,
} from "@earendil-works/pi-roam/v1";
import { BoardKind } from "@earendil-works/pi-roam/v1/canvas";
import { ModelChoice, toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { WidgetKind } from "@earendil-works/pi-roam/v1/html-widgets";
import { DocumentKind } from "@earendil-works/pi-roam/v1/markdown-documents";
import { ControlAnswer, LocationChoiceInput } from "@earendil-works/pi-roam/v1/sessions";
import { messages } from "./messages.ts";
import { coordinatorPlugin } from "./plugin.ts";
import { Run, RunOutcome } from "./run.ts";

/** The app: the coordinator's conversation beside the workspace's threads. */
export const CoordinatorApp = coordinatorPlugin.app("app");

/** The longest goal: a paragraph or a page, not a document. */
export const GOAL_MAX = 8_000;

/** The longest line a thread shows of where it stands. */
export const LINE_MAX = 200;

/** The most threads that may be allowed to work at once. */
export const LIMIT_MAX = 20;

/** How many threads may work at once. */
export const Limit = int({ min: 1, max: LIMIT_MAX });

/** The longest text handed to a thread or back to the coordinator. */
export const TEXT_MAX = 100_000;

/** What the work is for, as its people wrote it. */
export const Goal = str({ max: GOAL_MAX });

/**
 * The folder new worktrees go in, as its people typed it: a full path, one from the machine's home (`~/worktrees`) or
 * one from the repository's top (`../worktrees`); `""`: Pi's own on that machine. Read on the machine at each use, so
 * it is no placed path. Someone else's home (`~bob`) is refused: only a shell knows it.
 */
export const WorktreeFolder = str({ max: 4_096, pattern: "^(?!~[^\\\\/])[^\\x00-\\x1f]*$" });

/** A thread's line, as its agent gives it. */
export const Line = str({ max: LINE_MAX });

const Text = str({ min: 1, max: TEXT_MAX });

/**
 * What the Coordinator keeps of a thread beyond its session: the line it shows (where it stands, in a sentence; `""`
 * none yet), whether it is resolved, and whether it waits for a person's answer.
 */
export const ThreadNote = obj({ session: SessionId, line: str(), resolved: bool(), asking: bool() });

/** What the Coordinator keeps of a thread (see `ThreadNote`). */
export type ThreadNote = Static<typeof ThreadNote>;

/** A thread as the coordinator's agent sees it. */
export const ThreadLook = obj({
	thread: SessionId,
	name: str(),
	state: oneOf("working", "asking", "idle", "failed", "stopped"),
	line: str(),
	resolved: bool(),
	startedBy: oneOf("coordinator", "person"),
	lastActivityAt: EpochMs,
});

/** A thread as the coordinator's agent sees it (see `ThreadLook`). */
export type ThreadLook = Static<typeof ThreadLook>;

/** The threads as the coordinator's agent looks at them: how many may work at once, how many do, and each. */
export const Threads = obj({ limit: int(), working: int(), threads: arr(ThreadLook) });

/** Where to read what was said in a thread on from: after an entry, or from the start. */
export const MessagesFrom = { after: opt(int({ min: 0 })) };

/** What was said in a thread, the oldest first, `cut` where only a message's start fits; `more`: read on after the last. */
export const ThreadWords = obj({
	messages: arr(obj({ entry: int(), by: str(), text: str(), cut: bool() })),
	more: bool(),
});

/** What was said in a thread (see `ThreadWords`). */
export type ThreadWords = Static<typeof ThreadWords>;

/** One message by its entry, from a character on. */
export const TextFrom = { entry: int({ min: 1 }), from: opt(int({ min: 0 })) };

/** A part of a message, and how many characters follow it. */
export const EntryText = obj({ text: str(), more: int() });

/** A worktree asked for a new thread: its name (the thread's when left out) and what its branch starts from (`HEAD`). */
export const WorktreeAsk = obj({ name: opt(str({ min: 1, max: 200 })), base: opt(str({ min: 1, max: 200 })) });

/** A worktree asked for a new thread (see `WorktreeAsk`). */
export type WorktreeAsk = Static<typeof WorktreeAsk>;

/** A worktree made for a thread: its top folder, its own new branch and what that started from, as it was asked. */
export const Worktree = obj({ folder: FolderPath, branch: str(), base: str() });

/** A worktree made for a thread (see `Worktree`). */
export type Worktree = Static<typeof Worktree>;

/**
 * What a new thread is started with: its name, what to do, the person's own words, when asked for its model, and
 * `worktree` for one that works in a git worktree of its own.
 */
export const Brief = {
	title: str({ min: 1, max: 200 }),
	brief: Text,
	words: opt(str({ max: TEXT_MAX })),
	model: opt(ModelChoice),
	worktree: opt(WorktreeAsk),
};

/** A thread just started, and the worktree made for it. */
export const Started = obj({ thread: SessionId, worktree: opt(Worktree) });

/** A thread just started (see `Started`). */
export type Started = Static<typeof Started>;

/** What a report is of: a run and how it ended, or (`missed`) something that happened unseen. */
export const Outcome = union([RunOutcome, lit("missed")]);

/** What a report is of (see `Outcome`). */
export type Outcome = Static<typeof Outcome>;

/**
 * A Coordinator: one per coordinated workspace, made with it and fixed there; the sessions right below the workspace
 * are its threads. `goal` what the work is for, `session` the coordinator's own session (`null` until it is made),
 * `threads` its notes on those the caller sees. A person who only has one of its threads reads `null` and
 * nothing of all this: the thread is theirs, the workspace isn't.
 *
 * Who may do what follows the roles at the place: a Viewer reads, a Participant marks threads resolved (and, by the
 * sessions' own rules, writes to the coordinator and the threads and answers their questions), an Editor configures.
 * Coordinate and Report are the agents': the server lets only the coordinator's own session coordinate and lets a
 * session report only for itself.
 */
export const CoordinatorKind = coordinatorPlugin.thing("coordinator", {
	version: 2,
	override: true,
	state: {
		goal: union([Goal, nul()]),
		session: union([SessionId, nul()]),
		threads: listOf(ThreadNote),
	},
	methods: {
		setGoal: method(obj({ goal: Goal }), nul()),
		/** Marks a thread resolved, or opens it again. */
		setResolved: method(obj({ thread: SessionId, resolved: bool() }), nul()),
		/** Starts a thread: a new session in the workspace with `brief` as its first input, `words` the person's own. */
		start: method(obj(Brief), Started),
		/** Gives a thread more to do or to know; `steer`: into the run under way. */
		tell: method(obj({ thread: SessionId, message: Text, steer: opt(bool()) }), nul()),
		/** Stops what a thread does now. */
		stop: method(obj({ thread: SessionId }), obj({ stopped: bool() })),
		/** The threads as they stand. */
		look: method(obj({}), Threads),
		/** A thread's newest answers. */
		answers: method(obj({ thread: SessionId, entries: opt(int({ min: 1, max: 100 })) }), ControlAnswer),
		/** What was said in a thread after an entry, by whom. */
		messages: method(obj({ thread: SessionId, ...MessagesFrom }), ThreadWords),
		/** One message in a thread whole. */
		message: method(obj({ thread: SessionId, ...TextFrom }), EntryText),
		/** The calling thread's own line. */
		note: method(obj({ line: Line }), nul()),
		/** A run of the calling session ended. */
		ended: method(Run, nul()),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			gives: ["goal", "session", "threads"],
			atLeast: viewer,
		},
		mark: { label: messages.message("tickMark"), gives: ["read", "setResolved"], atLeast: participant },
		coordinate: {
			label: messages.message("tickCoordinate"),
			for: "agents",
			gives: ["mark", "start", "tell", "stop", "look", "answers", "messages", "message"],
			atLeast: participant,
		},
		report: {
			label: messages.message("tickReport"),
			for: "agents",
			gives: ["read", "note", "ended"],
			atLeast: participant,
		},
		configure: {
			label: messages.message("tickConfigure"),
			gives: ["mark", "setGoal"],
			atLeast: { people: editor, agents: admin },
		},
	},
	input: obj({ goal: opt(Goal) }),
});

/** A Coordinator's id. */
export type CoordinatorId = IdOf<typeof CoordinatorKind>;

/** A Coordinator's id as a schema. */
export const CoordinatorId = str<CoordinatorId>();

/**
 * What lists show of a coordinated workspace beside its name: its coordinator's own session (`""` until it is made),
 * which is no thread. Its row's `touchedAt` is when something was last said or done in it.
 */
export const CoordinatedSummary = defineSummary({ version: 1, schema: obj({ session: str() }), fields: [] });

/**
 * A coordinated workspace: opens with the app, wherever it is made or moved; made with its Coordinator, its session
 * defaults (where its sessions work: `location`, the nearest defaults' when left out) and, right after, its
 * coordinator's session. The threads are the other sessions right below it.
 */
export const CoordinatedWorkspace = coordinatorPlugin.workspace("workspace", {
	leaf: false,
	make: { atLeast: editor },
	input: obj({
		goal: opt(Goal),
		location: opt(LocationChoiceInput),
		private: opt(bool()),
	}),
	showsThings: true,
	summary: CoordinatedSummary,
});

/** What agents make for people to read, use or draw on. */
export const RESULT_KINDS = [DocumentKind, WidgetKind, BoardKind];

/** What a workspace and its threads made for people: documents, widgets and boards, the newest first. */
export const Results = coordinatorPlugin.selection("results", {
	kinds: RESULT_KINDS,
	depth: "everything",
	sort: [{ by: "madeAt", dir: "desc" }],
});

/** The agents' tool that makes a coordinated workspace, as its switch. */
export const COORDINATOR_SWITCHES = ["make"] as const;

/** The agents' tools over coordinated workspaces: a switch per tool, so a place can keep them from its agents. */
export const CoordinatorToolsKind = coordinatorPlugin.thing(
	"tools",
	toolSwitches(COORDINATOR_SWITCHES, "Coordinator tools"),
);

/** The Coordinator settings' values: how many threads of a coordinator may work at once, and where worktrees go. */
export const PlaceSettings = obj({ limit: Limit, worktreeFolder: WorktreeFolder });

/** The Coordinator settings' values (see `PlaceSettings`). */
export type PlaceSettings = Static<typeof PlaceSettings>;

/** What holds until people say otherwise. */
export const FIRST_SETTINGS: PlaceSettings = { limit: 4, worktreeFolder: "" };

/**
 * The Coordinator settings: seeded in Pi, and a project or a coordinated workspace may override them (`override`), both
 * together; the nearest ones shown hold. The server keeps to the limit, for each coordinator by itself: it is no request
 * to the agent. Read gives the values, Edit changes one at a time; the folder counts for worktrees made from then on.
 */
export const SettingsKind = coordinatorPlugin.thing("settings", {
	version: 1,
	make: { atLeast: { people: editor, agents: admin } },
	override: true,
	// Nothing in a session: it has no threads, and its worktree is made before it is.
	appliesOnlyBelow: true,
	state: { limit: Limit, worktreeFolder: WorktreeFolder },
	methods: {
		setLimit: method(obj({ limit: Limit }), nul()),
		setWorktreeFolder: method(obj({ folder: WorktreeFolder }), nul()),
	},
	ticks: {
		read: { label: messages.message("tickSettingsRead"), gives: ["limit", "worktreeFolder"], atLeast: viewer },
		edit: {
			label: messages.message("tickSettingsEdit"),
			gives: ["read", "setLimit", "setWorktreeFolder"],
			atLeast: { people: editor, agents: admin },
		},
	},
	input: obj({ limit: opt(Limit), worktreeFolder: opt(WorktreeFolder) }),
	seed: { name: "Coordinator", input: {} },
});

/** Something for people that lives in a thread: a document, a widget or a board. */
export type Made = { readonly thing: ThingId; readonly kind: KindName; readonly name: string };

/** A thread's report as its entry holds it (see `ReportEntry`); `made`: what is there to look at in the thread. */
export type ReportData = {
	readonly thread: SessionId;
	readonly outcome: Outcome;
	readonly text: string;
	readonly made?: Made[];
};

/**
 * A thread's report in the coordinator's transcript: which thread, how its run ended and its words, drawn under the
 * thread's name (a changed shape is a new entry kind; the agent reads the text `reportText` makes of it).
 */
export const ReportEntry = coordinatorPlugin.entry<ReportData>("report");
