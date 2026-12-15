# Ampoteket workshop photographs

Photographs by Hjalmar Karlsen, supplied for Ampoteket marketing. The PNGs are
stored in Git LFS; run `git lfs pull` before rebuilding.

The full-resolution masters are **16-bit sRGB PNG** files. The original
exports are in Google Drive under `09 Ampoteket/04 Kurs og profil/Bilder`.
Keep those unchanged.

| File | Camera source | Dimensions |
|---|---|---|
| `IMG_0824-electronics-bench.png` | `IMG_0824.DNG` | 5483 × 4090 |
| `IMG_0825-workshop-at-night.png` | `IMG_0825.DNG` | 5425 × 3876 |
| `IMG_0827-component-drawers.png` | `IMG_0827.DNG` | 3418 × 2757 |
| `IMG_0834-storefront-angle.png` | `IMG_0834.JPG` | 4066 × 3100 |

The homepage hero uses the owner's Nano Banana edit `IMG_0825-hero.jpg`
(2000 × 1428). Keep the original 0825 PNG with its window reflection intact.

The bench, drawers and storefront were color graded using ImageGen references.
Local ImageGen repairs removed tape and cracks from the glass in 0834. The
camera above the storefront had already been cloned out with nearby wall texture.

## Rebuild the served derivatives

```sh
bun scripts/build-photos.ts
```

This writes WebP images in `static/photos/` up to each photo's display or
source width and a 1200 × 630
link-preview card cropped to the storefront window. How the photographs are shown
and credited: [design system §6.1](../../docs/design-system.md#61-photographs).
