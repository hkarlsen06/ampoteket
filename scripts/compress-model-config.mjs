// Load both libraries from the pinned gltf-transform CLI in compress-model.sh.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const cli = createRequire(process.argv[1]);
const { MeshoptSimplifier } = await import(pathToFileURL(cli.resolve('meshoptimizer')).href);
const { simplifyPrimitive } = await import(pathToFileURL(cli.resolve('@gltf-transform/functions').replace(/\.cjs$/, '.js')).href);

function simplifyMesh(mesh) {
	const parts = mesh.listPrimitives();
	// Never change the cable's morph topology, tip or growing solder joint.
	if (parts.some(part => part.listTargets().length)) return;
	if (/^Tinned conical working tip|^Fresh solder fillet/.test(mesh.getName())) return;
	const faces = parts.reduce((sum, part) => sum + (part.getIndices()?.getCount() ?? 0) / 3, 0);
	if (faces < 1200) return;
	const lcd = parts.some(part => /^LCD (?!.*glass)/.test(part.getMaterial()?.getName() ?? ''));
	if (lcd && faces <= 4000) return;

	// A turn of the printer's screw thread is less than one pixel wide at 24rem.
	// Keep the silhouettes of the larger objects and the unlit screen artwork.
	const [ratio, error] = lcd ? [0.35, 0.001]
		: faces >= 100000 ? [0.015, 0.015]
		: faces >= 30000 ? [0.05, 0.005]
		: faces >= 10000 ? [0.12, 0.003]
		: [0.25, 0.002];
	for (const part of parts) {
		if (part.getIndices()) simplifyPrimitive(part, {
			simplifier: MeshoptSimplifier, ratio, error, lockBorder: lcd || faces < 100000
		});
	}
}

function simplifyGlass(root) {
	// Smoked alpha-blended glass avoids a second full scene render for refraction.
	for (const material of root.listMaterials()) {
		const transmission = material.getExtension('KHR_materials_transmission');
		if (!transmission) continue;
		const [r, g, b] = material.getBaseColorFactor();
		const opacity = Math.max(0.24, Math.min(0.45, 1 - transmission.getTransmissionFactor() * 0.7));
		material.setAlphaMode('BLEND').setBaseColorFactor([r * 0.25, g * 0.25, b * 0.25, opacity]);
		transmission.dispose();
	}
	root.listExtensionsUsed().find(ext => ext.extensionName === 'KHR_materials_transmission')?.dispose();
}

export default {
	async onProgramReady({ program, io, Session }) {
		await MeshoptSimplifier.ready;
		program.command('ampoteket-simplify', 'Reduce dense workshop model geometry')
			.argument('<input>', 'Input GLB')
			.argument('<output>', 'Output GLB')
			.option('--alpha-glass', 'Use smoked glass for the printer enclosure', { validator: program.BOOLEAN, default: false })
			.action(async ({ args, options, logger }) => {
				const session = Session.create(io, logger, args.input, args.output);
				await session.transform(doc => {
					const root = doc.getRoot();
					for (const mesh of root.listMeshes()) simplifyMesh(mesh);
					if (options.alphaGlass) simplifyGlass(root);
				});
			});
	}
};
