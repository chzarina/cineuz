const API_BASE = "/api";

const state = {
  movies: [],
  genres: [],
  moods: [],
  user: null,
  watchlist: new Set(),
  search: "",
  genre: "",
  mood: "",
  onlyWatchlist: false,
  authMode: "login",
  activeMovieId: null,
};

function getCookie(name) {
  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : "";
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (["POST", "PUT", "PATCH", "DELETE"].includes((options.method || "GET").toUpperCase())) {
    headers["X-CSRFToken"] = getCookie("csrftoken");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "same-origin",
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Xatolik yuz berdi (${res.status})`);
  }
  return data;
}

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.className = "toast";
  }, 3000);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderAuthArea() {
  const authArea = document.getElementById("authArea");
  if (state.user) {
    authArea.innerHTML = `
      <div class="user-chip">
        <span>👤 ${escapeHtml(state.user.name)}</span>
        ${state.user.isStaff ? `<span class="staff-tag">ADMIN</span>` : ""}
      </div>
      <button class="btn btn-ghost" id="btnLogout">Chiqish</button>
    `;
    document.getElementById("btnLogout").addEventListener("click", handleLogout);
  } else {
    authArea.innerHTML = `
      <button class="btn btn-ghost" id="btnLoginModal">Kirish</button>
      <button class="btn btn-primary" id="btnRegisterModal">Ro'yxatdan o'tish</button>
    `;
    document.getElementById("btnLoginModal").addEventListener("click", () => openAuthModal("login"));
    document.getElementById("btnRegisterModal").addEventListener("click", () => openAuthModal("register"));
  }
}

function populateFilters() {
  const genreSelect = document.getElementById("genreFilter");
  const moodSelect = document.getElementById("moodFilter");

  genreSelect.innerHTML =
    `<option value="">Barcha janrlar</option>` +
    state.genres.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("");

  moodSelect.innerHTML =
    `<option value="">Barcha kayfiyatlar</option>` +
    state.moods.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join("");
}

function renderHero() {
  const hero = document.getElementById("featuredHero");
  const featured = state.movies.find(m => m.is_featured) || state.movies[0];
  if (!featured) {
    hero.style.display = "none";
    return;
  }

  hero.style.display = "grid";
  const safePoster = String(featured.poster || "/static/img/no-poster.svg").replace(/"/g, "%22");
  hero.style.setProperty("--hero-bg", `url("${safePoster}")`);

  hero.innerHTML = `
    <div>
      <span class="hero-tag">Tavsiya etilgan film</span>
      <h1>${escapeHtml(featured.title)}</h1>
      <p>${escapeHtml(featured.description)}</p>
      <div class="hero-meta">
        <span class="pill">★ ${featured.rating}</span>
        <span class="pill">${featured.year}</span>
        <span class="pill">${escapeHtml(featured.duration)}</span>
        <span class="pill">${escapeHtml(featured.genre)}</span>
        <span class="pill">${escapeHtml(featured.mood)}</span>
        ${featured.size && featured.size !== "-" ? `<span class="pill">${escapeHtml(featured.size)}</span>` : ""}
      </div>
      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        <button class="btn btn-primary" onclick="openMovieModal(${featured.id})">▶ Ko'rish va izohlar</button>
        <button class="btn btn-ghost" onclick="toggleWatchlist(${featured.id})">
          ${state.watchlist.has(featured.id) ? "✓ Saqlangan" : "+ Watchlist"}
        </button>
      </div>
    </div>
    <div class="hero-poster-box">
      <img class="hero-poster" src="${escapeHtml(featured.poster)}" alt="${escapeHtml(featured.title)}" />
    </div>
  `;
}

function getFilteredMovies() {
  return state.movies.filter(m => {
    const q = state.search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.title.toLowerCase().includes(q) ||
      (m.hook || "").toLowerCase().includes(q) ||
      (m.description || "").toLowerCase().includes(q);
    const matchesGenre = !state.genre || m.genre === state.genre;
    const matchesMood = !state.mood || m.mood === state.mood;
    const matchesWatchlist = !state.onlyWatchlist || state.watchlist.has(m.id);
    return matchesSearch && matchesGenre && matchesMood && matchesWatchlist;
  });
}

function renderMovies() {
  const grid = document.getElementById("movieGrid");
  const countEl = document.getElementById("movieCount");
  const filtered = getFilteredMovies();

  countEl.textContent = `${filtered.length} ta film topildi`;

  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">Tanlangan filtr bo'yicha filmlar topilmadi.</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(m => {
      const isSaved = state.watchlist.has(m.id);
      return `
        <article class="card">
          <div class="poster-wrap" onclick="openMovieModal(${m.id})">
            <img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" loading="lazy" />
            <span class="rating-badge">★ ${m.rating}</span>
            <button
              type="button"
              class="watchlist-btn ${isSaved ? "saved" : ""}"
              title="${isSaved ? "Saqlanganlardan olib tashlash" : "Watchlistga qo'shish"}"
              onclick="event.stopPropagation(); toggleWatchlist(${m.id})"
            >
              ${isSaved ? "★" : "☆"}
            </button>
          </div>
          <div class="card-body">
            <h3 class="card-title" onclick="openMovieModal(${m.id})">${escapeHtml(m.title)}</h3>
            <p class="card-hook">${escapeHtml(m.hook || m.description)}</p>
            <div class="card-meta">
              <span>${escapeHtml(m.genre)} • ${m.year}</span>
              <span>${escapeHtml(m.duration)}</span>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

async function toggleWatchlist(movieId) {
  if (!state.user) {
    showToast("Watchlistdan foydalanish uchun avval tizimga kiring.", "error");
    openAuthModal("login");
    return;
  }

  try {
    const data = await apiFetch(`/movies/${movieId}/watchlist/`, { method: "POST" });
    state.watchlist = new Set(data.watchlist || []);
    renderHero();
    renderMovies();
    showToast("Watchlist yangilandi");
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function openMovieModal(movieId) {
  const movie = state.movies.find(m => m.id === movieId);
  if (!movie) return;

  state.activeMovieId = movieId;
  document.getElementById("modalMovieTitle").textContent = `${movie.title} (${movie.year})`;

  const defaultSrc = movie.video || movie.trailerUrl || "";
  const factsHtml =
    movie.facts && movie.facts.length
      ? `<h4 style="margin-top: 14px;">Qiziqarli faktlar</h4><ul class="facts-list">${movie.facts.map(f => `<li>${escapeHtml(f)}</li>`).join("")}</ul>`
      : "";

  document.getElementById("modalMovieContent").innerHTML = `
    <div class="player-tabs">
      ${movie.video ? `<button type="button" class="btn btn-primary" id="tabFullVideo">To'liq film (${escapeHtml(movie.size || "")})</button>` : ""}
      ${movie.trailerUrl ? `<button type="button" class="btn btn-ghost" id="tabTrailer">Treyler</button>` : ""}
    </div>
    ${
      defaultSrc
        ? `<video id="moviePlayer" controls preload="metadata" src="${escapeHtml(defaultSrc)}" poster="${escapeHtml(movie.poster)}"></video>`
        : `<p style="color: var(--text-muted); margin-bottom: 12px;">Video fayl biriktirilmagan.</p>`
    }
    <div class="hero-meta" style="margin-bottom: 10px;">
      <span class="pill">★ ${movie.rating}</span>
      <span class="pill">${escapeHtml(movie.genre)}</span>
      <span class="pill">${escapeHtml(movie.mood)}</span>
      <span class="pill">${escapeHtml(movie.duration)}</span>
    </div>
    <p style="color: #cbd5e1;">${escapeHtml(movie.description)}</p>
    ${factsHtml}

    <div class="comments-box">
      <h4>Izohlar va baholar</h4>
      <form class="comment-form" id="commentForm">
        <div class="form-row">
          <label style="font-size: 0.88rem;">
            Baho:
            <select id="commentRating" class="select" style="width: auto; margin-left: 6px;">
              <option value="5">★★★★★ (5)</option>
              <option value="4">★★★★☆ (4)</option>
              <option value="3">★★★☆☆ (3)</option>
              <option value="2">★★☆☆☆ (2)</option>
              <option value="1">★☆☆☆☆ (1)</option>
            </select>
          </label>
          <label style="font-size: 0.88rem; display: inline-flex; align-items: center; gap: 6px;">
            <input type="checkbox" id="commentSpoiler" />
            Spoiler bor
          </label>
        </div>
        <textarea
          id="commentText"
          class="textarea"
          rows="3"
          maxlength="2000"
          placeholder="Film haqida fikringizni yozing..."
          required
        ></textarea>
        <button type="submit" class="btn btn-primary" style="justify-self: start;">Izoh qoldirish</button>
      </form>
      <div id="commentsList">Izohlar yuklanmoqda...</div>
    </div>
  `;

  const player = document.getElementById("moviePlayer");
  const tabFull = document.getElementById("tabFullVideo");
  const tabTrailer = document.getElementById("tabTrailer");

  if (tabFull && tabTrailer && player) {
    tabFull.addEventListener("click", () => {
      player.src = movie.video;
      player.load();
      tabFull.className = "btn btn-primary";
      tabTrailer.className = "btn btn-ghost";
    });
    tabTrailer.addEventListener("click", () => {
      player.src = movie.trailerUrl;
      player.load();
      tabTrailer.className = "btn btn-primary";
      tabFull.className = "btn btn-ghost";
    });
  }

  document.getElementById("commentForm").addEventListener("submit", handleCommentSubmit);
  document.getElementById("movieModal").classList.add("open");
  await loadComments(movieId);
}

function renderComments(comments) {
  const list = document.getElementById("commentsList");
  if (!comments.length) {
    list.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem;">Hali izohlar yo'q. Birinchi bo'lib fikr bildiring!</p>`;
    return;
  }

  list.innerHTML = comments
    .map((c, idx) => {
      const stars = "★".repeat(c.rating) + "☆".repeat(Math.max(0, 5 - c.rating));
      const bodyHtml = c.spoiler
        ? `<div class="spoiler-box" id="spoiler-${idx}">
             <strong>⚠ Spoiler:</strong>
             <button
               type="button"
               style="text-decoration: underline; margin-left: 6px; color: #fda4af;"
               onclick="revealSpoiler('${idx}', \`${escapeHtml(c.text).replace(/`/g, "&#96;")}\`)"
             >Ko'rsatish</button>
           </div>`
        : `<p style="font-size: 0.92rem;">${escapeHtml(c.text)}</p>`;

      return `
        <div class="comment-item">
          <div class="comment-head">
            <span><strong>${escapeHtml(c.author)}</strong> • <span style="color: var(--gold);">${stars}</span></span>
            <span>${escapeHtml(c.time)}</span>
          </div>
          ${bodyHtml}
        </div>
      `;
    })
    .join("");
}

function revealSpoiler(idx, text) {
  const el = document.getElementById(`spoiler-${idx}`);
  if (el) {
    el.outerHTML = `<p style="font-size: 0.92rem;">${text}</p>`;
  }
}

async function loadComments(movieId) {
  try {
    const data = await apiFetch(`/movies/${movieId}/comments/`);
    renderComments(data.comments || []);
  } catch (err) {
    document.getElementById("commentsList").innerHTML = `<p style="color: #fda4af;">${escapeHtml(err.message)}</p>`;
  }
}

async function handleCommentSubmit(e) {
  e.preventDefault();
  if (!state.user) {
    showToast("Izoh yozish uchun avval tizimga kiring.", "error");
    openAuthModal("login");
    return;
  }

  const movieId = state.activeMovieId;
  const rating = Number(document.getElementById("commentRating").value);
  const text = document.getElementById("commentText").value.trim();
  const spoiler = document.getElementById("commentSpoiler").checked;

  try {
    const data = await apiFetch(`/movies/${movieId}/comments/`, {
      method: "POST",
      body: JSON.stringify({ rating, text, spoiler }),
    });
    document.getElementById("commentText").value = "";
    document.getElementById("commentSpoiler").checked = false;
    renderComments(data.comments || []);
    showToast("Izoh qo'shildi");
  } catch (err) {
    showToast(err.message, "error");
  }
}

function openAuthModal(mode) {
  state.authMode = mode;
  const isRegister = mode === "register";
  document.getElementById("authModalTitle").textContent = isRegister ? "Ro'yxatdan o'tish" : "Tizimga kirish";
  document.getElementById("authSubmitBtn").textContent = isRegister ? "Ro'yxatdan o'tish" : "Kirish";
  document.getElementById("nameFieldWrap").style.display = isRegister ? "block" : "none";
  document.getElementById("authForm").reset();
  document.getElementById("authModal").classList.add("open");
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const username = document.getElementById("authUsername").value.trim();
  const password = document.getElementById("authPassword").value;
  const name = document.getElementById("authName").value.trim();

  try {
    if (state.authMode === "register") {
      await apiFetch("/register/", {
        method: "POST",
        body: JSON.stringify({ username, password, name }),
      });
      showToast("Muvaffaqiyatli ro'yxatdan o'tdingiz!");
    } else {
      await apiFetch("/login/", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      showToast("Tizimga kirdingiz!");
    }
    document.getElementById("authModal").classList.remove("open");
    await refreshMe();
    renderHero();
    renderMovies();
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function handleLogout() {
  try {
    await apiFetch("/logout/", { method: "POST" });
    state.onlyWatchlist = false;
    document.getElementById("btnWatchlistFilter").classList.remove("active");
    await refreshMe();
    renderHero();
    renderMovies();
    showToast("Tizimdan chiqildi");
  } catch (err) {
    showToast(err.message, "error");
  }
}

async function refreshMe() {
  const meData = await apiFetch("/me/");
  state.user = meData.user;
  state.watchlist = new Set(meData.watchlist || []);
  renderAuthArea();
}

function initCinemaFx() {
  const canvas = document.getElementById("cinemaFxCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  const goldStars = Array.from({ length: 70 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 1.9 + 0.6,
    vx: (Math.random() - 0.5) * 0.22,
    vy: -Math.random() * 0.3 - 0.06,
    phase: Math.random() * Math.PI * 2,
    speed: Math.random() * 0.035 + 0.015,
  }));

  const sparks = [];

  function burst(x, y) {
    for (let i = 0; i < 36; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 9.5 + 3;
      const isGold = Math.random() < 0.3;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        size: Math.random() * 2.8 + 1.2,
        alpha: 1,
        decay: Math.random() * 0.025 + 0.016,
        color: isGold ? "#ffd166" : "#ff1843",
      });
    }
  }

  document.addEventListener("pointerdown", e => {
    if (e.target.closest("button, .btn, .watchlist-btn, .close-btn")) {
      burst(e.clientX, e.clientY);
    }
  });

  function loop() {
    ctx.clearRect(0, 0, width, height);

    for (const s of goldStars) {
      s.x += s.vx;
      s.y += s.vy;
      s.phase += s.speed;
      if (s.y < -10) {
        s.y = height + 10;
        s.x = Math.random() * width;
      }
      if (s.x < -10) s.x = width + 10;
      if (s.x > width + 10) s.x = -10;

      const alpha = 0.25 + ((Math.sin(s.phase) + 1) / 2) * 0.65;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#ffd166";
      ctx.shadowColor = "rgba(255, 209, 102, 0.85)";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.965;
      p.vy = p.vy * 0.965 + 0.14;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.strokeStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 1.6, p.y - p.vy * 1.6);
      ctx.stroke();
      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  loop();
}

async function init() {
  initCinemaFx();

  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.close).classList.remove("open");
    });
  });

  document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", e => {
      if (e.target === backdrop) backdrop.classList.remove("open");
    });
  });

  document.getElementById("authForm").addEventListener("submit", handleAuthSubmit);

  document.getElementById("searchInput").addEventListener("input", e => {
    state.search = e.target.value;
    renderMovies();
  });

  document.getElementById("genreFilter").addEventListener("change", e => {
    state.genre = e.target.value;
    renderMovies();
  });

  document.getElementById("moodFilter").addEventListener("change", e => {
    state.mood = e.target.value;
    renderMovies();
  });

  document.getElementById("btnWatchlistFilter").addEventListener("click", e => {
    if (!state.user) {
      showToast("Saqlanganlarni ko'rish uchun tizimga kiring.", "error");
      openAuthModal("login");
      return;
    }
    state.onlyWatchlist = !state.onlyWatchlist;
    e.currentTarget.classList.toggle("active", state.onlyWatchlist);
    document.getElementById("catalogTitle").textContent = state.onlyWatchlist
      ? "Saqlangan filmlar (Watchlist)"
      : "Filmlar katalogi";
    renderMovies();
  });

  try {
    const [, moviesData] = await Promise.all([refreshMe(), apiFetch("/movies/")]);
    state.movies = moviesData.movies || [];
    state.genres = moviesData.genres || [];
    state.moods = moviesData.moods || [];

    populateFilters();
    renderHero();
    renderMovies();
  } catch (err) {
    showToast(err.message, "error");
    document.getElementById("movieCount").textContent = "Ma'lumot yuklanmadi";
  }
}

init();