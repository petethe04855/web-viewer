// Repeatable captures for colour/look comparison against m2-res_1080p.mp4.
// From the page console (viewer.html served by scripts/serve.mjs):
//
//   const { shoot } = await import('/tools/measure/shoot.js');
//   await shoot('cmp/now.png');               // video-like framing (head..thigh)
//   await shoot('cmp/face.png', 'bust');      // close-up of the head
//
// It stops the animation loop, freezes the sky clock and poses the clip at
// t=1, so two captures of the same settings are pixel-identical.
const FRAMINGS = {
  // matches m2-res_1080p.mp4 at 14 s: head near the top, frame ends mid-thigh
  video: { y: 0.70, lift: 0.04, dist: 1.12 },
  bust: { y: 0.87, lift: 0.01, dist: 0.42 },
  full: { y: 0.55, lift: 0.02, dist: 1.9 },
  // the resonator screen (tools/measure/ref_resonator.png): long lens, body
  // turned a little to the camera's left, head near the top, cut at mid-thigh
  game: { y: 0.71, lift: 0.03, dist: 2.0, fov: 20, yaw: 0.12 },
};

export async function ready() {
  for (let i = 0; i < 120; i++) {
    if (typeof window.__frame === 'function' && window.__model && !document.getElementById('loading')) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('viewer did not finish loading');
}

export async function shoot(name, framing = 'video', t = 1) {
  await ready();
  const T = window.__three;
  const cam = window.__camera;
  const r = window.__renderer;
  const f = FRAMINGS[framing] ?? framing;
  const follow = document.getElementById('follow');
  if (follow) follow.checked = false;
  r.setAnimationLoop(null);
  window.__frame(t);
  const box = new T.Box3().setFromObject(window.__model);
  const s = box.getSize(new T.Vector3());
  const target = new T.Vector3((box.min.x + box.max.x) / 2, box.min.y + s.y * f.y, (box.min.z + box.max.z) / 2);
  if (f.fov) {
    cam.fov = f.fov;
    cam.updateProjectionMatrix();
  }
  const yaw = f.yaw ?? 0;
  cam.position.set(
    target.x + Math.sin(yaw) * s.y * f.dist,
    target.y + s.y * f.lift,
    target.z + Math.cos(yaw) * s.y * f.dist,
  );
  cam.lookAt(target);
  window.__controls.target.copy(target);
  window.__frame(t);
  const sky = window.__scene.children.find((o) => o.material?.uniforms?.uTime);
  if (sky) sky.material.uniforms.uTime.value = 0;
  window.__render();
  const res = await fetch('/__shot?name=' + encodeURIComponent(name), {
    method: 'POST',
    body: r.domElement.toDataURL('image/png'),
  });
  return res.text();
}
