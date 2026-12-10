// Capture the viewer's current render plus a material-ID mask from one page
// load, at the handoff's 1296x902 test viewport, and write both to exports/.
//
//   node tools/measure/capture.mjs [port]
//
// The mask is what makes per-material colour measurement trustworthy: the
// beauty frame and the mask share a camera, so the mask says which pixels
// belong to which material instead of guessing with fixed boxes.
//
// Requires the dev server (node scripts/serve.mjs 5177) and a browser that can
// be driven over CDP; this script only documents the two steps the operator
// runs, because the capture itself happens through the browser tools.
console.log(`capture steps (server on :${process.argv[2] ?? 5177}):
  1. open /viewer.html?ui=0&paused&t=1&ss=2
  2. set the 1296x902 viewport and frame the model (see tools/measure/README.md)
  3. POST the beauty canvas to /__shot?name=cur_ss2_full.png
  4. swap materials for flat ID colours, render, POST to /__shot?name=mask_ids.png
  5. python tools/measure/measure.py exports/cur_ss2_full.png exports/mask_ids.png`);
