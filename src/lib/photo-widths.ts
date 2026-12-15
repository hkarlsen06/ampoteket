// Shared by the WebP exporter and the homepage srcsets. The supplied hero is 2000 px wide.
export const photoWidths = (name: string) =>
	name === 'workshop' ? [960, 1280, 2000] : [960, 1280, 1920, 2560];
