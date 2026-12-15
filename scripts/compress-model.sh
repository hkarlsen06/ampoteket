#!/bin/sh
# Compress a Blender export (assets/models/build/<name>.glb, ignored) into the
# served static/models/<name>.glb.gz. Selective simplification (preserving named
# nodes, morph-target cable geometry and crisp unlit LCD layers), Meshopt geometry
# and WebP textures keep triangle counts and downloads small on mobile. Keep the
# scene graph as exported: the homepage and its proofs look up named nodes,
# including empty markers that pruning leaves would drop.
# Textures stop at 1024 px: the viewer is at most 24rem wide, and a 2048² map costs
# phones 22 MB of GPU memory. Cloudflare does not compress model/gltf-binary, so the
# file ships gzipped (Meshopt output is built for it) and the homepage unpacks it.
# The CLI is fetched on demand, not installed: its 130-odd transitive packages
# (micromatch, braces, ...) would otherwise sit in every install for a rare step.
set -eu
gltf="bunx --package @gltf-transform/cli@4.5.1 gltf-transform"
build="assets/models/build/$1"
extra=""
if [ "$1" = "bambu-p2s" ]; then
	# Smoked glass uses single-pass alpha blend instead of KHR_materials_transmission,
	# avoiding a second full-scene render pass and FBO mipmap generation every frame.
	extra="--alpha-glass"
fi
$gltf weld "$build.glb" "$build.welded.glb"
$gltf ampoteket-simplify "$build.welded.glb" "$build.simplified.glb" $extra --config scripts/compress-model-config.mjs
$gltf prune "$build.simplified.glb" "$build.pruned.glb" --keep-leaves true
$gltf optimize "$build.pruned.glb" "$build.optimized.glb" \
	--compress meshopt --texture-compress webp --texture-size 1024 --simplify false \
	--flatten false --join false --instance false --palette false --prune false
gzip -9 -n -c "$build.optimized.glb" > "static/models/$1.glb.gz"
