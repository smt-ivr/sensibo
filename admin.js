// דף ניהול: מציג את כל המזגנים בחשבון סנסיבו ואת כל ההגדרות שלהם, דרך /sensibo/api
const html = String.raw`<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>ניהול מזגני סנסיבו</title>
<style>
  :root { --bg:#f5f6f8; --card:#fff; --ink:#1d2430; --muted:#6b7380; --line:#e3e6eb; --ok:#1e8e3e; --bad:#c5221f; --accent:#1a5fb4; }
  * { box-sizing: border-box; }
  body { margin:0; font-family: system-ui, "Segoe UI", Arial, sans-serif; background:var(--bg); color:var(--ink); line-height:1.5; }
  header { background:var(--card); border-bottom:1px solid var(--line); padding:16px 20px; }
  h1 { margin:0 0 12px; font-size:20px; }
  form { display:flex; gap:8px; flex-wrap:wrap; }
  input { flex:1; min-width:220px; padding:8px 10px; border:1px solid var(--line); border-radius:6px; font:inherit; direction:ltr; }
  button { padding:8px 16px; border:0; border-radius:6px; background:var(--accent); color:#fff; font:inherit; cursor:pointer; }
  button.secondary { background:transparent; color:var(--accent); border:1px solid var(--line); }
  main { padding:20px; max-width:1100px; margin:0 auto; }
  #status { color:var(--muted); margin-bottom:12px; }
  #status.error { color:var(--bad); }
  .summary { margin-bottom:16px; font-weight:600; }
  .cards { display:grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap:16px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:16px; }
  .card h2 { margin:0 0 4px; font-size:18px; }
  .sub { color:var(--muted); font-size:13px; margin-bottom:12px; direction:ltr; text-align:right; }
  .pill { display:inline-block; padding:2px 10px; border-radius:999px; font-size:13px; font-weight:600; }
  .pill.ok { background:#e6f4ea; color:var(--ok); }
  .pill.bad { background:#fce8e6; color:var(--bad); }
  h3 { font-size:14px; margin:14px 0 6px; color:var(--muted); }
  table { width:100%; border-collapse:collapse; font-size:14px; }
  td { padding:4px 0; border-bottom:1px solid var(--line); vertical-align:top; }
  td:first-child { color:var(--muted); width:45%; }
  details { margin-top:12px; }
  summary { cursor:pointer; color:var(--accent); font-size:14px; }
  .num { display:inline-block; min-width:28px; padding:0 8px; margin-left:8px; border-radius:6px; background:var(--accent); color:#fff; text-align:center; font-size:15px; }
  .builder { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:16px; margin-bottom:16px; display:none; }
  .builder h2 { margin:0 0 8px; font-size:17px; }
  .builder input { flex:none; min-width:0; }
  .builder label { display:inline-flex; align-items:center; gap:6px; margin:4px 0 4px 16px; cursor:pointer; }
  .builder .hint { color:var(--muted); font-size:13px; margin:6px 0; }
  .builder pre { max-height:none; }
  .row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  pre { direction:ltr; text-align:left; background:#f0f2f5; padding:10px; border-radius:6px; overflow:auto; max-height:420px; font-size:12px; }
</style>
</head>
<body>
<header>
  <h1>ניהול מזגני סנסיבו</h1>
  <form id="f">
    <input id="key" type="password" placeholder="מפתח API של סנסיבו" autocomplete="off">
    <button type="submit">הצג</button>
    <button type="button" class="secondary" id="forget">שכח מפתח</button>
  </form>
</header>
<main>
  <div id="status">הזן מפתח API כדי לראות את המזגנים בחשבון.</div>
  <div id="summary" class="summary"></div>
  <section id="builder" class="builder">
    <h2>בניית שלוחה בימות המשיח</h2>
    <div class="hint">סמן את המזגנים שהשלוחה תשלוט בהם. כל פקודה תישלח לכולם יחד, פעמיים. העתק את הקוד לקובץ ext.ini של השלוחה.</div>
    <div id="picks"></div>
    <pre id="extcode"></pre>
    <div class="row"><button type="button" id="copy">העתק קוד</button><span id="copied" class="hint"></span></div>
  </section>
  <div id="cards" class="cards"></div>
</main>
<script>
(function () {
  var STORE = 'sensiboApiKey';
  var keyInput = document.getElementById('key');
  var statusEl = document.getElementById('status');
  var summaryEl = document.getElementById('summary');
  var cardsEl = document.getElementById('cards');

  var LABELS = {
    on: 'פועל', mode: 'מצב', targetTemperature: 'טמפרטורה רצויה', temperatureUnit: 'יחידת טמפרטורה',
    fanLevel: 'מהירות מאוורר', swing: 'תריסים אנכיים', horizontalSwing: 'תריסים אופקיים', light: 'נורית',
    temperature: 'טמפרטורה', humidity: 'לחות', feelsLike: 'מרגיש כמו', rssi: 'עוצמת WiFi', time: 'זמן מדידה',
    pm25: 'חלקיקים PM2.5', co2: 'CO2', tvoc: 'TVOC', motion: 'תנועה'
  };
  var VALUES = {
    cool: 'קירור', heat: 'חימום', fan: 'אוורור', dry: 'ייבוש', auto: 'אוטומט',
    low: 'נמוך', medium: 'בינוני', high: 'גבוה', quiet: 'שקט', strong: 'חזק', medium_high: 'בינוני-גבוה', medium_low: 'בינוני-נמוך',
    stopped: 'עצורים', rangeFull: 'זזים', fixedTop: 'למעלה', fixedMiddleTop: 'אמצע למעלה', fixedMiddle: 'באמצע',
    fixedMiddleBottom: 'אמצע למטה', fixedBottom: 'למטה', 'true': 'כן', 'false': 'לא', on: 'דולק', off: 'כבוי'
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(v) {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)) return new Date(v).toLocaleString('he-IL');
    if (typeof v === 'object') {
      if (v.time) return fmt(v.time);
      return JSON.stringify(v);
    }
    var t = VALUES[String(v)];
    return t ? t + ' (' + v + ')' : String(v);
  }
  function rows(obj, keys) {
    if (!obj) return '<div class="sub">אין נתונים</div>';
    var list = keys || Object.keys(obj);
    var out = '';
    list.forEach(function (k) {
      if (!(k in obj)) return;
      if (obj[k] && typeof obj[k] === 'object' && !obj[k].time) return;
      out += '<tr><td>' + esc(LABELS[k] || k) + '</td><td>' + esc(fmt(obj[k])) + '</td></tr>';
    });
    return out ? '<table>' + out + '</table>' : '<div class="sub">אין נתונים</div>';
  }

  function card(d, i) {
    var alive = d.connectionStatus && d.connectionStatus.isAlive;
    var room = (d.room && d.room.name) || 'ללא שם';
    var h = '<div class="card">';
    h += '<h2><span class="num" title="המספר לשימוש ב-device_index">' + (i + 1) + '</span>' + esc(room) + '</h2>';
    h += '<div class="sub">' + esc([d.productModel, d.id].filter(Boolean).join(' · ')) + '</div>';
    h += '<span class="pill ' + (alive ? 'ok' : 'bad') + '">' + (alive ? 'מחובר' : 'מנותק') + '</span>';
    if (d.connectionStatus && d.connectionStatus.lastSeen) {
      h += ' <span class="sub">נראה לאחרונה: ' + esc(fmt(d.connectionStatus.lastSeen)) + '</span>';
    }
    h += '<h3>מצב המזגן</h3>' + rows(d.acState);
    h += '<h3>מדידות</h3>' + rows(d.measurements);
    var info = {
      'דגם מזגן': d.remote && d.remote.ACModel,
      'שלט': d.remote && d.remote.window,
      'גרסת קושחה': d.firmwareVersion,
      'סוג קושחה': d.firmwareType,
      'כתובת MAC': d.macAddress,
      'רשת WiFi': d.connectionStatus && d.connectionStatus.ssid,
      'מצב חכם (Climate React)': d.smartMode ? (d.smartMode.enabled ? 'פעיל' : 'כבוי') : undefined,
      'טיימר': d.timer ? (d.timer.isEnabled ? 'פעיל' : 'כבוי') : undefined,
      'ניקוי מסנן נדרש': d.filtersCleaning ? (d.filtersCleaning.shouldCleanFilters ? 'כן' : 'לא') : undefined,
      'בעלים': d.isOwner === undefined ? undefined : (d.isOwner ? 'כן' : 'לא (שותף)'),
      'אזור זמן': d.location && d.location.timezone
    };
    var infoRows = '';
    Object.keys(info).forEach(function (k) {
      if (info[k] === undefined || info[k] === null) return;
      infoRows += '<tr><td>' + esc(k) + '</td><td>' + esc(fmt(info[k])) + '</td></tr>';
    });
    if (infoRows) h += '<h3>פרטי מכשיר</h3><table>' + infoRows + '</table>';
    h += '<details data-id="' + esc(d.id) + '"><summary>20 הפקודות האחרונות</summary><div class="hist">טוען…</div></details>';
    h += '<details><summary>כל הנתונים הגולמיים מה-API</summary><pre>' + esc(JSON.stringify(d, null, 2)) + '</pre></details>';
    h += '</div>';
    return h;
  }

  function api(path) {
    return fetch('/sensibo/api' + path, { headers: { 'X-Sensibo-Key': keyInput.value.trim() } })
      .then(function (r) {
        return r.json().then(function (b) {
          if (!r.ok) throw new Error((b && b.error ? b.error : 'שגיאה') + ' (' + r.status + ')');
          return b;
        });
      });
  }

  function loadHistory(det) {
    if (det.dataset.loaded) return;
    det.dataset.loaded = '1';
    var box = det.querySelector('.hist');
    api('/devices/' + encodeURIComponent(det.dataset.id) + '/history').then(function (b) {
      if (!b.history.length) { box.textContent = 'אין היסטוריה'; return; }
      var t = '<table>';
      b.history.forEach(function (x) {
        var s = x.acState || {};
        var what = [s.on ? 'פועל' : 'כבוי', fmt(s.mode), s.targetTemperature, fmt(s.fanLevel)].join(' · ');
        var when = x.time ? fmt(x.time) : '';
        t += '<tr><td>' + esc(when) + '</td><td>' + esc(what) + ' — ' + esc(x.status || '') +
             (x.failureReason ? ' (' + esc(x.failureReason) + ')' : '') + '</td></tr>';
      });
      box.innerHTML = t + '</table>';
    }).catch(function (e) { box.textContent = e.message; delete det.dataset.loaded; });
  }

  var EXT_URL = location.origin + '/sensibo/yemot';
  function updateCode() {
    var nums = Array.prototype.map.call(document.querySelectorAll('#picks input:checked'), function (c) { return c.value; });
    var lines = ['type=api', 'api_link=' + EXT_URL, 'api_add_0=apiKey=' + keyInput.value.trim()];
    if (nums.length) lines.push('api_add_1=device_index=' + nums.join('-'));
    document.getElementById('extcode').textContent = nums.length ? lines.join('\n') : 'יש לסמן לפחות מזגן אחד';
    document.getElementById('copy').disabled = !nums.length;
    document.getElementById('copied').textContent = '';
  }
  function buildPicker(devs) {
    var picks = document.getElementById('picks');
    picks.innerHTML = devs.map(function (d, i) {
      var alive = d.connectionStatus && d.connectionStatus.isAlive;
      return '<label><input type="checkbox" value="' + (i + 1) + '"> ' + (i + 1) + ' · ' +
        esc((d.room && d.room.name) || d.id) + (alive ? '' : ' (מנותק)') + '</label>';
    }).join('');
    Array.prototype.forEach.call(picks.querySelectorAll('input'), function (c) { c.addEventListener('change', updateCode); });
    document.getElementById('builder').style.display = devs.length ? 'block' : 'none';
    updateCode();
  }
  document.getElementById('copy').addEventListener('click', function () {
    var text = document.getElementById('extcode').textContent;
    var done = function () { document.getElementById('copied').textContent = 'הועתק'; };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
  });

  function load() {
    var key = keyInput.value.trim();
    if (!key) return;
    localStorage.setItem(STORE, key);
    statusEl.className = '';
    statusEl.textContent = 'טוען…';
    summaryEl.textContent = '';
    cardsEl.innerHTML = '';
    api('/devices').then(function (b) {
      var devs = b.devices;
      statusEl.textContent = 'עודכן ב-' + new Date().toLocaleTimeString('he-IL');
      summaryEl.textContent = 'בחשבון זה ' + devs.length + ' מזגנים' +
        (devs.length ? ': ' + devs.map(function (d) { return (d.room && d.room.name) || d.id; }).join(', ') : '');
      cardsEl.innerHTML = devs.map(card).join('');
      buildPicker(devs);
      Array.prototype.forEach.call(cardsEl.querySelectorAll('details[data-id]'), function (det) {
        det.addEventListener('toggle', function () { if (det.open) loadHistory(det); });
      });
    }).catch(function (e) {
      statusEl.className = 'error';
      statusEl.textContent = e.message;
    });
  }

  document.getElementById('f').addEventListener('submit', function (e) { e.preventDefault(); load(); });
  document.getElementById('forget').addEventListener('click', function () {
    localStorage.removeItem(STORE); keyInput.value = ''; cardsEl.innerHTML = ''; summaryEl.textContent = '';
    document.getElementById('builder').style.display = 'none';
    statusEl.className = ''; statusEl.textContent = 'המפתח נמחק מהדפדפן.';
  });

  var saved = localStorage.getItem(STORE);
  if (saved) { keyInput.value = saved; load(); }
})();
</script>
</body>
</html>`;

export default function adminPage() {
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex'
    }
  });
}
