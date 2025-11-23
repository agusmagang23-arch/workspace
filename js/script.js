// Dark mode toggle with persistence
const themeToggle = document.getElementById('themeToggle');
const body = document.body;
const THEME_KEY = 'streamflix_theme';

function applyTheme(theme){
  if(theme === 'light'){
    body.classList.add('light');
  } else {
    body.classList.remove('light');
  }
}

const saved = localStorage.getItem(THEME_KEY) || (window.matchMedia && window.matchMedia('(prefers-color-scheme:light)').matches ? 'light' : 'dark');
applyTheme(saved);

themeToggle.addEventListener('click', ()=>{
  const isLight = body.classList.toggle('light');
  localStorage.setItem(THEME_KEY, isLight ? 'light' : 'dark');
});

// Hero play button
const playHero = document.getElementById('playHero');
playHero.addEventListener('click', ()=>{
  const trailer = playHero.dataset.trailer;
  const title = playHero.dataset.title || 'Trailer';
  openModal({title, desc: '', poster: '', trailer});
});

// Carousel controls & drag-to-scroll
function setupCarousel(id){
  const wrap = document.getElementById(id);
  if(!wrap) return;
  const prev = wrap.parentElement.querySelector('.carousel-btn.prev');
  const next = wrap.parentElement.querySelector('.carousel-btn.next');
  const cardWidth = () => wrap.querySelector('.card')?.getBoundingClientRect().width || 160;

  prev.addEventListener('click', ()=>{ wrap.scrollBy({left: -cardWidth()*2, behavior:'smooth'}) });
  next.addEventListener('click', ()=>{ wrap.scrollBy({left: cardWidth()*2, behavior:'smooth'}) });
  // drag-to-scroll (pointer API) with touch support, and small autoplay that pauses on interaction
  let isDown=false, startX=0, scrollLeft=0;
  let userInteracted = false;
  let interactionTimeout = null;
  function pauseAuto(){
    userInteracted = true;
    if(interactionTimeout) clearTimeout(interactionTimeout);
    interactionTimeout = setTimeout(()=>{ userInteracted = false; }, 2000);
  }

  wrap.addEventListener('pointerdown', (e)=>{
    isDown = true; try{ wrap.setPointerCapture?.(e.pointerId); }catch(e){}
    wrap.classList.add('dragging'); startX = e.clientX; scrollLeft = wrap.scrollLeft; pauseAuto();
  });
  wrap.addEventListener('pointermove', (e)=>{
    if(!isDown) return; e.preventDefault(); const x = e.clientX; const walk = (x - startX) * 1.2; wrap.scrollLeft = scrollLeft - walk;
  });
  ['pointerup','pointercancel','pointerleave'].forEach(evt=>{
    wrap.addEventListener(evt, (e)=>{ isDown = false; try{ wrap.releasePointerCapture?.(e.pointerId); }catch(e){} wrap.classList.remove('dragging'); });
  });

  // pause autoplay when user hovers, focuses, manually scrolls, or interacts
  wrap.addEventListener('mouseenter', pauseAuto);
  wrap.addEventListener('focusin', pauseAuto);
  wrap.addEventListener('scroll', pauseAuto);

  // autoplay slow scroll implementation
  let rafId = null; let lastTime = null; const speed = 0.03; // px per ms ~30px/s
  function autoStep(ts){
    if(lastTime === null) lastTime = ts;
    if(userInteracted){ lastTime = ts; rafId = requestAnimationFrame(autoStep); return; }
    const delta = ts - lastTime; lastTime = ts;
    wrap.scrollLeft += speed * delta;
    // when reach end, loop back to start smoothly
    if(wrap.scrollLeft + wrap.clientWidth >= wrap.scrollWidth - 1){
      wrap.scrollTo({left:0, behavior:'smooth'});
    }
    rafId = requestAnimationFrame(autoStep);
  }
  rafId = requestAnimationFrame(autoStep);
}

setupCarousel('trendingCarousel');

// --- Dynamic data fetching & rendering (now via API) ---
async function fetchMovies(){
  try{
    const res = await fetch('/api/movies');
    if(!res.ok) throw new Error('Failed to load movies');
    const data = await res.json();
    const movies = data.movies || [];
    // merge custom local movies if any (admin may still use client-side custom)
    const custom = JSON.parse(localStorage.getItem('streamflix_custom') || '[]');
    const merged = [...movies, ...custom];
    renderMovies(merged);
  }catch(err){
    console.error('fetchMovies error', err);
    // fallback to static file if API unavailable
    try{
      const res2 = await fetch('data/movies.json');
      if(res2.ok){ const d = await res2.json(); renderMovies((d.movies||[]).concat(JSON.parse(localStorage.getItem('streamflix_custom')||'[]'))); return; }
    }catch(e){}
  }
}

function createCard(movie){
  const div = document.createElement('div');
  div.className = 'card'; div.setAttribute('role','button'); div.tabIndex = 0;
  div.dataset.id = movie.id; div.dataset.title = movie.title; div.dataset.desc = movie.desc || '';
  if(movie.trailer) div.dataset.trailer = movie.trailer;

  const wish = document.createElement('button'); wish.className = 'wish-btn'; wish.setAttribute('aria-label','Add to wishlist'); wish.textContent = '♡';
  const img = document.createElement('img'); img.src = movie.poster; img.alt = movie.title;
  const meta = document.createElement('div'); meta.className = 'card-meta'; meta.textContent = movie.title;

  // details link inside card meta
  const details = document.createElement('a'); details.href = `pages/movie.html?id=${encodeURIComponent(movie.id)}`;
  details.style.color = 'inherit'; details.style.textDecoration = 'none';
  details.textContent = movie.title;
  meta.innerHTML = '';
  meta.appendChild(details);

  div.appendChild(wish);
  div.appendChild(img);
  div.appendChild(meta);

  // clicking card opens modal; clicking details link should not open modal
  details.addEventListener('click', (ev)=>{ ev.stopPropagation(); });

  return div;
}

function renderMovies(movies){
  const carousel = document.getElementById('trendingCarousel');
  const grid = document.getElementById('movieGrid');
  if(!carousel || !grid) return;
  // clear existing
  carousel.innerHTML = '';
  grid.innerHTML = '';
  movies.forEach((m, i)=>{
    const c = createCard(m);
    // for carousel, add first 6 items
    if(i < 6) carousel.appendChild(c.cloneNode(true));
    grid.appendChild(c);
  });

  // re-run initializers for newly added elements
  initImageSkeletons();
  updateWishButtons();
  setupCarousel('trendingCarousel');
  // trigger entrance observer (if any)
  document.dispatchEvent(new Event('DOMContentLoaded'));
}

// fetch on load
fetchMovies();

// Optional: keyboard navigation for carousel
document.addEventListener('keydown', (e)=>{
  if(e.key === 'ArrowRight') document.getElementById('trendingCarousel')?.scrollBy({left:200,behavior:'smooth'});
  if(e.key === 'ArrowLeft') document.getElementById('trendingCarousel')?.scrollBy({left:-200,behavior:'smooth'});
});

// Modal logic
const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modalTitle');
const modalDesc = document.getElementById('modalDesc');
const modalPoster = document.getElementById('modalPoster');
const modalTrailer = document.getElementById('modalTrailer');
const modalClose = document.querySelector('.modal-close');

function openModal({title='', desc='', poster='', trailer=''}){
  modal.setAttribute('aria-hidden','false');
  document.body.style.overflow='hidden';
  modalTitle.textContent = title;
  modalDesc.textContent = desc;
  if(poster) modalPoster.src = poster; else modalPoster.src = '';
  modalTrailer.innerHTML = '';
  if(!trailer){
    modalTrailer.innerHTML = '<p class="muted">Tidak ada trailer tersedia.</p>';
    return;
  }
  if(trailer.includes('youtube.com') || trailer.includes('youtu.be') || trailer.includes('embed')){
    const src = trailer.includes('embed') ? trailer : trailer.replace('watch?v=','embed/');
    const iframe = document.createElement('iframe');
    iframe.src = src + (src.includes('?')? '&autoplay=1' : '?autoplay=1');
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.setAttribute('frameborder','0');
    modalTrailer.appendChild(iframe);
  } else if(trailer.endsWith('.mp4')){
    const video = document.createElement('video');
    video.src = trailer; video.controls = true; video.autoplay = true; video.playsInline = true;
    modalTrailer.appendChild(video);
  } else {
    const link = document.createElement('a'); link.href = trailer; link.textContent = 'Open trailer'; link.target='_blank';
    modalTrailer.appendChild(link);
  }
}

function closeModal(){
  modal.setAttribute('aria-hidden','true');
  document.body.style.overflow='';
  modalTrailer.innerHTML = '';
}

modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', (e)=>{ if(e.target === modal) closeModal(); });
document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape') closeModal(); });

// make cards clickable to open modal (delegation to support dynamic cards)
document.addEventListener('click', (e)=>{
  const card = e.target.closest('.card[role="button"]');
  if(card){
    const title = card.dataset.title || '';
    const desc = card.dataset.desc || '';
    const trailer = card.dataset.trailer || '';
    const poster = card.querySelector('img')?.src || '';
    openModal({title, desc, poster, trailer});
  }
});

// Wishlist: persist in localStorage and update UI
const W_KEY = 'streamflix_wishlist';
function getWishlist(){ try{ return JSON.parse(localStorage.getItem(W_KEY) || '[]') }catch(e){ return [] } }
function saveWishlist(list){ localStorage.setItem(W_KEY, JSON.stringify(list)); }
function isWish(id){ return getWishlist().includes(id); }
function toggleWish(id, cardEl){
  const list = getWishlist();
  const idx = list.indexOf(id);
  if(idx >= 0){ list.splice(idx,1); }
  else { list.push(id); }
  saveWishlist(list);
  updateWishButtons();
}
function updateWishButtons(){
  document.querySelectorAll('.wish-btn').forEach(btn=>{
    const card = btn.closest('.card');
    const id = card?.dataset.id;
    if(!id) return;
    if(isWish(id)) btn.classList.add('faved'); else btn.classList.remove('faved');
  });
}

// attach wishlist handlers (including to future cards via delegation)
document.addEventListener('click', (e)=>{
  const wb = e.target.closest('.wish-btn');
  if(wb){ e.stopPropagation(); const card = wb.closest('.card'); const id = card.dataset.id; if(id) toggleWish(id, card); }
});

// Wishlist modal
const wishlistModal = document.getElementById('wishlistModal');
const wishlistClose = wishlistModal?.querySelector('.modal-close');
const wishlistList = document.getElementById('wishlistList');
function openWishlist(){
  const ids = getWishlist();
  wishlistList.innerHTML = '';
  ids.forEach(id=>{
    const srcCard = document.querySelector(`.card[data-id="${id}"]`);
    if(!srcCard) return;
    const clone = srcCard.cloneNode(true);
    clone.querySelector('.wish-btn')?.remove();
    clone.classList.remove('inview');
    wishlistList.appendChild(clone);
  });
  wishlistModal?.setAttribute('aria-hidden','false');
}
function closeWishlist(){ wishlistModal?.setAttribute('aria-hidden','true'); }
document.getElementById('openWishlist')?.addEventListener('click', ()=>{ openWishlist(); document.getElementById('profileMenu').hidden = true; });
wishlistClose?.addEventListener('click', closeWishlist);
wishlistModal?.addEventListener('click', (e)=>{ if(e.target === wishlistModal) closeWishlist(); });

// Auth / Profile handling
function currentUser(){ try{ return JSON.parse(localStorage.getItem('streamflix_user')||'null') }catch(e){ return null } }
function updateProfileUI(){
  const user = currentUser();
  const loginBtn = document.getElementById('loginBtn');
  const profileMenu = document.getElementById('profileMenu');
  const pmName = document.getElementById('pmName');
  const pmEmail = document.getElementById('pmEmail');
  const logoutBtn = document.getElementById('logoutBtn');
  if(user){
    loginBtn.style.display = 'none';
    if(!document.getElementById('avatarBtn')){
      const avatar = document.createElement('button'); avatar.id='avatarBtn'; avatar.className='avatar'; avatar.textContent = user.name.split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase();
      document.querySelector('.profile').insertBefore(avatar, profileMenu);
      avatar.addEventListener('click', ()=>{ profileMenu.hidden = !profileMenu.hidden; pmName.textContent = user.name; pmEmail.textContent = user.email; });
    }
  } else {
    loginBtn.style.display = ''; const av = document.getElementById('avatarBtn'); if(av) av.remove();
    profileMenu.hidden = true;
  }
  logoutBtn?.addEventListener('click', ()=>{ localStorage.removeItem('streamflix_user'); updateProfileUI(); });
}
document.getElementById('loginBtn')?.addEventListener('click', ()=>{ window.location.href='login.html'; });
updateProfileUI();

// Infinite scroll / load more: append clones of existing grid items
const grid = document.getElementById('movieGrid');
let loadCount = 0; const MAX_LOADS = 6;
function loadMoreGrid(){
  if(loadCount >= MAX_LOADS) return;
  const existing = Array.from(document.querySelectorAll('#movieGrid .card'));
  const startIndex = existing.length;
  for(let i=0;i<6;i++){
    const src = existing[i % existing.length];
    const clone = src.cloneNode(true);
    const newId = `pg-${startIndex + i + 1}`;
    clone.dataset.id = newId;
    const meta = clone.querySelector('.card-meta'); if(meta) meta.textContent = (meta.textContent || 'Movie') + ' (more)';
    grid.appendChild(clone);
  }
  initImageSkeletons();
  updateWishButtons();
  loadCount++;
}

// sentinel observer
const sentinel = document.getElementById('gridSentinel');
if(sentinel && 'IntersectionObserver' in window){
  const sObs = new IntersectionObserver((entries)=>{
    entries.forEach(en=>{ if(en.isIntersecting) loadMoreGrid(); });
  }, {root:null,rootMargin:'200px',threshold:0.01});
  sObs.observe(sentinel);
}

// ensure wishlist UI state on load
updateWishButtons();

// Real-time filter by title
const searchInput = document.getElementById('searchInput');
const noResults = document.getElementById('noResults');

function filterCards(q){
  const query = (q||'').trim().toLowerCase();
  const cards = Array.from(document.querySelectorAll('.card'));
  let visible = 0;
  cards.forEach(card => {
    const title = (card.dataset.title || card.querySelector('.card-meta')?.textContent || card.querySelector('img')?.alt || '').toLowerCase();
    if(!query || title.includes(query)){
      card.style.display = '';
      visible++;
    } else {
      card.style.display = 'none';
    }
  });
  if(visible === 0){
    noResults.hidden = false;
  } else {
    noResults.hidden = true;
  }
}

if(searchInput){
  searchInput.addEventListener('input', (e)=>{ filterCards(e.target.value); });
}

// initial state
filterCards('');

// Image skeleton initialization: show shimmer until images load
function initImageSkeletons(){
  document.querySelectorAll('.card').forEach(card => {
    const img = card.querySelector('img');
    if(!img) return;
    img.setAttribute('loading','lazy');
    if(!card.querySelector('.skeleton')){
      const sk = document.createElement('div'); sk.className = 'skeleton';
      card.insertBefore(sk, img);
    }
    card.classList.add('loading');

    function removeLoading(){
      card.classList.remove('loading');
      const sk = card.querySelector('.skeleton'); if(sk) sk.remove();
      img.style.opacity = '';
      img.style.filter = '';
      img.removeEventListener('load', removeLoading);
    }

    if(img.complete && img.naturalWidth !== 0){
      removeLoading();
    } else {
      img.addEventListener('load', removeLoading);
      img.addEventListener('error', ()=>{
        const sk = card.querySelector('.skeleton'); if(sk) sk.classList.add('error');
        card.classList.remove('loading');
      });
    }
  });
}

try{ initImageSkeletons(); }catch(e){ console.error('initImageSkeletons error', e); }

// Entrance animations: trigger hero animation and animate cards when they enter viewport
document.addEventListener('DOMContentLoaded', ()=>{
  const hero = document.querySelector('.hero');
  if(hero) requestAnimationFrame(()=> hero.classList.add('animate'));

  const cards = Array.from(document.querySelectorAll('.card'));
  if('IntersectionObserver' in window && cards.length){
    const obs = new IntersectionObserver((entries, observer) =>{
      entries.forEach(entry =>{
        if(entry.isIntersecting){
          const el = entry.target;
          const idx = parseInt(el.dataset.index || cards.indexOf(el) || 0, 10);
          el.style.setProperty('--delay', `${(idx % 12) * 60}ms`);
          el.classList.add('inview');
          observer.unobserve(el);
        }
      });
    }, {threshold: 0.18});

    cards.forEach((card, i)=>{
      card.dataset.index = i;
      obs.observe(card);
    });
  } else {
    cards.forEach((c,i)=>{ c.style.setProperty('--delay', `${(i%12)*60}ms`); c.classList.add('inview'); });
  }
});
