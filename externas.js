/* Reservas externas (fuera de Airbnb). Se guardan en externas.json del repositorio. */
(function () {
  var API = 'https://api.github.com/repos/briamatias9898-spec/calendario-departamentos/contents/externas.json';
  var base = JSON.parse(JSON.stringify(datos.deptos));
  var lista = null; // null = todavía no se pudo leer

  function llaveGuardada() { try { return localStorage.getItem('llave') || ''; } catch (e) { return ''; } }

  async function pedir(opciones, llave) {
    var cab = { Accept: 'application/vnd.github+json' };
    if (llave) cab.Authorization = 'Bearer ' + llave;
    var r = await fetch(API, Object.assign({ headers: cab, cache: 'no-store' }, opciones));
    if (!r.ok) { var e = new Error('HTTP ' + r.status); e.estado = r.status; throw e; }
    return r.json();
  }

  function mezclar() {
    datos.deptos = base.map(function (d) {
      var mias = (lista || []).filter(function (r) { return r.depto === d.id; })
        .map(function (r) { return { entrada: r.entrada, salida: r.salida, tipo: 'reserva', externa: true }; });
      var todas = d.reservas.concat(mias).sort(function (a, b) {
        // las reservas van antes que los bloqueos, para que se vean encima
        return (a.tipo === 'bloqueo') - (b.tipo === 'bloqueo') || a.entrada.localeCompare(b.entrada);
      });
      return Object.assign({}, d, { reservas: todas });
    });
    pintar();
    pintarExternas();
  }

  async function leer() {
    try {
      var llave = llaveGuardada();
      try {
        lista = JSON.parse(atob((await pedir({}, llave)).content.replace(/\s/g, '')));
      } catch (e) {
        var r = await fetch('externas.json', { cache: 'no-store' });
        if (!r.ok) throw e;
        lista = await r.json();
      }
      $('aviso-ext').textContent = '';
    } catch (e) {
      $('aviso-ext').textContent = 'No se pudieron leer las reservas externas: el calendario puede estar incompleto.';
    }
    mezclar();
  }

  // Lee la versión más reciente, la cambia y la guarda
  async function guardar(cambiar, llave) {
    for (var intento = 0; ; intento++) {
      var actual = await pedir({}, llave);
      var nueva = cambiar(JSON.parse(atob(actual.content.replace(/\s/g, ''))));
      try {
        await pedir({ method: 'PUT', body: JSON.stringify({ message: 'Actualizar reservas externas', sha: actual.sha, content: btoa(JSON.stringify(nueva, null, 1) + '\n') }) }, llave);
        lista = nueva;
        return;
      } catch (e) {
        if (e.estado !== 409 || intento) throw e;
      }
    }
  }

  function explicar(e) {
    if (e.message === 'choque') return 'Ya hay una reserva en esas fechas para ese departamento.';
    if (e.estado === 401) return 'La llave no es válida o ya venció.';
    if (e.estado === 403 || e.estado === 404) return 'La llave no tiene permiso para guardar en este repositorio.';
    return 'No se guardó. Revisa tu conexión e intenta de nuevo.';
  }

  function choca(a, b) { return a.entrada < b.salida && a.salida > b.entrada; }

  function pintarExternas() {
    var caja = $('lista-ext'); caja.textContent = '';
    (lista || []).filter(function (r) { return r.salida >= datos.hoy; })
      .sort(function (a, b) { return a.entrada.localeCompare(b.entrada); })
      .forEach(function (r) {
        var d = base.filter(function (x) { return x.id === r.depto; })[0];
        var fila = crear('div', '', 'fila-ext');
        fila.appendChild(crear('span', (d ? d.nombre : 'Departamento ' + r.depto) + ': ' + bonita(r.entrada) + ' → ' + bonita(r.salida)));
        var quitar = crear('button', 'Eliminar'); quitar.type = 'button';
        quitar.onclick = async function () {
          var llave = llaveGuardada() || $('llave').value.trim();
          if (!llave) { abrir(); $('msg-ext').textContent = 'Para eliminar, primero pega tu llave.'; return; }
          if (quitar.textContent === 'Eliminar') { quitar.textContent = '¿Seguro? Eliminar'; return; }
          quitar.disabled = true;
          try {
            await guardar(function (l) {
              return l.filter(function (x) { return !(x.depto === r.depto && x.entrada === r.entrada && x.salida === r.salida); });
            }, llave);
            mezclar();
          } catch (e) { quitar.disabled = false; $('msg-ext').textContent = explicar(e); abrir(); }
        };
        fila.appendChild(quitar); caja.appendChild(fila);
      });
    $('titulo-ext').hidden = !caja.childNodes.length;
  }

  function abrir() {
    $('form-ext').hidden = false;
    $('campo-llave').hidden = !!llaveGuardada();
  }

  base.forEach(function (d) {
    var o = crear('option', d.nombre); o.value = d.id; $('ext-depto').appendChild(o);
  });
  $('boton-ext').onclick = function () {
    if ($('form-ext').hidden) abrir(); else $('form-ext').hidden = true;
    $('msg-ext').textContent = '';
  };
  $('ext-entrada').onchange = function () {
    $('ext-salida').min = sumar($('ext-entrada').value || datos.hoy, 1);
  };
  $('form-ext').onsubmit = async function (ev) {
    ev.preventDefault();
    var nueva = { depto: $('ext-depto').value, entrada: $('ext-entrada').value, salida: $('ext-salida').value };
    var llave = llaveGuardada() || $('llave').value.trim();
    var msg = $('msg-ext');
    if (!nueva.depto || !nueva.entrada || !nueva.salida) { msg.textContent = 'Completa los tres datos.'; return; }
    if (nueva.salida <= nueva.entrada) { msg.textContent = 'El check out debe ser después del check in.'; return; }
    if (!llave) { msg.textContent = 'Pega tu llave para guardar.'; return; }
    var d = base.filter(function (x) { return x.id === nueva.depto; })[0];
    var airbnb = d.reservas.filter(function (r) { return r.tipo === 'reserva'; });
    $('ext-guardar').disabled = true; msg.textContent = 'Guardando…';
    try {
      await guardar(function (l) {
        var otras = l.filter(function (r) { return r.depto === nueva.depto; }).concat(airbnb);
        if (otras.some(function (r) { return choca(r, nueva); })) throw new Error('choque');
        return l.concat([nueva]);
      }, llave);
      try { localStorage.setItem('llave', llave); } catch (e) {}
      mezclar();
      $('llave').value = ''; $('ext-entrada').value = ''; $('ext-salida').value = ''; $('campo-llave').hidden = !!llaveGuardada();
      msg.textContent = 'Guardada ✓ Recuerda bloquear esas fechas en Airbnb.';
    } catch (e) {
      if (e.estado === 401) { try { localStorage.removeItem('llave'); } catch (x) {} $('campo-llave').hidden = false; }
      msg.textContent = explicar(e);
    }
    $('ext-guardar').disabled = false;
  };

  leer();
})();
