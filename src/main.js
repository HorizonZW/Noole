// Wikipedia search + summary (cliente)
// Usa Opensearch para sugestões e REST summary para o resumo da página

function debounce(fn, wait = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

async function searchSuggestions(q) {
  if (!q) return [];
  const url = `https://pt.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=8&namespace=0&format=json&origin=*`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.statusText);
  const json = await res.json();
  // retorno: [query, titles[], descriptions[], urls[]]
  return json[1] || [];
}

async function getSummary(title) {
  const url = `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.statusText);
  return await res.json();
}

// render helpers
const qInput = document.getElementById('searchInput');
const suggestionsEl = document.getElementById('suggestions');
const resultTitle = document.getElementById('resultTitle');
const resultExtract = document.getElementById('resultExtract');
const resultThumb = document.getElementById('resultThumb');
const resultLink = document.getElementById('resultLink');

function clearSuggestions() {
  suggestionsEl.innerHTML = '';
  suggestionsEl.hidden = true;
}

function renderSuggestions(list) {
  suggestionsEl.innerHTML = '';
  if (!list || list.length === 0) return clearSuggestions();
  list.forEach((t, i) => {
    const li = document.createElement('li');
    li.textContent = t;
    li.tabIndex = 0;
    li.setAttribute('role', 'option');
    li.addEventListener('click', () => {
      selectTitle(t);
    });
    li.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') selectTitle(t);
    });
    suggestionsEl.appendChild(li);
  });
  suggestionsEl.hidden = false;
}

async function selectTitle(title) {
  qInput.value = title;
  clearSuggestions();
  await loadSummary(title);
}

async function loadSummary(title) {
  try {
    resultTitle.textContent = 'Carregando...';
    resultExtract.textContent = '';
    resultThumb.style.display = 'none';
    const data = await getSummary(title);
    renderSummary(data);
  } catch (err) {
    resultTitle.textContent = 'Erro';
    resultExtract.textContent = err.message || 'Erro ao obter resumo';
  }
}

function renderSummary(data) {
  resultTitle.textContent = data.title || 'Sem título';
  resultExtract.textContent = data.extract || 'Sem resumo disponível.';
  if (data.thumbnail && data.thumbnail.source) {
    resultThumb.src = data.thumbnail.source;
    resultThumb.alt = `${data.title} - imagem`;
    resultThumb.style.display = '';
  } else {
    resultThumb.style.display = 'none';
  }
  const pageUrl = data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page ? data.content_urls.desktop.page : `https://pt.wikipedia.org/wiki/${encodeURIComponent(data.title)}`;
  resultLink.href = pageUrl;
}

// input handling
qInput.addEventListener('input', debounce(async (ev) => {
  const q = ev.target.value.trim();
  if (q.length < 2) return clearSuggestions();
  try {
    const s = await searchSuggestions(q);
    renderSuggestions(s);
  } catch (err) {
    console.error(err);
    clearSuggestions();
  }
}, 250));

qInput.addEventListener('keydown', (ev) => {
  const items = Array.from(suggestionsEl.querySelectorAll('li'));
  const active = document.activeElement;
  if (ev.key === 'ArrowDown') {
    ev.preventDefault();
    if (items.length) items[0].focus();
  } else if (ev.key === 'Escape') {
    clearSuggestions();
  } else if (ev.key === 'Enter') {
    if (qInput.value.trim()) selectTitle(qInput.value.trim());
  }
});

// click outside to close suggestions
document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.search')) clearSuggestions();
});

// optionally, pre-load a default topic
// loadSummary('Brasil');

// center viewport behavior: click thumbnail to open full-screen, click overlay or ESC to close
const centerView = document.getElementById('centerView');
const centerImg = document.getElementById('centerImg');

resultThumb.addEventListener('click', () => {
  if (!resultThumb.src) return;
  centerImg.src = resultThumb.src;
  centerImg.alt = resultThumb.alt || '';
  centerView.hidden = false;
  document.body.style.overflow = 'hidden';
});

function closeCenterView() {
  if (!centerView) return;
  centerView.hidden = true;
  centerImg.src = '';
  document.body.style.overflow = '';
}

centerView && centerView.addEventListener('click', (ev) => {
  if (ev.target === centerView) closeCenterView();
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && centerView && !centerView.hidden) closeCenterView();
});
