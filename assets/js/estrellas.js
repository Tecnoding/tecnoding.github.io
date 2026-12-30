// Carrusel lateral de productos estrella: se arrastra con el dedo o el mouse, con inercia y profundidad.
// Si un producto tiene video (assets/video/<id>.mp4), el avance del deslizamiento lo hace girar.
(() => {
  let lista = window.ESTRELLAS || [];
  const C = window.CATALOGO || {};
  const $ = (id) => document.getElementById(id);
  const pista = $("show-track"), zona = $("escaparate");
  if (!pista || !lista.length) return;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const todas = [...pista.querySelectorAll(".show-slide")].map((l, i) => ({ e: lista[i], l, b: document.querySelectorAll("#show-dots button")[i] }));
  let laminas, objetos, videos, puntos, n;
  // El carrusel solo pasa por los productos que hay
  function elegir() {
    const van = todas.filter((x) => !window.AGOTADOS?.has(x.e.id));
    if (laminas && van.length === n && van.every((x, i) => x.l === laminas[i])) return false;
    todas.forEach((x) => { const si = van.includes(x); x.l.hidden = !si; x.b.closest("li").hidden = !si; if (!si) x.l.querySelector("video")?.pause(); });
    lista = van.map((x) => x.e); laminas = van.map((x) => x.l); puntos = van.map((x) => x.b); n = van.length;
    objetos = laminas.map((l) => l.querySelector(".show-object")); videos = laminas.map((l) => l.querySelector("video"));
    zona.hidden = !n;
    return true;
  }
  elegir();

  let pos = 0, destino = 0, vel = 0, tomando = false, x0 = 0, ultimoX = 0, ultimoT = 0, actual = -1, relojAuto, leyendo = false;
  let mx = 0, my = 0, tx = 0, ty = 0; // inclinación que sigue al mouse
  const ancho = () => pista.clientWidth;
  // distancia más corta dando la vuelta: el carrusel es infinito
  const dist = (i, p) => { let d = i - p; d -= Math.round(d / n) * n; return d; };

  function poner(k) {
    if (k === actual) return;
    actual = k;
    const e = lista[k], p = C[e.id];
    puntos.forEach((b, j) => b.setAttribute("aria-pressed", String(j === k)));
    $("show-name").textContent = p.n;
    $("show-tag").textContent = e.sello;
    $("show-spec").textContent = e.frase;
    $("show-price").textContent = "$" + String(p.p).replace(".", ",");
    $("show-add").dataset.add = e.id;
    $("show-more").href = "/producto/" + window.CATALOGO[e.id].u + "/";
    if (window.gsap && !quieto) gsap.fromTo("#show-copy > *", { x: 18, opacity: 0 }, { x: 0, opacity: 1, duration: 0.55, stagger: 0.04, ease: "power3.out", overwrite: true });
    videos.forEach((v, j) => { if (v) { if (j === k && !quieto) v.play().catch(() => {}); else v.pause(); } });
  }

  function pintar() {
    if (!n) return;
    laminas.forEach((l, i) => {
      const d = dist(i, pos), a = Math.abs(d);
      l.style.visibility = a > 1.2 ? "hidden" : "visible";
      if (a > 1.2) return;
      // el objeto se aleja y gira un poco como si estuviera sobre una base real
      l.style.transform = `translate3d(${d * 46}vw,0,0)`;
      l.style.opacity = String(Math.max(0, 1 - a * 1.15));
      objetos[i].style.transform = `rotateY(${d * -34 + tx * 9}deg) rotateX(${ty * -4}deg) translateZ(${-a * 260}px) scale(${1 - a * 0.1})`;
    });
    poner(((Math.round(pos) % n) + n) % n);
  }

  // el dibujo solo corre mientras algo se mueve y el escaparate está a la vista
  let corriendo = false, aLaVista = true;
  function despertar() { if (!corriendo && aLaVista) { corriendo = true; requestAnimationFrame(cuadro); } }

  function cuadro() {
    if (quieto && !tomando) { pos = destino; vel = 0; }
    if (!tomando) {
      // resorte amortiguado: llega suave y sin rebote exagerado
      vel += (destino - pos) * 0.045;
      vel *= 0.8;
      pos += vel;
      if (Math.abs(destino - pos) < 0.0005 && Math.abs(vel) < 0.0005) { pos = destino; vel = 0; }
    }
    tx += (mx - tx) * 0.07; ty += (my - ty) * 0.07;
    zona.style.setProperty("--tx", tx.toFixed(3));
    zona.style.setProperty("--ty", ty.toFixed(3));
    pintar();
    const enReposo = !tomando && pos === destino && !vel && Math.abs(mx - tx) + Math.abs(my - ty) < 0.004;
    if (enReposo || !aLaVista) { corriendo = false; return; }
    requestAnimationFrame(cuadro);
  }

  function ir(k) { destino = k; programar(); despertar(); }
  function programar() {
    clearTimeout(relojAuto);
    if (!quieto && !leyendo) relojAuto = setTimeout(() => (aLaVista ? ir(Math.round(destino) + 1) : programar()), 6500);
  }
  // no cambia de producto mientras se apunta o se enfocan sus datos y botones
  const ui = document.querySelector(".show-ui"), copia = $("show-copy");
  const leer = (v) => { leyendo = v; programar(); };
  copia.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") leer(true); });
  copia.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") leer(false); });
  ui.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) leer(true); });
  ui.addEventListener("focusout", () => leer(false));
  new IntersectionObserver(([e]) => { aLaVista = e.isIntersecting; despertar(); }).observe(zona);

  zona.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a,button") || (e.pointerType === "mouse" && e.button)) return;
    tomando = true; x0 = ultimoX = e.clientX; ultimoT = e.timeStamp; vel = 0;
    pista.classList.add("is-drag"); clearTimeout(relojAuto);
    zona.setPointerCapture(e.pointerId); despertar();
  });
  zona.addEventListener("pointermove", (e) => {
    if (!tomando) return;
    const dx = e.clientX - ultimoX, dt = Math.max(1, e.timeStamp - ultimoT);
    pos -= (dx / ancho()) * 1.6;
    vel = -(dx / dt) * 16 / ancho() * 1.6;
    ultimoX = e.clientX; ultimoT = e.timeStamp;
  });
  if (!quieto && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    zona.addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; despertar(); });
    zona.addEventListener("pointerleave", () => { mx = my = 0; despertar(); });
  }
  const soltar = () => {
    if (!tomando) return;
    tomando = false; pista.classList.remove("is-drag");
    ir(Math.round(pos + vel * 8));
  };
  zona.addEventListener("pointerup", soltar);
  zona.addEventListener("pointercancel", soltar);
  $("show-prev").addEventListener("click", () => ir(Math.round(destino) - 1));
  $("show-next").addEventListener("click", () => ir(Math.round(destino) + 1));
  todas.forEach(({ b }) => b.addEventListener("click", () => ir(Math.round(destino) + dist(puntos.indexOf(b), destino))));
  addEventListener("inventario", () => {
    const id = lista[actual]?.id;
    if (!elegir()) return;
    pos = destino = Math.max(0, lista.findIndex((e) => e.id === id)); vel = 0; actual = -1;
    pintar(); programar(); despertar();
  });
  pista.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") ir(Math.round(destino) - 1);
    if (e.key === "ArrowRight") ir(Math.round(destino) + 1);
  });
  programar();
  despertar();
})();
