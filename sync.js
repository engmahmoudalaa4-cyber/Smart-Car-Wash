(() => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  const C = window.BRAND_CONFIG || {};
  if (!C.firebase?.databaseURL || !window.firebase) return; // من غير إعدادات: شغال محلي زي الأول
  firebase.initializeApp(C.firebase);
  const db = firebase.database(), auth = firebase.auth();
  const LISTS = ['orders', 'drivers', 'categories', 'shiftLogs'];
  let staff = false, ready = false, base = {}, refs = [];
  const busy = o => ({ id: o.id, date: o.date, timeSlot: o.timeSlot, locationType: o.locationType, status: o.status, driverId: o.driverId || '' });

  // كل سجل في مسار لوحده، عشان جهازين ما يمسحوش شغل بعض
  const flatten = s => {
    const f = {};
    LISTS.forEach(k => s[k].forEach(x => {
      x._t = x._t || Date.now();
      f[`data/${k}/${x.id}`] = JSON.stringify(x);
    }));
    f['data/settings'] = JSON.stringify(s.settings);
    const { adminPin, ...open } = s.settings;
    f['public/settings'] = JSON.stringify(open);
    s.categories.forEach(c => { f[`public/categories/${c.id}`] = JSON.stringify(c); });
    s.drivers.forEach(d => { f[`public/drivers/${d.id}`] = JSON.stringify({ id: d.id, name: '', _t: d._t }); });
    s.orders.forEach(o => { f[`public/busy/${o.id}`] = JSON.stringify(busy(o)); });
    return f;
  };
  const push = () => {
    if (!ready || !staff) return; // أوردر العميل بيتبعت من صندوق الإرسال تحت
    const now = flatten(appState), up = {};
    Object.keys(now).forEach(p => {
      if (now[p] !== base[p]) up[p] = now[p];
    });
    Object.keys(base).forEach(p => { if (!(p in now)) up[p] = null; });
    if (!Object.keys(up).length) return;
    Object.assign(base, up);
    db.ref().update(up).catch(() => showToast('المزامنة فشلت، راجع النت وقواعد Firebase.', 'error'));
  };

  const localSave = saveState;
  saveState = () => { localSave(); push(); };

  // سجل بايظ واحد ما يوقفش المزامنة كلها
  const list = o => Object.values(o || {}).flatMap(v => { try { return [JSON.parse(v)]; } catch { return []; } });

  /* صندوق الإرسال: أوردر العميل يتحفظ لحد ما السيرفر يأكد استلامه */
  const BOX = 'cw_outbox_v1';
  const box = () => { try { return JSON.parse(localStorage.getItem(BOX)) || []; } catch { return []; } };
  const unbox = id => localStorage.setItem(BOX, JSON.stringify(box().filter(o => o.id !== id)));
  const status = (id, text) => { const el = document.getElementById('send-' + id); if (el) el.textContent = text; };
  const done = id => { unbox(id); status(id, '✅ الأوردر وصل للمغسلة'); };
  const send = o => db.ref().update({
    [`data/orders/${o.id}`]: JSON.stringify(o),
    [`public/busy/${o.id}`]: JSON.stringify(busy(o))
  }).then(() => done(o.id)).catch(async () => {
    const sent = await db.ref(`public/busy/${o.id}`).once('value').then(s => s.exists(), () => false);
    if (sent) return done(o.id); // كان وصل قبل كده
    status(o.id, '⚠️ الأوردر موصلش، ابعته على الواتساب');
    showToast('الأوردر موصلش للمغسلة، ابعته على الواتساب.', 'error');
  });
  const origSubmit = submitCustomerOrder;
  submitCustomerOrder = () => {
    const before = new Set(appState.orders.map(o => o.id));
    origSubmit();
    const o = appState.orders.find(x => !before.has(x.id));
    if (!o || staff) return;
    o._t = Date.now();
    localStorage.setItem(BOX, JSON.stringify([...box(), o]));
    const p = document.createElement('p');
    p.id = 'send-' + o.id;
    p.className = 'text-xs font-bold text-center mt-3';
    p.textContent = '⏳ جاري إرسال الأوردر... متقفلش الصفحة';
    document.getElementById('send-' + o.id)?.remove();
    [...document.querySelectorAll('a[href^="https://wa.me/"]')].pop()?.parentElement.after(p);
    send(o);
  };

  /* تنبيه فريق العمل بالأوردرات الجديدة */
  const SEEN = 'cw_seen_v1';
  let audio, unread = 0;
  const title = document.title;
  const unlock = () => { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); };
  document.addEventListener('click', () => { unlock(); unread = 0; document.title = title; });
  const beep = () => {
    if (!audio) return;
    [0, 0.3, 0.6].forEach(t => {
      const osc = audio.createOscillator();
      osc.frequency.value = 880;
      osc.connect(audio.destination);
      osc.start(audio.currentTime + t);
      osc.stop(audio.currentTime + t + 0.2);
    });
  };
  const notify = orders => {
    let seen;
    try { seen = JSON.parse(localStorage.getItem(SEEN)); } catch {}
    localStorage.setItem(SEEN, JSON.stringify(orders.map(o => o.id)));
    if (!seen) return; // أول مرة على الجهاز: من غير تنبيهات قديمة
    const fresh = orders.filter(o => o.status === 'pending' && !seen.includes(o.id));
    if (!fresh.length) return;
    unread += fresh.length;
    document.title = `(${unread}) أوردر جديد | ${title}`;
    const o = fresh[0];
    const text = fresh.length > 1 ? `${fresh.length} أوردرات جديدة` : `أوردر جديد: ${o.customerName} - ${o.date} ${o.timeSlot}`;
    showToast(text, 'success');
    beep();
    navigator.vibrate?.([200, 100, 200]);
    if (window.Notification?.permission === 'granted')
      navigator.serviceWorker?.ready.then(r => r.showNotification(C.name, { body: text, icon: 'icon-192.png', tag: o.id }));
  };
  const bell = document.createElement('button');
  bell.textContent = '🔔 فعّل تنبيهات الأوردرات';
  bell.className = 'fixed bottom-4 left-4 z-50 px-4 py-3 rounded-xl bg-amber-500 text-black font-bold text-xs shadow-lg hidden';
  bell.onclick = async () => {
    unlock();
    if (window.Notification) await Notification.requestPermission();
    beep();
    bell.classList.add('hidden');
  };
  document.body.append(bell);
  const redraw = () => {
    const shown = id => !document.getElementById(id).classList.contains('hidden');
    if (shown('portal-admin')) renderAdminPortal();
    else if (shown('portal-driver')) renderDriverPortal();
    else { renderCustomerCategories(); renderDaysAndSlots(); updateSummary(); }
  };
  // لوحة المدير ما تفتحش غير على جهاز مربوط بالمزامنة
  const origVerify = verifyAdminPin;
  verifyAdminPin = () => {
    if (staff) return origVerify();
    showToast('اربط الجهاز الأول، وبعدين ادخل رمز المدير.', 'error');
    linkDevice();
  };
  const apply = v => {
    const byNew = (a, b) => String(b.createdAt || b._t).localeCompare(String(a.createdAt || a._t));
    const byOld = (a, b) => (a._t || 0) - (b._t || 0);
    appState = {
      settings: { ...appState.settings, ...JSON.parse(v.settings || '{}') },
      categories: list(v.categories).sort(byOld),
      drivers: list(v.drivers).sort(byOld),
      orders: [...list(staff ? v.orders : v.busy),
        ...(staff ? [] : box().filter(o => !v.busy?.[o.id]).map(busy))].sort(byNew),
      shiftLogs: list(v.shiftLogs).sort((a, b) => b._t - a._t)
    };
    base = flatten(appState);
    localSave();
    if (staff) notify(appState.orders);
    redraw();
  };

  auth.onAuthStateChanged(user => {
    refs.forEach(r => r.off());
    staff = !!user; ready = false; base = {};
    bell.classList.toggle('hidden', !staff);
        let badge = document.getElementById('link-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'link-badge';
      badge.textContent = '🟢 الجهاز مربوط';
      badge.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:50;background:#059669;color:#fff;padding:8px 12px;border-radius:12px;font-size:12px';
      document.body.append(badge);
    }
    badge.hidden = !staff;
    if (!staff) box().forEach(send); // إعادة إرسال أي أوردر متعلق
    const ref = db.ref(staff ? 'data' : 'public');
    refs = [ref];
    ref.on('value', snap => {
      const first = !ready;
      ready = true;
      if (snap.exists() && snap.val().settings) return apply(snap.val());
      if (staff && first) { // أول جهاز يرفع البيانات، من غير الأوردر التجريبي
        appState.orders = appState.orders.filter(o => o.id !== 'ORD-1001');
        saveState();
      }
    }, () => showToast('مفيش صلاحية للمزامنة، راجع قواعد Firebase.', 'error'));
  });

  window.linkDevice = () => openModal(`<div class="space-y-3 text-center">
    <h3 class="font-extrabold">ربط جهاز فريق العمل</h3>
    <input id="sync-pass" type="password" placeholder="باسورد المزامنة" class="w-full px-3 py-2 rounded-xl border bg-transparent">
    <button onclick="doLink()" class="px-4 py-2 rounded-xl bg-amber-500 text-navy-950 font-bold text-xs">ربط</button></div>`);
  window.doLink = () => auth.signInWithEmailAndPassword(C.staffEmail, document.getElementById('sync-pass').value)
    .then(() => { closeModal(); showToast('الجهاز اتربط.', 'success'); })
    .catch(() => showToast('الباسورد أو الإعدادات غلط.', 'error'));
  const origStaff = openStaffAccessModal;
  openStaffAccessModal = () => {
    origStaff();
    if (staff) return;
    const b = document.createElement('button');
    b.textContent = 'ربط الجهاز ده بالمزامنة';
    b.className = 'block mx-auto text-xs font-bold underline';
    b.onclick = linkDevice;
    document.querySelector('.fa-shield-halved').closest('.space-y-5').append(b);
  };
})();
