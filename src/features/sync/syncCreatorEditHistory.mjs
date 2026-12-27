const MAX_STATES = 100;
// Key repeat changes the work many times in a row, which is one step.
const SAME_STEP_MS = 400;

const hasSameWork = (left, right) => left.every((value, index) => value === right[index]);

// The states that undo and redo go through while the editor is open. Each keeps
// the objects that the editor held, so an edit copies nothing. The checkpoints
// of the draft store come into play where these states end: one of them can be
// opened in place of the current state, and closing it leads back here.
export function createSyncCreatorEditHistory({ now = () => performance.now() } = {}) {
	let draftKey = '';
	let states = [];
	let index = -1;
	let changedAt = -Infinity;
	let checkpoint = null;
	let currentCheckpointId = '';
	let isApplying = false;
	let applied = null;
	let arrival = null;

	const apply = (action) => {
		// Without batching, React renders in between while the editor is filled.
		isApplying = true;
		applied = null;
		try { action(); } finally { isApplying = false; }
	};
	const arrive = (state) => {
		if (arrival.isCurrent) states[index] = state;
		checkpoint = arrival.isCurrent ? null : state;
		arrival = null;
	};

	return {
		clear() { draftKey = ''; },
		// Takes the state of every render that changed the work or the selected line.
		track(key, work, view) {
			const state = { work, view };
			if (key !== draftKey) {
				draftKey = key;
				states = [state];
				index = 0;
				changedAt = -Infinity;
				checkpoint = arrival = null;
				return;
			}
			if (isApplying) { applied = state; return; }
			if (arrival) { arrive(state); return; }
			const current = checkpoint ?? states[index];
			if (hasSameWork(current.work, work)) { current.view = view; return; }
			const time = now();
			if (checkpoint) states = [checkpoint, state];
			else {
				const continuesStep = index > 0 && time - changedAt < SAME_STEP_MS;
				states = [...states.slice(0, continuesStep ? index : index + 1), state].slice(-MAX_STATES);
			}
			index = states.length - 1;
			changedAt = time;
			checkpoint = null;
		},
		// Whether a step is possible from the work that is being rendered.
		canStep(direction, key, work) {
			if (!key || key !== draftKey || checkpoint) return false;
			return hasSameWork(states[index].work, work) ? Boolean(states[index + direction]) : direction < 0;
		},
		step(direction, restore) {
			const state = draftKey && !checkpoint && states[index + direction];
			if (!state) return false;
			index += direction;
			changedAt = -Infinity;
			apply(() => restore(state));
			return true;
		},
		// The saved checkpoint "from" holds the current state.
		openCheckpoint(from, to, restore) {
			apply(restore);
			if (!draftKey) return;
			if (!checkpoint) currentCheckpointId = from;
			arrival = { isCurrent: to === currentCheckpointId };
			if (applied) arrive(applied);
		},
	};
}

export function useSyncCreatorEditHistory({ react: { useRef, useLayoutEffect }, draftKey, isReady, work, view }) {
	const historyRef = useRef(null);
	const history = historyRef.current ??= createSyncCreatorEditHistory();
	useLayoutEffect(() => {
		if (!draftKey) history.clear();
		else if (isReady) history.track(draftKey, work, view);
	}, [draftKey, isReady, ...work, ...view]);
	return history;
}
