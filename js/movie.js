// movie.js — render movie details from data/movies.json + local custom
(function(){
  const API_BASE = '/api/movies';
  const mdTitle = document.getElementById('mdTitle');
  const mdDesc = document.getElementById('mdDesc');
  const mdPoster = document.getElementById('mdPoster');
  const mdPlay = document.getElementById('mdPlay');
  const mdPlayer = document.getElementById('mdPlayer');
  const mdWishlist = document.getElementById('mdWishlist');
  const movieDetail = document.getElementById('movieDetail');
  const notFound = document.getElementById('notFound');

  function queryId(){
    const params = new URLSearchParams(location.search);
    return params.get('id');
  }

  async function fetchMovieById(id){
    try{
      const res = await fetch(`${API_BASE}/${encodeURIComponent(id)}`);
      if(res.ok) return await res.json();
      // fallback to full list if single endpoint not available
      const res2 = await fetch(API_BASE);
      if(res2.ok){ const d = await res2.json(); const list = (d.movies||[]).concat(JSON.parse(localStorage.getItem('streamflix_custom')||'[]')); return list.find(x=>String(x.id)===String(id)); }
    }catch(e){ console.error('fetch error', e); }
    return null;
  }

  function findById(list, id){ return list.find(m => String(m.id) === String(id)); }

  function isWish(id){ try{ return JSON.parse(localStorage.getItem('streamflix_wishlist')||'[]').includes(id); }catch(e){return false} }
  function toggleWish(id){
    const key = 'streamflix_wishlist';
    const arr = JSON.parse(localStorage.getItem(key) || '[]');
    const idx = arr.indexOf(id);
    if(idx >= 0) arr.splice(idx,1); else arr.push(id);
    localStorage.setItem(key, JSON.stringify(arr));
    updateWishlistBtn(id);
  }
  function updateWishlistBtn(id){ mdWishlist.textContent = isWish(id) ? '✓ In Wishlist' : '♡ Add to Wishlist'; }

  function renderPlayer(trailer){ mdPlayer.innerHTML = ''; if(!trailer){ mdPlayer.textContent = 'Tidak ada trailer.'; return; }
    if(trailer.includes('youtube.com') || trailer.includes('youtu.be') || trailer.includes('embed')){
      const src = trailer.includes('embed') ? trailer : trailer.replace('watch?v=','embed/');
      const iframe = document.createElement('iframe'); iframe.src = src + (src.includes('?')? '&autoplay=1' : '?autoplay=1'); iframe.width='100%'; iframe.height='360'; iframe.allow='autoplay; encrypted-media; picture-in-picture'; iframe.frameBorder=0; mdPlayer.appendChild(iframe);
    } else if(trailer.endsWith('.mp4')){
      const v = document.createElement('video'); v.src = trailer; v.controls = true; v.autoplay = true; v.style.width = '100%'; mdPlayer.appendChild(v);
    } else {
      const a = document.createElement('a'); a.href = trailer; a.target='_blank'; a.textContent='Open trailer'; mdPlayer.appendChild(a);
    }
  }

  async function init(){
    const id = queryId(); if(!id){ showNotFound(); return; }
    const m = await fetchMovieById(id);
    if(!m){ showNotFound(); return; }
    mdTitle.textContent = m.title || 'Untitled';
    mdDesc.textContent = m.desc || '';
    mdPoster.src = m.poster || '';
    mdPoster.alt = m.title || 'Poster';
    movieDetail.style.display = '';
    updateWishlistBtn(m.id);
    mdPlay.addEventListener('click', ()=>{ renderPlayer(m.trailer || ''); mdPlay.disabled = true; });
    mdWishlist.addEventListener('click', ()=>{ toggleWish(m.id); });
  }

  function showNotFound(){ notFound.style.display = ''; movieDetail.style.display = 'none'; }

  init();
})();
