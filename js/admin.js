// admin.js — mock admin to add/remove custom movies in localStorage
(function(){
  const KEY = 'streamflix_custom';
  const form = document.getElementById('adminForm');
  const aTitle = document.getElementById('aTitle');
  const aDesc = document.getElementById('aDesc');
  const aPoster = document.getElementById('aPoster');
  const aTrailer = document.getElementById('aTrailer');
  const customList = document.getElementById('customList');
  const clearBtn = document.getElementById('clearBtn');
  const submitBtn = document.getElementById('submitBtn');
  const cancelEdit = document.getElementById('cancelEdit');

  let editingId = null;

  // add sync controls (inserted above the form)
  try{
    const syncWrap = document.createElement('div'); syncWrap.style.display='flex'; syncWrap.style.gap='8px'; syncWrap.style.marginBottom='8px';
    const syncFromBtn = document.createElement('button'); syncFromBtn.type='button'; syncFromBtn.textContent='Sync From Server';
    const syncPushBtn = document.createElement('button'); syncPushBtn.type='button'; syncPushBtn.textContent='Push Local to Server';
    syncWrap.appendChild(syncFromBtn); syncWrap.appendChild(syncPushBtn);
    form.parentElement.insertBefore(syncWrap, form);

    // sync handlers (defined later)
    syncFromBtn.addEventListener('click', async ()=>{
      syncFromBtn.disabled = true; syncFromBtn.textContent = 'Syncing...';
      const server = await fetchServerMovies();
      if(server){
        const customs = server.filter(x=>String(x.id).startsWith('c'));
        write(customs);
        alert('Synced custom items from server.');
      } else { alert('Failed to fetch from server.'); }
      syncFromBtn.disabled = false; syncFromBtn.textContent='Sync From Server'; render();
    });

    syncPushBtn.addEventListener('click', async ()=>{
      syncPushBtn.disabled = true; syncPushBtn.textContent = 'Pushing...';
      const list = read();
      let pushed = 0;
      for(const m of list.slice()){
        try{
          const res = await fetch('/api/movies', { method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(m) });
          if(res.ok){
            const newList = read().filter(x=>x.id !== m.id); write(newList); pushed++;
          }
        }catch(e){}
      }
      alert(`Pushed ${pushed} items to server.`);
      syncPushBtn.disabled = false; syncPushBtn.textContent='Push Local to Server'; render();
    });
  }catch(e){ /* ignore DOM insert errors */ }

  function read(){ try{ return JSON.parse(localStorage.getItem(KEY) || '[]'); }catch(e){ return []; } }
  function write(arr){ localStorage.setItem(KEY, JSON.stringify(arr)); }

  function idFor(title){ return 'c' + Date.now().toString(36) + '-' + (title||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,20); }

  async function fetchServerMovies(){
    try{
      const res = await fetch('/api/movies');
      if(!res.ok) return null;
      const data = await res.json();
      return data.movies || [];
    }catch(e){ return null; }
  }

  function render(){
    const list = read();
    customList.innerHTML = '';
    // attempt to mark items that already exist on server
    fetchServerMovies().then(serverList => {
      const serverIds = (serverList||[]).map(x=>String(x.id));
      const combined = list.map(m=> Object.assign({}, m, { _server: serverIds.includes(String(m.id)) }));
      if(combined.length === 0){ customList.innerHTML = '<div class="muted">No custom movies yet.</div>'; return; }
      combined.forEach(m => {
        const card = document.createElement('div'); card.className = 'card';
        const img = document.createElement('img'); img.src = m.poster || 'https://picsum.photos/300/450?random=9'; img.alt = m.title || '';
        const meta = document.createElement('div'); meta.className='card-meta'; meta.textContent = m.title;
        const actions = document.createElement('div'); actions.style.position='absolute'; actions.style.right='8px'; actions.style.top='8px'; actions.style.display='flex'; actions.style.gap='6px';
        const del = document.createElement('button'); del.className='wish-btn'; del.textContent='🗑'; del.title='Delete';
        const ed = document.createElement('button'); ed.className='wish-btn'; ed.textContent='✎'; ed.title='Edit';
        del.addEventListener('click', (e)=>{ e.stopPropagation(); remove(m.id); });
        ed.addEventListener('click', (e)=>{ e.stopPropagation(); startEdit(m.id); });
        actions.appendChild(ed); actions.appendChild(del);
        card.appendChild(actions);
        card.appendChild(img); card.appendChild(meta);
        if(m._server){ const s = document.createElement('div'); s.textContent='Server'; s.style.position='absolute'; s.style.left='8px'; s.style.top='8px'; s.style.background='rgba(0,0,0,0.5)'; s.style.color='#fff'; s.style.padding='2px 6px'; s.style.fontSize='12px'; card.appendChild(s); }
        customList.appendChild(card);
      });
    }).catch(()=>{
      if(list.length === 0){ customList.innerHTML = '<div class="muted">No custom movies yet.</div>'; return; }
      list.forEach(m => {
        const card = document.createElement('div'); card.className = 'card';
        const img = document.createElement('img'); img.src = m.poster || 'https://picsum.photos/300/450?random=9'; img.alt = m.title || '';
        const meta = document.createElement('div'); meta.className='card-meta'; meta.textContent = m.title;
        const actions = document.createElement('div'); actions.style.position='absolute'; actions.style.right='8px'; actions.style.top='8px'; actions.style.display='flex'; actions.style.gap='6px';
        const del = document.createElement('button'); del.className='wish-btn'; del.textContent='🗑'; del.title='Delete';
        const ed = document.createElement('button'); ed.className='wish-btn'; ed.textContent='✎'; ed.title='Edit';
        del.addEventListener('click', (e)=>{ e.stopPropagation(); remove(m.id); });
        ed.addEventListener('click', (e)=>{ e.stopPropagation(); startEdit(m.id); });
        actions.appendChild(ed); actions.appendChild(del);
        card.appendChild(actions); card.appendChild(img); card.appendChild(meta); customList.appendChild(card);
      });
    });
  }

  async function add(movie){
    // try server API first
    try{
      const res = await fetch('/api/movies', { method: 'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(movie) });
      if(res.ok){ render(); return; }
    }catch(e){ /* ignore and fallback */ }
    const list = read(); list.unshift(movie); write(list); render();
  }
  async function remove(id){
    try{
      const res = await fetch(`/api/movies/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if(res.ok){ render(); return; }
    }catch(e){}
    const list = read().filter(x=>x.id !== id); write(list); render();
  }
  async function update(id, updates){
    try{
      const res = await fetch(`/api/movies/${encodeURIComponent(id)}`, { method: 'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(updates) });
      if(res.ok){ render(); return; }
    }catch(e){}
    const list = read().map(x=> x.id === id ? Object.assign({}, x, updates) : x); write(list); render();
  }

  function startEdit(id){
    const list = read(); const m = list.find(x=>x.id === id); if(!m) return;
    editingId = id;
    aTitle.value = m.title || '';
    aDesc.value = m.desc || '';
    aPoster.value = m.poster || '';
    aTrailer.value = m.trailer || '';
    submitBtn.textContent = 'Save Changes';
    cancelEdit.style.display = '';
    aTitle.focus();
  }

  function cancelEditing(){ editingId = null; form.reset(); submitBtn.textContent = 'Add Movie'; cancelEdit.style.display = 'none'; }

  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const title = aTitle.value.trim(); if(!title){ alert('Title dibutuhkan'); return; }
    if(editingId){
      update(editingId, { title, desc: aDesc.value.trim(), poster: aPoster.value.trim(), trailer: aTrailer.value.trim() });
      cancelEditing();
    } else {
      const m = {
        id: idFor(title),
        title,
        desc: aDesc.value.trim(),
        poster: aPoster.value.trim() || `https://picsum.photos/seed/${Math.floor(Math.random()*9999)}/400/600`,
        trailer: aTrailer.value.trim()
      };
      add(m);
      form.reset();
      aTitle.focus();
    }
  });

  clearBtn.addEventListener('click', ()=>{ form.reset(); aTitle.focus(); });
  cancelEdit.addEventListener('click', ()=>{ cancelEditing(); });

  // initial render
  render();

})();
