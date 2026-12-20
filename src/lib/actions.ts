export function hideOnError(node: HTMLImageElement) {
	const handleError = () => {
		node.hidden = true;
	};
	node.addEventListener('error', handleError);
	return {
		destroy() {
			node.removeEventListener('error', handleError);
		}
	};
}

// Essaie une image de repli (par exemple la tête de classe si le corps complet manque)
// puis masque l’image si aucune source ne répond.
export function imageFallback(node: HTMLImageElement, fallback: string | null | undefined) {
	let tried = false;
	const handleError = () => {
		if (!tried && fallback) {
			tried = true;
			node.dataset.fallback = 'true';
			node.src = fallback;
			return;
		}
		node.hidden = true;
	};
	node.addEventListener('error', handleError);
	return {
		destroy() {
			node.removeEventListener('error', handleError);
		}
	};
}
