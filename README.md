# w-gis
A tool for geotech analysis.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-gis.svg?style=flat)](https://npmjs.org/package/w-gis) 
[![license](https://img.shields.io/npm/l/w-gis.svg?style=flat)](https://npmjs.org/package/w-gis) 
[![npm download](https://img.shields.io/npm/dt/w-gis.svg)](https://npmjs.org/package/w-gis) 
[![npm download](https://img.shields.io/npm/dm/w-gis.svg)](https://npmjs.org/package/w-gis) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-gis.svg)](https://www.jsdelivr.com/package/npm/w-gis)

## Statement

This project is forked and adapted from the following open-source project:

- Forked from [kriging.js](https://github.com/oeo4b/kriging.js) by oeo4b

The original project is licensed under the MIT License, and this project is also distributed under the MIT License.

Special thanks to the original author for their valuable contribution, which made this project possible. 🙏

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-gis/w-gis.html).

## Notes

### Interpolation range of `interp2NaturalNeighbor` (also `interp2` with `method: 'naturalNeighbor'`)
- Inside the convex hull of the source points the weights are Sibson's natural neighbor coordinates (unclipped Voronoi cells), computed with the Liang & Hale (2010) algorithm on a Delaunay triangulation built once (delaunator) and checked with robust predicates (robust-predicates). The internal coordinates are an exact (non-rounding) power-of-two scaling and, only when the subtraction is exact, a translation of the input coordinates, so the triangulation and the weights are those of the input coordinates themselves.
- Each point is checked (finite weights, a single closed cavity boundary, no negative areas beyond 1e-12 of the total, local-coordinate deviation |Σ w_i (p_i − x)| at most 1e-12 of the local scale Σ w_i |p_i − x|, and a condition estimate 8·ε·Σ(circumradius² of the conflict triangles)/area at most 1e-12). If the floating-point areas fail (for example when the query point lies between two very close source points, or the source points form an extremely thin strip), the point is recomputed with exact rational (BigInt) arithmetic (`method: 'sibsonExact'`). A point that still fails (or that needs the exact path in an environment without BigInt) returns `z: null` and is reported through `opt.funInterpError({ indTar, x, y, reason })`; without that callback a single `console.warn` gives the number of points and the reason codes only.
- On a hull edge, or outside the hull with a (Euclidean) distance to the hull of at most 1e-9 of the side of the normalized square, the two endpoints of the nearest hull edge are interpolated linearly (`method: 'hullEdge'`; 1.1.27 measured the tolerance against each edge's supporting line, which accepted points far beyond very acute hull corners); this is the limit of the Sibson weights on the hull edge, so values are continuous across the hull. This does not depend on `opt.limitInsideHull`.
- `opt.limitInsideHull` (boolean, default `true`): query points farther outside the hull return `z: null`, and `funInterpFragment` / `funInterpFragments` are not called for them. With `false` they are projected onto the nearest hull edge and the two endpoints of that edge are interpolated linearly (`method: 'projection'`, an extrapolation that depends only on that edge; the normalized square no longer limits anything). Any value other than `true` / `false` is treated as not given (default `true`).
- With fewer than 3 distinct source points, or all source points collinear (hull width at most 1e-9 of the square's side), every query point returns `z: null` by default, except a query point that coincides with a source point; with `opt.limitInsideHull: false` the values are interpolated linearly along the line of the source points (`method: 'line'`).
- A query point equal to a source point gets that point's `z` (weight 1, `method: 'vertex'`) and the callbacks are called; duplicate query points are each computed and each calls the callbacks; among duplicate source points the last one is used. The `ps` passed to `funInterpFragments` lists only the source points with a weight greater than 0; for the linear methods `area` equals `areaRatio` and `areaTotal` is 1.
- `interp2Kriging` (and `interp2` with `method: 'kriging'`) is not limited by the hull; points outside are extrapolated by kriging.

## Breaking changes

### Next release
- Numeric inputs are judged as *effective numbers* (a finite number or a decimal numeric string, as wsemi `isenum`). `Infinity`, `'Infinity'`, `'0x10'`, `'0b11'`, overflowing or underflowing strings and wrapper objects are now invalid (previously `Infinity` was clamped to `Number.MAX_VALUE` and `'0x10'` was read as 16); numeric strings are converted before use. This applies to `ptsXtoArr` / `ptsXYtoArr` / `ptsXYZtoArr` / `ptsXYZVtoArr` (such points are skipped, including the source and query points of `interp2Kriging`, `interp2NaturalNeighbor`, `interp2`, `calcContours`, `calcDelaunay` and `calcVoronoi`), `ptXYtoObj` and the point queries (`findPointInKp*`, `isPointInPolygons`, `buildFindPointInTiff` `getPoint`), `normalizeArray`, `interp2Normalize`, and the numeric parameters and options of `interp2Grid`, `interp2Raster`, `aggregatePoints`, `calcVoronoi`, `writeTiff`, `bufferMultiPolygon`, `fixGeometryMultiPolygon`, `simplifyMultiPolygon`, `splineMultiPolygon`, `interp2Kriging` and `interp2NaturalNeighbor`.
- `ptsXtoArr` / `ptsXYtoArr` / `ptsXYZtoArr` / `ptsXYZVtoArr` return `[]` for a non-array input (previously a string was read character by character and an object by its values), including typed arrays.
- `interp2NaturalNeighbor`: query points containing `Infinity` are skipped like other invalid points (previously `z: null` reported as `nonFiniteCoordinate`), and source points containing `Infinity` are skipped (previously every query point returned `null`).
- `interp2Kriging` returns `z: null` instead of `NaN`; `getBox` / `getBoxFromGeojson` return `null` for non-finite bounds; `buildFindPointInTiff` returns `def` for non-finite pixel values; `getAreaRingString` ignores entries that are not 2-element arrays (a string such as `'00'` is no longer a point).
- `interp2Grid` (and `interp2Raster`): cells masked by `opt.funValid` are `null` in `grds` (previously a `TypeError` was thrown). `zmin` / `zmax` ignore non-numeric cells (`null` used to count as 0) and are `null` when there is none. `dx` / `dy` must be positive and large enough to advance the coordinates (previously `0` or a negative step looped forever).
- `interp2Raster`: the default `opt.dxAgr` is now `opt.dx * 2` as documented (previously `opt.dy * 2`), so with the default `dx` / `dy` the aggregated points and the grid values change. A non-positive or invalid `dx` / `dy` / `dxAgr` / `dyAgr` uses the default. Coordinates given as numeric strings count in the grid extent; input without any valid x and y rejects with `invalid ops: must contain valid x and y coordinates`.
- `aggregatePoints`: points whose x, y or z is not an effective number are skipped (previously `null` was read as 0 and a `'-'` coordinate was still returned); `z` strings are compared as numbers; `dx` / `dy` must be positive.
- `calcDelaunay` lists all triangles (previously no more triangles than input points; 10 points of the JSDoc example give 13, not 10) and an empty list for fewer than 3 distinct points. `funFindIn(p, { returnPoint: true })` of `calcDelaunay` / `calcVoronoi` returns the nearest valid original point when some input points are invalid.
- `calcVoronoi`: coincident points and cells entirely outside the box no longer end the output. `polygons` now has one entry per valid point, in input order, so `polygons[i]` belongs to the i-th valid point (the index returned by `funFindIn`); a point without a cell (all but one of coincident points, or a cell entirely outside the box) has an empty array `[]`. An `opt.scaleBox` that is not positive uses the default (a negative value used to throw `invalid bounds`).
- `interp2Grid` / `interp2Raster`: when `funKriging` returns `{ err }` (for example no source point is valid), they reject with `funKriging returned an error` (followed by `: <err>` for the fixed messages of the built-in `interp2Kriging`) and keep the original `err` on the error's `errKriging` property (previously a native `TypeError` such as `Cannot create property 'z' on string '…'`, which put the `err` text in the message).
- `convertCoordinate` accepts only an array of exactly 2 effective numbers; `{ x, y }` objects, typed arrays and 3- or 4-element arrays are rejected.
- `calcContours`: `fillOpacity: 0`, `lineOpacity: 0` and `lineWidth: 0` are honoured and out-of-range values use the defaults; input without any valid point returns `{ err: 'points has no effective data' }` (previously a `TypeError`); errors of the clipping step are re-thrown unchanged.
- `buildFindPointInTiff` `init` reads only the range viewed by a `Uint8Array` (previously its whole underlying buffer).
- `clipPolygon`, `intersectPolygon`, `unionPolygon`, `flattenMultiPolygon`: an invalid or non-positive `opt.epsilon` uses `1e-12` (previously it was passed to polybooljs, where a non-number silently kept the value of the previous call).
- The options of `interp2Grid`, `interp2Raster`, `aggregatePoints`, `calcDelaunay`, `calcVoronoi`, `calcContours` and `buildFindPointInTiff` are read only from the own properties of a plain object (inherited keys and class instances are treated as not given).
- Error messages no longer contain input values, and console output no longer prints input data. Changed messages:
    - `interp2Grid`, `aggregatePoints`, `writeTiff`: `xmin[…] is not an effective number` / `invalid xmin[…]` → `invalid xmin: must be a valid number` (likewise `xmax`, `ymin`, `ymax`); `dx[…]` → `invalid dx: must be a positive number` (likewise `dy`); `xmin[…]>xmax[…]` → `invalid xmin: must be less than or equal to xmax` (likewise `ymin`).
    - `writeTiff`: `invalid xnum: must be a positive integer` (likewise `ynum`), `invalid opt.typeModel: must be one of 'geographic', 'projected'`, `invalid opt.typeGeoKey: must be an integer from 1 to 65535 when opt.typeModel is 'projected'`.
    - `calcDelaunay` / `calcVoronoi` `funFindIn`: `invalid p: must be a non-empty object`, `invalid x: must be a valid number`, `invalid y: must be a valid number`; `calcVoronoi` `opt.box`: `invalid opt.box.xb0: must be a valid number` (likewise `yb0`, `xb1`, `yb1`).
    - `bufferMultiPolygon`: `invalid w: must be a valid number`. `buildFindPointInTiff`: `invalid opt.type: must be one of 'ab', 'u8a', 'blob'`, `invalid inp: must be a Uint8Array`.
    - `getPointDepth` (also seen through the polygon functions that use it): `invalid p: must be coordinates with a point depth from 0 to 3`. `convertCoordinate`: `invalid ps: must be an array of 2 valid numbers`.
- `interp2NaturalNeighbor` and `interp2` (`method: 'naturalNeighbor'`) now compute exact Sibson weights inside the hull. Previous versions rebuilt the triangulation for every query point, clipped the Voronoi cells to the normalized square, and computed cell overlaps with polygon intersection whose failures were silently replaced by rescaling the other overlaps; near the hull boundary, around clusters of very close source points, and wherever an intersection failed, weights were wrong (by up to almost 1). All values inside the hull change: most only in the last digits, the wrong ones to the correct value. Linear data are now reproduced exactly (up to rounding).
- `opt.limitInsideHull: false`: points outside the hull are projected onto the nearest hull edge (linear between its two endpoints) instead of the previous square-dependent extrapolation; points outside the normalized square now get a value instead of `null`. Points on a hull edge or within the tolerance outside it use the two edge endpoints linearly regardless of the option.
- With fewer than 3 distinct source points or collinear source points and `opt.limitInsideHull: false`, values are interpolated linearly along the line instead of the previous by-products of the degenerate case.
- A query point equal to a source point now calls `funInterpFragment` / `funInterpFragments` (previously the cached value was returned without calling them), and duplicate query points each call the callbacks. The callback messages gain `method`; `ps` lists only source points with a weight greater than 0.
- New option `opt.funInterpError`; points that cannot be computed return `z: null` (previously some failures produced numbers). `opt.scale` no longer affects the weights or which points can be interpolated (it only scales the normalized `z` and areas passed to the callbacks); a non-positive or non-finite `opt.scale` is treated as not given (previously `0` or negative values threw).
- If `funInterpFragment` / `funInterpFragments` return a non-finite value (`NaN`, `Infinity`, `null`, a string), that point returns `z: null` (previously `NaN` / `Infinity` were returned, or `null` was summed as 0).
- Query points extremely far outside the hull (coordinates beyond about 1e100 times the data extent) are no longer reported as errors; they return `null` (default) or the projection onto the hull.
- New dependencies: `delaunator` and `robust-predicates`.
- `geojsonToMultiPolygon`: `opt` is judged only by wsemi `getOptReader` (wsemi 1.9.91). It must be a plain object (its prototype is `Object.prototype` or `null`; `Symbol.toStringTag` is not read), so a plain object with a custom `Symbol.toStringTag` and an `arguments` object are now read, while a class instance or a `Map` is treated as not given; only own keys are read. With `opt.debug: true`, an `opt.nonAreal` whose reading throws is now warned too (the same fixed message; `reason: 'unreadable'` for `opt.funLog`); it is still treated as not given and its error is not passed on.

### 1.1.27
- `interp2NaturalNeighbor` and `interp2` (`method: 'naturalNeighbor'`): the new `opt.limitInsideHull` defaults to `true`. Query points outside the convex hull of the source points but inside the normalized square used to return an extrapolated number; they now return `z: null`, and `funInterpFragment` / `funInterpFragments` are no longer called for them. Pass `{ limitInsideHull: false }` to get the previous values. Values of query points inside the hull (boundary included) and outside the square are unchanged.
- With fewer than 3 distinct source points, or all source points collinear (such input has no 2-D triangulation), query points (other than those coinciding with a source point) used to return numbers that were by-products of the numerical handling of the degenerate case (for a single distinct point only when the query coordinates fell inside `[0, scale]`); they now return `z: null` by default (`{ limitInsideHull: false }` restores the previous values).
- Callbacks (`funInterpFragment` / `funInterpFragments`) are no longer called for query points outside the hull, so a stateful callback sees fewer calls.

## Example
To view some examples for more understanding, visit examples:
> **convertCoordinate:** [ex-convertCoordinate.html](https://yuda-lyu.github.io/w-gis/examples/ex-convertCoordinate.html) [[source code](https://github.com/yuda-lyu/w-gis/blob/master/docs/examples/ex-convertCoordinate.html)]

> **getCentroidMultiPolygon:** [ex-getCentroidMultiPolygon.html](https://yuda-lyu.github.io/w-gis/examples/ex-getCentroidMultiPolygon.html) [[source code](https://github.com/yuda-lyu/w-gis/blob/master/docs/examples/ex-getCentroidMultiPolygon.html)]

> **getCenterOfMassMultiPolygon:** [ex-getCenterOfMassMultiPolygon.html](https://yuda-lyu.github.io/w-gis/examples/ex-getCenterOfMassMultiPolygon.html) [[source code](https://github.com/yuda-lyu/w-gis/blob/master/docs/examples/ex-getCenterOfMassMultiPolygon.html)]

## Installation

### Using npm(ES6 module):
```alias
npm i w-gis
```

> **Note:** In Node.js ES modules, import the main entry with the default import, e.g. `import gis from 'w-gis'`; named imports from the main entry (a UMD bundle) are not supported. Functions can also be imported one by one, e.g. `import calcContours from 'w-gis/src/calcContours.mjs'`.

### In a browser(UMD module):

Add script for w-gis.
```alias
<script src="https://yuda-lyu.github.io/w-gis/dist/w-gis.umd.js"></script>

```
