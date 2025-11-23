const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend files from project root
app.use(express.static(path.join(__dirname, '..')));

const DATA_FILE = path.join(__dirname, '..', 'data', 'movies.json');
const WISHLIST_FILE = path.join(__dirname, '..', 'data', 'wishlist.json');

function readJson(file){
  try{ return JSON.parse(fs.readFileSync(file, 'utf8') || '{}'); }catch(e){ return null; }
}
function writeJson(file, obj){
  try{ fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8'); return true; }catch(e){ console.error('write error', e); return false; }
}

// Ensure wishlist file
if(!fs.existsSync(WISHLIST_FILE)) writeJson(WISHLIST_FILE, { wishlist: [] });

// GET /api/movies -> { movies: [...] }
app.get('/api/movies', (req, res) => {
  const data = readJson(DATA_FILE) || { movies: [] };
  res.json(data);
});

// GET /api/movies/:id
app.get('/api/movies/:id', (req, res) => {
  const id = req.params.id;
  const data = readJson(DATA_FILE) || { movies: [] };
  const m = (data.movies || []).find(x=>String(x.id) === String(id));
  if(!m) return res.status(404).json({ error: 'Not found' });
  res.json(m);
});

// POST /api/movies -> add new movie (body contains movie object)
app.post('/api/movies', (req, res) => {
  const body = req.body || {};
  if(!body.id || !body.title) return res.status(400).json({ error: 'id and title required' });
  const data = readJson(DATA_FILE) || { movies: [] };
  data.movies = data.movies || [];
  if(data.movies.find(x=>String(x.id) === String(body.id))) return res.status(409).json({ error: 'id exists' });
  data.movies.push(body);
  if(!writeJson(DATA_FILE, data)) return res.status(500).json({ error: 'failed to write' });
  res.status(201).json(body);
});

// PUT /api/movies/:id -> update
app.put('/api/movies/:id', (req, res) => {
  const id = req.params.id; const body = req.body || {};
  const data = readJson(DATA_FILE) || { movies: [] };
  let found = false;
  data.movies = (data.movies || []).map(x=>{ if(String(x.id) === String(id)){ found = true; return Object.assign({}, x, body); } return x; });
  if(!found) return res.status(404).json({ error: 'Not found' });
  if(!writeJson(DATA_FILE, data)) return res.status(500).json({ error: 'failed to write' });
  res.json({ success: true });
});

// DELETE /api/movies/:id
app.delete('/api/movies/:id', (req, res) =>{
  const id = req.params.id;
  const data = readJson(DATA_FILE) || { movies: [] };
  const before = data.movies.length;
  data.movies = (data.movies || []).filter(x=>String(x.id) !== String(id));
  if(data.movies.length === before) return res.status(404).json({ error: 'Not found' });
  if(!writeJson(DATA_FILE, data)) return res.status(500).json({ error: 'failed to write' });
  res.json({ success: true });
});

// Simple wishlist persistence: GET & PUT
app.get('/api/wishlist', (req, res) => {
  const data = readJson(WISHLIST_FILE) || { wishlist: [] };
  res.json(data);
});

app.put('/api/wishlist', (req, res) => {
  const body = req.body || {};
  if(!Array.isArray(body.wishlist)) return res.status(400).json({ error: 'wishlist array required' });
  if(!writeJson(WISHLIST_FILE, { wishlist: body.wishlist })) return res.status(500).json({ error: 'failed to write' });
  res.json({ success: true });
});

app.listen(PORT, ()=>{
  console.log(`Server running on http://localhost:${PORT}`);
});
