/* VELOR shared store — products, orders, settings.
   Demo build: everything lives in this browser's localStorage.
   For a real shop, swap load()/save() for a backend (e.g. Supabase) — nothing else changes. */
(function(){
  const SIZES = ['S','M','L','XL'];

  const DEFAULT_PRODUCTS = [
    {id:"siren", name:"Siren Hoodie", price:1200, tag:"Drop 01", type:"hoodie", visible:true,
     note:"Black heavyweight hoodie. The siren emblem across the back, the medusa mark over the heart, the thorn and the horned V on the sleeves.",
     photos:["assets/hoodie-front.jpg","assets/hoodie-back.jpg"],
     front:[], back:[], stock:{S:10,M:15,L:15,XL:10}},
  ];
  const CATALOG_VERSION = 2;   // bump when the default line-up changes, so old browsers pick it up

  const DEFAULT_SIZES = [
    {size:"S",  chest:"60", length:"68", sleeve:"58", height:"160–170"},
    {size:"M",  chest:"63", length:"70", sleeve:"60", height:"168–178"},
    {size:"L",  chest:"66", length:"72", sleeve:"62", height:"175–185"},
    {size:"XL", chest:"69", length:"74", sleeve:"64", height:"182–192"},
  ];

  const DEFAULT_SETTINGS = {
    whatsapp:"", instagram:"ve1_or", tiktok:"ve1or.eg", shipping:70, adminPin:"1666",
    heroLeft:"VELOR / EST. 2025", heroRight:"Drop 01 — Live", googleClientId:"",
    profilesOn:false, payCod:true, payInstapayOn:false, payWalletOn:false, payBankOn:false, payInstapay:"", payInstapayLink:"", payWalletName:"Vodafone Cash", payWallet:"", payBankName:"", payBankHolder:"", payIban:""
  };

  const STATUSES = ['new','confirmed','shipped','delivered','cancelled'];

  const K = {p:'velor.products', o:'velor.orders', s:'velor.settings', seeded:'velor.seeded', cat:'velor.catalog', c:'velor.customers', me:'velor.me'};
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch(e){ return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ return false; } };
  const clone = o => JSON.parse(JSON.stringify(o));

  /* demo orders so the dashboard has something to show (flagged demo:true) */
  function demoOrders(products){
    const names = ["Youssef A.","Mariam K.","Omar H.","Nour E.","Karim S.","Salma R.","Ahmed M.","Farida T.","Ali Z.","Habiba N.","Mostafa G.","Laila F.","Hassan B.","Jana W.","Ziad O.","Malak Y.","Seif D.","Rana I."];
    const cities = ["Cairo","Giza","Alexandria","Mansoura","New Cairo","Sheikh Zayed","Tanta","Port Said"];
    let seed = 7; const rnd = () => (seed = (seed*9301+49297)%233280)/233280;
    const now = Date.now(), day = 864e5, out = [];
    for(let i=0;i<34;i++){
      const ago = Math.floor(Math.pow(rnd(),1.4)*28);
      const ts = now - ago*day - Math.floor(rnd()*day*.8);
      const n = 1 + (rnd()<.3?1:0);
      const items = [];
      for(let j=0;j<n;j++){ const p = products[Math.floor(rnd()*products.length)]; items.push({id:p.id, name:p.name, size:SIZES[Math.floor(rnd()*4)], qty:1+(rnd()<.15?1:0), price:p.price}); }
      const status = ago>9 ? (rnd()<.1?'cancelled':'delivered') : ago>4 ? (rnd()<.5?'shipped':'delivered') : ago>1 ? (rnd()<.6?'confirmed':'shipped') : 'new';
      out.push({id:'', ts, name:names[Math.floor(rnd()*names.length)], phone:'01'+Math.floor(1e8+rnd()*9e8), city:cities[Math.floor(rnd()*cities.length)], address:'Street '+(1+Math.floor(rnd()*90))+', building '+(1+Math.floor(rnd()*30)), items, shipping:70, status, demo:true, note:'', payment:{method:'cod', status:'cod'}});
    }
    out.sort((a,b)=>a.ts-b.ts).forEach((o,i)=>o.id='VL-'+String(1001+i));
    return out.reverse();
  }

  const Store = {
    SIZES, STATUSES,
    products(){ return read(K.p, null) || clone(DEFAULT_PRODUCTS); },
    saveProducts(p){ return write(K.p, p); },
    /* discount: on when the toggle is on and the sale price is below the real price */
    onSale(p){ return !!(p.saleOn && +p.salePrice > 0 && +p.salePrice < +p.price); },
    price(p){ return this.onSale(p) ? +p.salePrice : +p.price; },
    salePercent(p){ return this.onSale(p) ? Math.round((1 - p.salePrice / p.price) * 100) : 0; },
    /* all of a product's photos, in order (the first is the cover). Older products stored {front, back}. */
    photos(p){
      if(Array.isArray(p.photos)) return p.photos.filter(Boolean);
      return p.images ? [p.images.front, p.images.back].filter(Boolean) : [];
    },
    photo(p, side){ const a = this.photos(p); return (side === 'back' ? a[1] : a[0]) || null; },
    hasPhoto(p){ return this.photos(p).length > 0; },
    /* what to show for a side: a real photo if there is one, else the drawn placeholder */
    visual(p, side){
      const a = this.photos(p), src = side === 'back' ? a[1] : a[0];
      if(src) return `<img class="photo-img" src="${src}" alt="${String(p.name||'').replace(/[<>"&]/g,'')} — photo ${side==='back'?2:1}" loading="lazy" decoding="async">`;
      return garment(p, side);
    },
    /* shrink an uploaded image so it fits in browser storage */
    compressImage(file, max=1000, quality=.78){
      return new Promise((res, rej) => {
        const url = URL.createObjectURL(file), img = new Image();
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
          const x = c.getContext('2d'); x.fillStyle = '#0E0D10'; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height);
          URL.revokeObjectURL(url);
          let out = c.toDataURL('image/webp', quality);
          if(!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', quality);
          res(out);
        };
        img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('not an image')); };
        img.src = url;
      });
    },
    settings(){ const s = Object.assign(clone(DEFAULT_SETTINGS), read(K.s, {})); delete s.marquee; if(!Array.isArray(s.sizeChart) || !s.sizeChart.length) s.sizeChart = clone(DEFAULT_SIZES); return s; },
    saveSettings(s){ write(K.s, s); },
    orders(){
      return read(K.o, []);   // new browsers start with no orders (old sample orders can be removed in Settings)
    },
    saveOrders(o){ write(K.o, o); },
    addOrder(order){
      const all = this.orders();
      const max = all.reduce((m,o)=>Math.max(m, +o.id.replace(/\D/g,'')||0), 1000);
      order.id = 'VL-' + (max+1); order.ts = Date.now(); order.status = 'new';
      const m = (order.payment && order.payment.method) || 'cod';
      order.payment = {method:m, status: m === 'cod' ? 'cod' : 'awaiting'};
      all.unshift(order); this.saveOrders(all);
      this.adjustStock(order.items, -1);
      this.upsertCustomer({id:order.customerId, name:order.name, phone:order.phone, city:order.city, address:order.address, source:'order'});   // every checkout feeds the Customers CRM
      return order;
    },
    /* sign -1 takes pieces out of stock, +1 puts them back (e.g. cancelled order) */
    adjustStock(items, sign){
      const ps = this.products();
      items.forEach(it => { const p = ps.find(x=>x.id===it.id); if(p && p.stock) p.stock[it.size] = Math.max(0,(+p.stock[it.size]||0) + sign*it.qty); });
      this.saveProducts(ps);
    },
    /* change status and keep stock in step: cancelling returns pieces, un-cancelling takes them again */
    setStatus(id, status, note){
      const all = this.orders(), o = all.find(x=>x.id===id); if(!o) return null;
      const was = o.status;
      if(was !== 'cancelled' && status === 'cancelled') this.adjustStock(o.items, +1);
      if(was === 'cancelled' && status !== 'cancelled') this.adjustStock(o.items, -1);
      o.status = status; if(note !== undefined) o.note = note;
      this.saveOrders(all); return o;
    },
    nextStatus(s){ return {new:'confirmed', confirmed:'shipped', shipped:'delivered'}[s] || null; },
    /* payment methods the store currently offers (from Settings) */
    payMethods(st){
      st = st || this.settings(); const m = [];
      if(st.payCod !== false) m.push({id:'cod', label:'Cash on delivery', short:'Cash', sub:'Pay the courier when your order arrives'});
      if(st.payInstapayOn !== false) m.push({id:'instapay', label:'InstaPay', short:'InstaPay', sub:'Transfer now and send us the screenshot', ready:!!(st.payInstapay || st.payInstapayLink)});
      if(st.payWalletOn !== false) m.push({id:'wallet', label:st.payWalletName || 'Vodafone Cash', short:'Wallet', sub:'Transfer from your wallet and send us the screenshot', ready:!!st.payWallet});
      if(st.payBankOn !== false && st.payIban) m.push({id:'bank', label:'Bank transfer', short:'Bank', sub:'Transfer and send us the screenshot', ready:true});
      if(!m.length) m.push({id:'cod', label:'Cash on delivery', short:'Cash', sub:'Pay the courier when your order arrives'});   // never leave customers with no way to pay
      return m;
    },
    payLabel(o){ const m = (o.payment||{}).method || 'cod'; return {cod:'Cash on delivery', instapay:'InstaPay', wallet:this.settings().payWalletName || 'Wallet', bank:'Bank transfer'}[m] || m; },
    setPaid(id, paid){ const all = this.orders(), o = all.find(x=>x.id===id); if(!o) return; o.payment = Object.assign({method:'cod'}, o.payment, {status: paid ? 'paid' : 'awaiting'}); this.saveOrders(all); },
    /* ===== Customers / leads (CRM) ===== */
    normPhone(p){ p = String(p||'').replace(/\D/g,''); if(/^20?1\d{9}$/.test(p)) p = '0' + p.slice(-10); return p; },
    customers(){ return read(K.c, []); },
    /* find an existing profile by social account, phone or email */
    findCustomer(q){
      const phone = this.normPhone(q.phone), email = String(q.email||'').trim().toLowerCase();
      return this.customers().find(x => (q.provider && q.pid && x.providers && x.providers[q.provider] === q.pid) || (phone && x.phone === phone) || (email && x.email === email)) || null;
    },
    saveCustomers(c){ return write(K.c, c); },
    /* add or update one person, matched by phone or email */
    upsertCustomer(d){
      const all = this.customers(), phone = this.normPhone(d.phone), email = String(d.email||'').trim().toLowerCase(), now = Date.now();
      let c = all.find(x => (d.id && x.id === d.id) || (d.provider && d.pid && x.providers && x.providers[d.provider] === d.pid) || (phone && x.phone === phone) || (email && x.email === email));
      if(!c){ c = {id:'C' + now.toString(36) + Math.random().toString(36).slice(2,5), created:now, stage:'lead', notes:'', source:d.source||'signup'}; all.unshift(c); }
      Object.entries({name:d.name, phone, email, instagram:d.instagram === undefined ? undefined : String(d.instagram||'').replace(/^@/,'').trim(), city:d.city, address:d.address, newsletter:d.newsletter})
        .forEach(([k,v]) => { if(v !== undefined && v !== '' && v !== null) c[k] = typeof v === 'string' ? v.trim() : v; });
      if(['signup','google','instagram','tiktok'].includes(d.source) || (d.provider && d.provider !== 'phone')){ c.signedUp = c.signedUp || now; c.via = c.via || (d.provider === 'phone' ? 'signup' : d.provider || d.source); }
      if(d.provider && d.pid){ c.providers = Object.assign({}, c.providers, {[d.provider]: d.pid}); }
      c.lastSeen = now;
      this.saveCustomers(all); return c;
    },
    /* CRM view: saved people + anyone who ordered, with their order stats */
    crm(){
      const people = this.customers().map(c => Object.assign({}, c)), orders = this.orders();
      const byPhone = p => people.find(c => c.phone && c.phone === p);
      orders.forEach(o => {
        const ph = this.normPhone(o.phone); let c = byPhone(ph);
        if(!c){ c = {id:'O'+ph, name:o.name, phone:ph, city:o.city, address:o.address, created:o.ts, stage:'lead', source:'order', notes:'', demo:o.demo}; people.push(c); }
        if(!c.address && o.address) c.address = o.address;   // newest order first, so this is the latest address
        if(!c.city && o.city) c.city = o.city;
        c.orders = (c.orders||0) + 1;
        if(o.status !== 'cancelled') c.spent = (c.spent||0) + this.total(o);
        c.lastOrder = Math.max(c.lastOrder||0, o.ts); c.created = Math.min(c.created||o.ts, o.ts);
      });
      people.forEach(c => { c.orders = c.orders||0; c.spent = c.spent||0; c.stageAuto = c.stage === 'vip' ? 'vip' : c.spent > 0 ? 'customer' : 'lead'; });
      return people.sort((a,b) => (b.lastSeen||b.lastOrder||b.created) - (a.lastSeen||a.lastOrder||a.created));
    },
    setCustomer(id, patch, base){
      const all = this.customers(); let c = all.find(x => x.id === id);
      if(!c && base){ c = {id:'C'+Date.now().toString(36), created:base.created||Date.now(), name:base.name, phone:base.phone, city:base.city, source:base.source||'order', stage:'lead', notes:''}; all.unshift(c); }
      if(!c) return; Object.assign(c, patch); this.saveCustomers(all); return c;
    },
    me(){ return read(K.me, null); },
    /* how complete a profile is: which details are still missing */
    PROFILE_FIELDS: [['name','Name'],['phone','Phone'],['email','Email'],['city','City'],['address','Delivery address'],['instagram','Instagram']],
    completion(c){ c = c || {}; const missing = this.PROFILE_FIELDS.filter(([k]) => !String(c[k]||'').trim()); return {pct: Math.round((1 - missing.length / this.PROFILE_FIELDS.length) * 100), missing: missing.map(m => m[1])}; },
    setMe(m){ m ? write(K.me, m) : (()=>{ try{ localStorage.removeItem(K.me); }catch(e){} })(); },
    total(o){ return o.items.reduce((a,i)=>a+i.price*i.qty,0) + (o.shipping||0); },
    clearDemo(){ this.saveOrders(this.orders().filter(o=>!o.demo)); },
    resetAll(){ Object.values(K).forEach(k=>{ try{localStorage.removeItem(k)}catch(e){} }); },
    exportAll(){ return {products:this.products(), settings:this.settings(), orders:this.orders(), customers:this.customers(), exported:new Date().toISOString()}; },
    importAll(d){ if(d.products) this.saveProducts(d.products); if(d.settings) this.saveSettings(d.settings); if(d.orders) this.saveOrders(d.orders); if(Array.isArray(d.customers)) this.saveCustomers(d.customers); write(K.seeded,true); write(K.cat, CATALOG_VERSION); },
    fmt(n){ return 'EGP ' + Math.round(n).toLocaleString('en-US'); },
    garment
  };

  /* ===== Garment SVG (used by storefront and admin) ===== */
  let uid = 0;
  function garment(p, side, base){
    base = base || 'assets/';
    const MONO = base+'monogram.jpg', CREST = base+'crest-tall.jpg';
    const id = 'g'+(uid++), tee = p.type === 'tee', marks = p[side] || [];
    const body = tee
      ? 'M128 58 Q200 82 272 58 L345 92 Q366 102 372 128 L396 340 Q398 352 386 354 L352 356 L336 214 L328 214 L330 404 Q330 418 316 418 L84 418 Q70 418 70 404 L72 214 L64 214 L48 356 L14 354 Q2 352 4 340 L28 128 Q34 102 55 92 Z'
      : 'M124 74 Q200 52 276 74 L342 112 Q364 124 370 150 L396 334 Q398 348 386 350 L352 352 L338 230 L330 230 L330 400 Q330 416 314 416 L86 416 Q70 416 70 400 L70 230 L62 230 L48 352 L14 350 Q2 348 4 334 L30 150 Q36 124 58 112 Z';
    let s = `<svg viewBox="0 0 400 440" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient>
      <radialGradient id="${id}h" cx=".5" cy=".25" r=".7"><stop offset="0" stop-color="#2b2a31"/><stop offset="1" stop-color="#141317"/></radialGradient>
      <filter id="${id}t" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 0  .3 .5 .2 0 0  .28 .48 .2 0 0  0 0 0 1 0"/><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="${id}g"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <path d="${body}" fill="url(#${id}h)" stroke="#2e2c36" stroke-width="1.5"/>
    <path d="${body}" fill="url(#${id}s)"/>
    <path d="M72 398 H328 M72 404 H328" stroke="#0a0a0c" stroke-width="1.2" opacity=".8"/>
    <path d="M16 340 L48 342 M14 346 L48 348 M352 342 L384 340 M352 348 L386 346" stroke="#0a0a0c" stroke-width="1.2"/>
    <path d="M118 120 Q110 250 118 380 M282 120 Q290 250 282 380" stroke="#0c0c0e" stroke-width="1" opacity=".55" fill="none"/>`;
    if(!tee){
      s += side === 'front'
        ? `<path d="M146 78 Q150 20 200 16 Q250 20 254 78 Q232 108 200 110 Q168 108 146 78Z" fill="#1d1c22" stroke="#2e2c36"/>
           <path d="M166 76 Q172 40 200 36 Q228 40 234 76 Q218 94 200 95 Q182 94 166 76Z" fill="#070708"/>
           <path d="M188 96 Q186 130 190 160 M212 96 Q214 130 210 160" stroke="#c9c2b8" stroke-width="2" fill="none" opacity=".7"/>
           <path d="M138 300 L262 300 L282 372 L118 372 Z" fill="none" stroke="#0a0a0c" stroke-width="1.6"/>`
        : `<path d="M140 80 Q142 16 200 10 Q258 16 260 80 Q232 96 200 96 Q168 96 140 80Z" fill="#1c1b21" stroke="#2e2c36"/>
           <path d="M200 12 Q204 50 200 94" stroke="#0b0b0d" stroke-width="1.4" fill="none"/>`;
    } else {
      s += side === 'front'
        ? `<path d="M150 64 Q200 98 250 64" stroke="#0a0a0c" stroke-width="5" fill="none"/>`
        : `<path d="M150 62 Q200 76 250 62" stroke="#0a0a0c" stroke-width="4" fill="none"/>`;
    }
    const thorn = tr => `<g transform="${tr}" filter="url(#${id}g)" fill="none" stroke="#6FF2E8" stroke-width="2.2" stroke-linejoin="round"><path d="M0 0 L22 -8 L16 -2 L40 -12 L32 0 L56 -6 L34 8 L22 4 L6 10 Z"/><path d="M22 -8 L26 -18 M40 -12 L48 -22 M34 8 L40 18"/></g>`;
    for(const m of marks){
      if(m === 'sigil') s += `<circle cx="200" cy="190" r="72" fill="#070708"/><image href="${MONO}" x="128" y="118" width="144" height="144" preserveAspectRatio="xMidYMid slice" filter="url(#${id}t)" style="mix-blend-mode:screen" clip-path="circle(70px at 72px 72px)"/>
        <circle cx="200" cy="190" r="74" fill="none" stroke="#6FF2E8" stroke-width="1.4" opacity=".55" filter="url(#${id}g)"/>
        <text x="200" y="292" text-anchor="middle" font-family="Space Mono, monospace" font-size="12" letter-spacing="5" fill="#6FF2E8" filter="url(#${id}g)">VELOR</text>`;
      if(m === 'crest') s += `<image href="${CREST}" x="105" y="100" width="190" height="254" preserveAspectRatio="xMidYMid slice" filter="url(#${id}t)" style="mix-blend-mode:screen"/>`;
      if(m === 'chest') s += `<g transform="translate(236 150) scale(.42)" filter="url(#${id}g)" fill="none" stroke="#6FF2E8" stroke-width="4" stroke-linejoin="round"><path d="M60 8 L66 30 L60 26 L54 30 Z M60 26 L60 94 M60 40 Q40 36 34 22 Q46 30 60 34 Q74 30 86 22 Q80 36 60 40 M60 70 Q42 78 36 96 Q48 84 60 82 Q72 84 84 96 Q78 78 60 70 M60 94 L66 112 L60 108 L54 112 Z"/></g>`;
      if(m === 'chestSigil') s += `<image href="${MONO}" x="226" y="118" width="64" height="64" filter="url(#${id}t)" style="mix-blend-mode:screen"/>`;
      if(m === 'thornL') s += thorn(tee ? 'translate(22 300) rotate(-80) scale(.9)' : 'translate(26 300) rotate(-78) scale(.9)');
      if(m === 'thornR') s += thorn(tee ? 'translate(378 300) rotate(-100) scale(.9,-.9)' : 'translate(374 300) rotate(-102) scale(.9,-.9)');
    }
    return s + '</svg>';
  }

  /* one-time upgrade: browsers holding the old line-up (and its sample orders) switch to the new one */
  if(read(K.cat, 0) !== CATALOG_VERSION){
    try{ [K.p, K.o, K.seeded].forEach(k => localStorage.removeItem(k)); localStorage.removeItem('velor-bag'); }catch(e){}
    write(K.cat, CATALOG_VERSION);
  }

  window.VelorStore = Store;
})();
