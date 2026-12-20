export type Debounced<Args extends unknown[]> = ((...args: Args) => void) & { cancel: () => void };

// Minuteur annulable partagé par les recherches instantanées (bibliothèque, formulaire de publication).
export function debounce<Args extends unknown[]>(callback: (...args: Args) => void, delayMs: number): Debounced<Args> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const cancel = () => {
		if (timer !== undefined) clearTimeout(timer);
		timer = undefined;
	};
	const debounced = (...args: Args) => {
		cancel();
		timer = setTimeout(() => {
			timer = undefined;
			callback(...args);
		}, delayMs);
	};
	return Object.assign(debounced, { cancel });
}
