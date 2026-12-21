import { generate, onProgress, type GeneratorRequest } from './generate';
import { ConstructionError } from './geometry';
import { isRefusal } from './refusal';
// Each heart found on the way, shown while its cuts are refined.
onProgress((heart, finished) => self.postMessage({ progress: heart, finished }));
self.onmessage = (event: MessageEvent<GeneratorRequest>) => {
	try {
		self.postMessage({ result: generate(event.data) });
	} catch (error) {
		// Anything but a refusal is a fault in the code, which the page can only show as a heart that cannot be cut.
		if (!isRefusal(error)) console.error(error);
		self.postMessage({
			error: error instanceof ConstructionError ? error.code : 'clearance',
			character:
				error instanceof ConstructionError && error.code === 'character'
					? error.message
					: undefined
		});
	}
};
