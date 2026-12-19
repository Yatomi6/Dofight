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
