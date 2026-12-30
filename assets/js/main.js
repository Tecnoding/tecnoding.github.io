(() => {
  const C = window.CATALOGO || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dinero = (n) => "$" + (Math.round(n * 100) / 100).toString().replace(".", ",");
  const conGsap = () => window.gsap && !quieto;

  /* ---------- Logo: eslogan del ancho del logotipo e isotipo de la misma altura ---------- */
  function ajustarLogos() {
    $$(".lockup").forEach((l) => {
      const img = $(".lockup-logo", l), tag = $(".lockup-tag", l);
      const ancho = img.getBoundingClientRect().width;
      if (!ancho) return;
      const inset = ancho * 0.006;
      tag.style.fontSize = "10px";
      const fs = (10 * (ancho - 2 * inset)) / (tag.scrollWidth - 3);
      tag.style.fontSize = fs + "px";
      tag.style.marginRight = -0.3 * fs + "px";
      tag.style.marginLeft = inset + "px";
      const iso = l.previousElementSibling;
      if (iso) iso.style.setProperty("--lockup-h", l.getBoundingClientRect().height + "px");
    });
  }
  document.fonts.ready.then(ajustarLogos);
  addEventListener("resize", ajustarLogos);
  $$(".lockup-logo").forEach((i) => (i.complete ? ajustarLogos() : i.addEventListener("load", ajustarLogos)));

  /* ---------- Toast ---------- */
  const toast = $("#toast");
  let relojToast;
  function avisar(txt) {
    toast.textContent = txt;
    toast.classList.add("is-visible");
    clearTimeout(relojToast);
    relojToast = setTimeout(() => toast.classList.remove("is-visible"), 2400);
  }

  let agotados = new Set(); // ids agotados según Crecea
  const limpio = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  // Productos que solo están en Crecea: sin página propia, se ven en su sección
  const deCrecea = ({ id, nombre, seccion, precio }) => ({ n: String(nombre), p: precio > 0 ? precio : null, s: [], c: (Object.values(C).find((p) => p.g === seccion && !p.nuevo) || {}).c || "", g: seccion || "", v: [], f: [], col: [], k: [id], nuevo: true });
  try { JSON.parse(localStorage.getItem("tecnoding-nuevos") || "[]").forEach((x) => { if (/^[\w-]{3,100}$/.test(x.id) && !C[x.id]) C[x.id] = deCrecea(x); }); } catch (e) { /* sin almacenamiento */ }
  const fotoDe = (id) => (C[id].nuevo ? window.EXISTENCIAS.replace(/existencias$/, "foto/") + id : "/assets/img/productos/" + id + ".webp");
  const paginaDe = (id) => (!C[id].nuevo ? `/producto/${C[id].u}/` : $(`footer a[href="/categoria/${C[id].g}/"]`) ? `/categoria/${C[id].g}/#p-${id}` : `/#p-${id}`);

  /* ---------- Carrito (se guarda en este navegador) ---------- */
  let carrito = [];
  const leerCarrito = () => { try { const g = JSON.parse(localStorage.getItem("tecnoding-carrito") || "[]"); return Array.isArray(g) ? g : []; } catch (e) { return carrito; } };
  carrito = leerCarrito();
  // lo guardado se pone al día: fuera lo que ya no está y precio vigente de cada versión
  const precioDe = (p, v) => (p.v.length ? (p.v.find((x) => x[0] === v) || [])[1] : p.p);
  carrito = (Array.isArray(carrito) ? carrito : []).filter((i) => i && C[i.id] && i.cant > 0 && precioDe(C[i.id], i.v) != null).map((i) => ({ ...i, precio: precioDe(C[i.id], i.v) }));
  const guardar = () => { try { localStorage.setItem("tecnoding-carrito", JSON.stringify(carrito)); } catch (e) { /* sin almacenamiento */ } };
  const total = () => carrito.reduce((s, i) => s + i.precio * i.cant, 0);

  function agregar(id, variante, cant = 1, origen, color = "") {
    const p = C[id];
    if (!p) return;
    if (agotados.has(id)) return avisar(p.n + " se agotó");
    const v = variante || (p.v.length ? p.v.reduce((a, b) => (b[1] < a[1] ? b : a))[0] : ""); // sin elegir: la del precio "desde"
    color = color || (p.col.length ? p.col[0][0] : "");
    const precio = precioDe(p, v) ?? p.p;
    const linea = carrito.find((i) => i.id === id && i.v === v && (i.color || "") === color);
    if (linea) linea.cant += cant; else carrito.push({ id, v, precio, cant, color });
    guardar();
    pintarCarrito();
    volar(origen, id);
    const cuenta = $("#cart-count");
    cuenta.classList.remove("pop"); void cuenta.offsetWidth; cuenta.classList.add("pop");
    const eleccion = [v, color].filter(Boolean).join(", ");
    avisar("¡Ding! " + p.n + (eleccion ? " (" + eleccion + ")" : "") + " va en tu carrito");
  }

  function volar(origen, id) {
    if (!origen || quieto) return;
    const desde = origen.getBoundingClientRect(), hasta = $("#cart-open").getBoundingClientRect();
    const img = document.createElement("img");
    img.src = fotoDe(id);
    img.className = "fly";
    const lado = Math.min(140, desde.width);
    Object.assign(img.style, { left: desde.left + desde.width / 2 - lado / 2 + "px", top: desde.top + desde.height / 2 - lado / 2 + "px", width: lado + "px", height: lado + "px" });
    document.body.appendChild(img);
    const dx = hasta.left + hasta.width / 2 - (desde.left + desde.width / 2), dy = hasta.top + hasta.height / 2 - (desde.top + desde.height / 2);
    img.animate([
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * 0.5}px,${dy - 80}px) scale(.6) rotate(-12deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px,${dy}px) scale(.12) rotate(-20deg)`, opacity: 0.2 },
    ], { duration: 750, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => img.remove();
  }

  function opciones(i, k) {
    const p = C[i.id];
    const lista = (etiqueta, campo, vals) => vals.length ? `<label class="cart-opt">${etiqueta}<select data-opcion="${campo}" data-linea="${k}">${vals.map((n) => `<option${n === i[campo] ? " selected" : ""}>${n}</option>`).join("")}</select></label>` : "";
    return lista("Versión", "v", p.v.map((x) => x[0])) + lista("Color", "color", p.col.map((x) => x[0]));
  }

  function pintarCarrito() {
    const n = carrito.reduce((s, i) => s + i.cant, 0);
    const cuenta = $("#cart-count");
    cuenta.textContent = n;
    cuenta.hidden = n === 0;
    $("#cart-open").setAttribute("aria-label", n ? `Abrir carrito, ${n} productos` : "Abrir carrito");
    $("#cart-empty").hidden = n > 0;
    $("#cart-foot").hidden = n === 0;
    $("#cart-total").textContent = $("#cart-total-2").textContent = dinero(total());
    $("#cart-items").innerHTML = carrito.map((i, k) => `
      <li class="cart-item">
        <span class="cart-item-img"><img src="${fotoDe(i.id)}" alt=""></span>
        <div><b><a href="${paginaDe(i.id)}">${limpio(C[i.id].n)}</a></b>${opciones(i, k)}<small>${dinero(i.precio)} c/u</small>
          <div class="qty"><button type="button" data-linea="${k}" data-d="-1" aria-label="Quitar uno">−</button><output>${i.cant}</output><button type="button" data-linea="${k}" data-d="1" aria-label="Agregar uno">+</button></div>
        </div>
        <div><span class="cart-item-price">${dinero(i.precio * i.cant)}</span><button type="button" class="cart-item-del" data-borrar="${k}">Quitar</button></div>
      </li>`).join("");
  }

  $("#cart-items").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.borrar != null) carrito.splice(+b.dataset.borrar, 1);
    else if (b.dataset.linea != null) {
      const l = carrito[+b.dataset.linea];
      l.cant += +b.dataset.d;
      if (l.cant < 1) carrito.splice(+b.dataset.linea, 1);
    }
    guardar();
    pintarCarrito();
  });

  $("#cart-items").addEventListener("change", (ev) => {
    const s = ev.target.closest("select[data-opcion]");
    if (!s) return;
    const k = +s.dataset.linea, l = carrito[k], p = C[l.id];
    l[s.dataset.opcion] = s.value;
    if (s.dataset.opcion === "v") l.precio = p.v.find((x) => x[0] === s.value)[1];
    const igual = carrito.findIndex((o, n) => n !== k && o.id === l.id && o.v === l.v && (o.color || "") === (l.color || ""));
    if (igual >= 0) { carrito[igual].cant += l.cant; carrito.splice(k, 1); }
    guardar();
    pintarCarrito();
  });

  /* ---------- Diálogo del carrito ---------- */
  let ultimoFoco = null;
  function abrir(dlg, enfocar) {
    ultimoFoco = document.activeElement;
    dlg.hidden = false;
    document.documentElement.style.overflow = "hidden";
    if (conGsap()) gsap.fromTo($(".cart-panel", dlg), { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: "power3.out", clearProps: "transform,translate,opacity" });
    (enfocar || $("button, [href], input", dlg)).focus();
  }
  function cerrar(dlg) {
    dlg.hidden = true;
    document.documentElement.style.overflow = "";
    if (ultimoFoco) ultimoFoco.focus();
  }
  document.addEventListener("keydown", (ev) => {
    const abierto = !$("#cart").hidden ? $("#cart") : null;
    if (!abierto) return;
    if (ev.key === "Escape") cerrar(abierto);
    if (ev.key === "Tab") {
      const f = $$("button:not([hidden]), [href], input:not([type=radio]), input[type=radio]:checked, select", abierto).filter((e) => e.offsetParent !== null);
      if (!f.length) return;
      if (ev.shiftKey && document.activeElement === f[0]) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- Página de producto: fotos, colores, versiones y cantidad ---------- */
  const sheet = $("#sheet");
  if (sheet) {
    const id = sheet.dataset.id, p = C[id];
    let cant = 1;
    const stage = $("#sheet-stage"), img = $("#sheet-img");
    const verFoto = (src, esFoto) => { img.src = src; img.alt = esFoto ? p.n + ", foto real" : p.n; stage.classList.toggle("is-photo", esFoto); };
    const fotos = [["/assets/img/productos/" + id + ".webp", false], ...p.f.map((f) => ["/assets/img/fotos/" + f, true])];
    $("#sheet-thumbs").innerHTML = fotos.length > 1 ? fotos.map(([src], k) => `<button type="button" aria-pressed="${k === 0}" aria-label="${k ? "Foto real " + k : "Producto"}" data-foto="${k}"><img src="${src}" alt=""></button>`).join("") : "";
    $$("#sheet-thumbs button").forEach((b) => b.addEventListener("click", () => {
      $$("#sheet-thumbs button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      verFoto(...fotos[+b.dataset.foto]);
    }));
    $("#sheet-colors").hidden = !p.col.length;
    $("#sheet-color-list").innerHTML = p.col.map(([n, hex], k) => `<label title="${n}"><input type="radio" name="color" value="${n}" aria-label="${n}" ${k ? "" : "checked"}><span style="--c:${hex}"></span></label>`).join("");
    $("#sheet-color-name").textContent = p.col.length ? p.col[0][0] : "";
    $("#sheet-variants").hidden = !p.v.length;
    $("#sheet-variant-list").innerHTML = p.v.map(([n, pr], k) => `<label><input type="radio" name="variante" value="${n}" ${k ? "" : "checked"}><span>${n} · ${dinero(pr)}</span></label>`).join("");
    const unitario = () => { const v = $("input[name=variante]:checked", sheet); return v ? p.v.find((x) => x[0] === v.value)[1] : p.p; };
    const actualizar = () => { $("#sheet-price").textContent = dinero(unitario() * cant); };
    actualizar();
    $("#sheet-variant-list").addEventListener("change", actualizar);
    $("#sheet-color-list").addEventListener("change", (ev) => { $("#sheet-color-name").textContent = ev.target.value; });
    $$("[data-qty]", sheet).forEach((b) => b.addEventListener("click", () => {
      cant = Math.max(1, cant + +b.dataset.qty);
      $("#sheet-qty").textContent = cant;
      actualizar();
    }));
    $("#sheet-add").addEventListener("click", () => {
      const v = $("input[name=variante]:checked", sheet), col = $("input[name=color]:checked", sheet);
      agregar(id, v ? v.value : "", cant, img, col ? col.value : "");
    });
  }

  /* Enlaces viejos con # siguen llegando a su página */
  const vieja = location.hash.match(/^#(producto|categoria)\/(.+)$/);
  if (vieja) location.replace(vieja[1] === "producto" && C[vieja[2]] ? `/producto/${C[vieja[2]].u}/` : `/${vieja[1]}/${vieja[2]}/`);

  document.addEventListener("click", (ev) => {
    const add = ev.target.closest("[data-add]");
    if (!add) return;
    const p = C[add.dataset.add];
    if (!p) return;
    const tile = add.closest(".tile, .nuevo");
    agregar(add.dataset.add, "", 1, tile ? $(".tile-stage img, .nuevo-foto img", tile) : null);
  });

  /* ---------- Carrito y cuestionario de pedido ---------- */
  const cart = $("#cart"), form = $("#checkout");
  $("#cart-open").addEventListener("click", () => { mostrarPaso(false); abrir(cart, $(".sheet-x", cart)); });
  $$("[data-cart-close]", cart).forEach((b) => b.addEventListener("click", () => cerrar(cart)));
  function mostrarPaso(pedido) {
    $("#cart-items-step").hidden = pedido;
    form.hidden = !pedido;
    $("#cart-title").textContent = pedido ? "Tu pedido" : "Tu carrito";
    if (pedido) $("input[name=entrega]", form).focus();
  }
  $("#cart-next").addEventListener("click", () => mostrarPaso(true));
  $("#cart-back").addEventListener("click", () => mostrarPaso(false));
  form.addEventListener("change", (ev) => {
    if (ev.target.name !== "entrega") return;
    $$("[data-si]", form).forEach((d) => (d.hidden = d.dataset.si !== ev.target.value));
    // en envíos nacionales no se puede pagar en efectivo
    const efectivo = $("input[name=pago][value=Efectivo]", form), esEnvio = ev.target.value === "Envío nacional";
    efectivo.closest("label").hidden = esEnvio;
    efectivo.disabled = esEnvio;
    if (esEnvio) efectivo.checked = false;
  });
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    const err = $("#form-error");
    const falta = !d.entrega ? "Elige cómo quieres recibir tu pedido." : !d.pago ? "Elige cómo vas a pagar." : !(d.nombre || "").trim() ? "Escribe tu nombre." : !carrito.length ? "Tu carrito está vacío." : "";
    err.textContent = falta;
    if (falta) return;
    const lineas = carrito.map((i) => `• ${i.cant} × ${C[i.id].n}${i.v || i.color ? " (" + [i.v, i.color].filter(Boolean).join(", ") + ")" : ""} — ${dinero(i.precio * i.cant)}\n${location.origin}${paginaDe(i.id)}`);
    let entrega = d.entrega;
    if (d.entrega === "Delivery en Barinas" && d.zona) entrega += " · " + d.zona;
    if (d.entrega === "Envío nacional") entrega += ` · ${d.agencia}${d.ciudad ? " · " + d.ciudad : ""}${d.cedula ? " · C.I. " + d.cedula : ""}`;
    const texto = ["¡Hola, Tecnoding! 👋 Quiero hacer este pedido:", "", ...lineas, "", `Total: ${dinero(total())}`, `Entrega: ${entrega}`, `Pago: ${d.pago}`, `Nombre: ${d.nombre.trim()}`]
      .concat(d.nota ? [`Nota: ${d.nota}`] : []).join("\n");
    window.open(`https://wa.me/${window.WHATSAPP}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    avisar("¡Ding! Te abrimos WhatsApp con tu pedido");
  });
  pintarCarrito();
  // otra pestaña cambió el carrito: esta se pone igual
  addEventListener("storage", (ev) => { if (ev.key === "tecnoding-carrito") { carrito = leerCarrito().filter((i) => i && C[i.id] && i.cant > 0); pintarCarrito(); } });

  /* ---------- Inventario de Crecea: lo agotado sale de la web y lo nuevo entra solo (nunca llegan cantidades) ---------- */
  const servidor = (window.EXISTENCIAS || "").replace(/\/existencias$/, "");
  const deSeccion = (g) => Object.keys(C).filter((id) => C[id].g === g && !agotados.has(id) && !C[id].sinFoto);
  const tieneSeccion = (g) => !!g && !!$(`.rail-item[href="/categoria/${g}/"], .site-foot a[href="/categoria/${g}/"], footer a[href="/categoria/${g}/"]`);
  const gridNuevos = $(".nuevos-grid"), listaNuevos = gridNuevos ? [...gridNuevos.children] : [];

  // Ficha de un producto que solo está en Crecea: su foto, su nombre y su precio
  function fichaNueva(id) {
    const p = C[id], n = limpio(p.n), t = document.createElement("article");
    const pregunta = `https://wa.me/${window.WHATSAPP}?text=${encodeURIComponent(`¡Hola, Tecnoding! 👋 Quiero saber el precio de ${p.n}.`)}`;
    t.className = "tile is-foto";
    t.id = "p-" + id;
    t.dataset.id = id;
    t.innerHTML = `<div class="tile-stage"><img src="${fotoDe(id)}" alt="${n}" decoding="async"></div>
      <div class="tile-info"><h3 class="tile-name">${n}</h3><div class="tile-buy">${p.p == null
        ? `<a class="btn btn-primary tile-pide" href="${pregunta}" target="_blank" rel="noopener">Consultar precio</a>`
        : `<span class="price">${dinero(p.p)}</span><button class="add" type="button" data-add="${id}" aria-label="Agregar ${n} al carrito"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`}</div></div>`;
    return t;
  }
  function pintarNuevos() {
    for (const id of Object.keys(C).filter((i) => C[i].nuevo)) {
      const vieja = document.getElementById("p-" + id), huella = [C[id].n, C[id].p, C[id].g].join();
      if (vieja && vieja.dataset.huella === huella) continue;
      const ficha = fichaNueva(id);
      ficha.dataset.huella = huella;
      if (vieja) vieja.remove();
      let sitio = C[id].g && $(`.cat[id="${C[id].g}"] .mosaic`);
      // sin sección propia en la web, va en la portada
      if (!sitio && !tieneSeccion(C[id].g) && $("#secciones")) {
        if (!$("#mas-productos")) $("#secciones").insertAdjacentHTML("afterend", '<section class="cat is-open" id="mas-productos" aria-labelledby="mas-t"><div class="wrap"><header class="cat-head"><h2 class="cat-title" id="mas-t">Más productos</h2></header><div class="mosaic"></div></div></section>');
        sitio = $("#mas-productos .mosaic");
      }
      if (sitio) sitio.append(ficha);
    }
  }
  function pintarInventario() {
    pintarNuevos();
    $$(".tile").forEach((t) => { t.hidden = agotados.has(t.dataset.id) || !!C[t.dataset.id]?.sinFoto; });
    $$("#mas-productos, .pdp-rel").forEach((s) => { s.hidden = !$(".tile:not([hidden])", s); });
    if (gridNuevos) {
      const van = listaNuevos.filter((f) => !agotados.has($("[data-add]", f).dataset.add));
      if (van.length !== gridNuevos.children.length || van.some((f, i) => f !== gridNuevos.children[i])) gridNuevos.replaceChildren(...van);
      gridNuevos.closest("section").hidden = !van.length;
    }
    // secciones: cuántos productos tienen y, si se quedan sin ninguno, no se enseñan
    $$('.rail-item, .sec-card, footer a[href^="/categoria/"]').forEach((a) => {
      const ids = deSeccion(a.getAttribute("href").split("/")[2]);
      (a.closest("li") || a).hidden = !ids.length;
      if (!a.matches(".sec-card") || !ids.length) return;
      $("small", a).textContent = ids.length + (ids.length === 1 ? " producto" : " productos");
      const img = $("img", a), suya = (img.dataset.id ||= img.getAttribute("src").split("/").pop().replace(".webp", ""));
      const src = fotoDe(ids.includes(suya) ? suya : ids[0]);
      if (img.getAttribute("src") !== src) img.src = src;
    });
    const seccion = $(".vista-cat .cat[id]");
    if (seccion && $(".mosaic", seccion)) {
      const vacia = !$(".tile:not([hidden])", seccion), nota = $(".cat-vacia", seccion);
      if (vacia && !nota) $(".mosaic", seccion).insertAdjacentHTML("beforebegin", '<p class="cat-intro cat-vacia">Por ahora no tenemos productos en esta sección. Elige otra o escríbenos por WhatsApp.</p>');
      if (!vacia && nota) nota.remove();
    }
    window.AGOTADOS = agotados;
    dispatchEvent(new Event("inventario")); // el carrusel se queda solo con lo que hay
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }
  function cuadrarCarrito() {
    const antes = JSON.stringify(carrito), fuera = carrito.filter((i) => agotados.has(i.id) || precioDe(C[i.id], i.v) == null);
    carrito = carrito.filter((i) => !fuera.includes(i)).map((i) => ({ ...i, precio: precioDe(C[i.id], i.v) }));
    if (JSON.stringify(carrito) === antes) return;
    guardar();
    pintarCarrito();
    if (!fuera.length) return;
    const nombres = [...new Set(fuera.map((i) => C[i.id].n))];
    avisar(nombres.join(", ") + (nombres.length > 1 ? " se agotaron y salieron" : " se agotó y salió") + " de tu carrito");
  }
  function ponerExistencias(productos, reciente) {
    const hay = new Set(productos.filter((x) => x.hay).map((x) => x.id));
    // con varias fichas basta con que quede de una; si borraron la ficha en Crecea, tampoco hay
    agotados = new Set(Object.keys(C).filter((id) => C[id].k.length && !C[id].k.some((k) => hay.has(k))));
    pintarInventario();
    cuadrarCarrito();
    if (!$("#search-res").hidden) buscar();
    // la página de un producto que ya no hay lleva a su sección
    if (reciente && sheet && agotados.has(sheet.dataset.id)) location.replace(deSeccion(C[sheet.dataset.id].g).length ? `/categoria/${C[sheet.dataset.id].g}/` : "/");
  }
  // Lo que está en Crecea y no tiene página en la web entra cuando su foto carga de verdad
  async function traerNuevos(productos) {
    const conocidas = new Set(Object.values(C).filter((p) => !p.nuevo).flatMap((p) => p.k));
    const van = productos.filter((x) => x.hay && !conocidas.has(x.id) && /^[\w-]{3,100}$/.test(x.id) && x.nombre);
    const listos = await Promise.all(van.map((x) => new Promise((ok) => {
      const img = new Image(), ya = C[x.id];
      setTimeout(() => ok(!!ya), 6000); // una foto lenta no frena a las demás: entra en la próxima lectura
      img.onload = () => ok(true);
      img.onerror = () => { if (ya) ya.sinFoto = true; ok(false); };
      img.src = servidor + "/foto/" + x.id;
    })));
    van.forEach((x, i) => { if (listos[i]) C[x.id] = deCrecea(x); });
    try { localStorage.setItem("tecnoding-nuevos", JSON.stringify(van.filter((x, i) => listos[i]).map(({ id, nombre, seccion, precio }) => ({ id, nombre, seccion, precio })))); } catch (e) { /* sin almacenamiento */ }
  }
  let mirado = 0;
  async function verExistencias() {
    if (!window.EXISTENCIAS || Date.now() - mirado < 6e4) return;
    mirado = Date.now();
    try {
      const r = await fetch(window.EXISTENCIAS), d = r.ok && (await r.json());
      if (!d || !Array.isArray(d.productos) || !d.productos.some((x) => x.hay)) return; // sin respuesta útil, la web sigue como estaba
      ponerExistencias(d.productos, true);
      try { localStorage.setItem("tecnoding-existencias", JSON.stringify({ en: Date.now(), productos: d.productos.map(({ id, hay }) => ({ id, hay })) })); } catch (e) { /* sin almacenamiento */ }
      await traerNuevos(d.productos);
      ponerExistencias(d.productos, true);
    } catch (e) { /* sin conexión: sigue como estaba */ }
  }
  // al cambiar de página se aplica enseguida lo último leído, mientras llega lo nuevo
  try { const g = JSON.parse(localStorage.getItem("tecnoding-existencias")); if (g && Date.now() - g.en < 6e5) ponerExistencias(g.productos); } catch (e) { /* sin almacenamiento */ }
  verExistencias();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) verExistencias(); });
  setInterval(() => { if (!document.hidden) verExistencias(); }, 12e4);

  /* ---------- Buscador de la barra ---------- */
  const norm = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const entrada = $("#search-input"), caja = $("#search-res");
  const indice = () => Object.entries(C).filter(([id, p]) => !agotados.has(id) && !p.sinFoto).map(([id, p]) => ({ id, p, t: norm([p.n, p.c, ...p.s, ...p.col.map((x) => x[0])].join(" ")) }));
  function buscar() {
    const q = norm(entrada.value.trim());
    if (!q) { caja.hidden = true; return; }
    const pal = q.split(/\s+/);
    const res = indice().filter((x) => pal.every((w) => x.t.includes(w))).slice(0, 8);
    caja.innerHTML = res.length ? res.map(({ id, p }) => `<a href="${paginaDe(id)}"><img src="${fotoDe(id)}" alt=""><span><b>${limpio(p.n)}</b><small>${p.c}</small></span><strong>${p.p == null ? "Consultar" : dinero(p.v.length ? Math.min(...p.v.map((v) => v[1])) : p.p)}</strong></a>`).join("") : "<p>No encontramos ese producto. Escríbenos por WhatsApp y te ayudamos.</p>";
    caja.hidden = false;
  }
  entrada.addEventListener("input", buscar);
  entrada.addEventListener("focus", buscar);
  $("#search").addEventListener("submit", (ev) => { ev.preventDefault(); const a = $("a", caja); if (a) location.href = a.getAttribute("href"); });
  caja.addEventListener("click", () => { caja.hidden = true; entrada.value = ""; });
  document.addEventListener("click", (ev) => { if (!ev.target.closest("#search")) caja.hidden = true; });

  /* ---------- Fichas con profundidad: se inclinan y la luz sigue al mouse ---------- */
  if (!quieto && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const con3d = ".tile, .sec-card, .nuevo, .pdp-stage";
    document.addEventListener("pointermove", (ev) => {
      const f = ev.target.closest(con3d);
      if (!f) return;
      const r = f.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      f.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
      f.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      f.style.setProperty("--px", (x * 2 - 1).toFixed(3));
      f.style.setProperty("--py", (y * 2 - 1).toFixed(3));
    }, { passive: true });
    document.addEventListener("pointerout", (ev) => {
      const f = ev.target.closest(con3d);
      if (f && !f.contains(ev.relatedTarget)) { f.style.setProperty("--px", 0); f.style.setProperty("--py", 0); }
    });
  }

  /* ---------- Entradas suaves al hacer scroll ---------- */
  function animarScroll() {
    if (!conGsap() || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    const hay = (s) => !!$(s);
    if (hay(".rail-item")) gsap.from(".rail-item", { y: 24, opacity: 0, duration: 0.7, stagger: 0.04, ease: "power3.out", scrollTrigger: { trigger: ".rail", start: "top 88%", once: true } });
    $$(".cat-head").forEach((h) => gsap.from(h.children, { y: 28, opacity: 0, duration: 0.8, stagger: 0.08, ease: "power3.out", scrollTrigger: { trigger: h, start: "top 85%", once: true } }));
    if (hay(".tile")) ScrollTrigger.batch(".tile", { start: "top 92%", once: true,
      onEnter: (els) => gsap.fromTo(els, { y: 36, opacity: 0, transition: "none" }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.06, ease: "power3.out", clearProps: "transform,opacity,transition" }) });
    if (hay(".nuevo")) gsap.from(".nuevo", { y: 60, opacity: 0, duration: 1, stagger: 0.1, ease: "power3.out", clearProps: "transform,opacity", scrollTrigger: { trigger: ".nuevos-grid", start: "top 82%", once: true } });
    if (hay(".close-prod")) gsap.from(".close-prod", { y: -50, opacity: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: ".close", start: "top 65%", once: true } });
    if (hay(".step-tile")) gsap.from(".step-tile", { scaleY: 0.4, transformOrigin: "50% 100%", opacity: 0, duration: 0.9, stagger: 0.12, ease: "expo.out", scrollTrigger: { trigger: ".steps", start: "top 80%", once: true } });
    if (hay(".close-copy")) gsap.from(".close-copy > *", { y: 24, opacity: 0, duration: 0.8, stagger: 0.08, ease: "power3.out", scrollTrigger: { trigger: ".close", start: "top 70%", once: true } });
  }
  if (window.gsap) animarScroll(); else addEventListener("load", animarScroll);
})();
