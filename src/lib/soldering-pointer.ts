import type { BufferAttribute, Mesh } from 'three';
import type { ModelViewerElement } from '@google/model-viewer';
import type { ModelScene } from '@google/model-viewer/lib/three-components/ModelScene.js';

export function createSolderingPointer(viewer: ModelViewerElement) {
	// model-viewer 4.3.1 is pinned: its public API cannot rotate an individual node.
	// Keep this private-scene access here; home-soldering-proof checks the contract.
	const key = Object.getOwnPropertySymbols(viewer).find(key => key.description === 'scene');
	const scene = key && (viewer as unknown as Record<symbol, ModelScene>)[key];
	const root = scene?.model;
	const tip = root?.getObjectByName('IronTipPivot');
	const pivot = root?.getObjectByName('IronPointerPivot');
	const cable = root?.getObjectByName('Flexible_iron_lead') as Mesh | undefined;
	if (!scene || !root || !tip || !pivot || !cable?.isMesh || !cable.geometry?.attributes.uv || !cable.geometry.index) return null;
	const original = cable.geometry;
	// Reuse the viewer's BufferAttribute class. Importing Three here bundles it twice.
	const Attribute = cable.geometry.index.constructor as typeof BufferAttribute;
	const geometry = cable.geometry = original.clone();
	// The compressed GLB stores positions quantized and interleaved. Bent vertices
	// can leave the quantized range, so the clone deforms plain float positions.
	const quantized = original.attributes.position;
	const base = new Float32Array(quantized.count * 3);
	const tail: { index: number; weight: number }[] = [];
	for (let i = 0; i < quantized.count; i++) {
		base[i * 3] = quantized.getX(i);
		base[i * 3 + 1] = quantized.getY(i);
		base[i * 3 + 2] = quantized.getZ(i);
		const t = Math.min(1, (geometry.attributes.uv.getX(i) - .72) / .28);
		if (t > 0) tail.push({ index: i, weight: t * t * (3 - 2 * t) });
	}
	const position = new Attribute(base.slice(), 3);
	geometry.setAttribute('position', position);
	const point = tip.position.clone(), moved = point.clone();
	const delta = tip.matrixWorld.clone(), inverse = delta.clone();

	return {
		update(pointerX: number, pointerY: number, progress: number, seek: boolean) {
			const withdrawal = Math.max(0, Math.min(1, (progress - .12) / .25));
			const influence = withdrawal * withdrawal * (3 - 2 * withdrawal);
			const rx = pointerY * 12 * Math.PI / 180 * influence;
			const rz = pointerX * 25 * Math.PI / 180 * influence;
			if (pivot.rotation.x === rx && pivot.rotation.z === rz && (!seek || (!rx && !rz))) return;
			pivot.rotation.set(rx, 0, rz);
			// Scroll seeks already queue a render. A mouse-only change skips the animation mixer.
			if (!seek) scene.queueRender();
			root.updateWorldMatrix(true, true);
			delta.copy(cable.matrixWorld).invert().multiply(tip.matrixWorld).multiply(pivot.matrix)
				.multiply(inverse.copy(tip.matrixWorld).invert()).multiply(cable.matrixWorld);
			for (const { index: i, weight } of tail) {
				position.setXYZ(i, base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
				if (!rx && !rz) continue;
				cable.getVertexPosition(i, point);
				moved.copy(point).applyMatrix4(delta).sub(point).multiplyScalar(weight);
				position.setXYZ(i, base[i * 3] + moved.x, base[i * 3 + 1] + moved.y, base[i * 3 + 2] + moved.z);
			}
			// Known limit: modest bends reuse the cable's morph normals; rebake for larger turns.
			position.needsUpdate = true;
		},
		dispose() {
			cable.geometry = original;
			geometry.dispose();
		}
	};
}
