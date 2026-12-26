(() => {
  const cfg = window.INVITATION_CONFIG;
  const params = new URLSearchParams(window.location.search);
  const guestNameParam = (params.get("to") || "").trim();
  const guestKeyParam = (params.get("k") || "").trim();

  let ytPlayer = null;
  let ytReady = false;
  let pendingPlay = false;
  let isPlaying = false;
  let toastTimer = null;

  /* ---------- Populate Data dari config.js ---------- */
  function hydrateContent() {
    if (guestNameParam) {
      document.getElementById("cover-guest-name").textContent = guestNameParam;
      document.getElementById("rsvp-nama").value = guestNameParam;
      document.getElementById("cover-guest-box").classList.remove("hidden");
    }

    document.getElementById("bride-nick").textContent = cfg.mempelai.wanita.panggilan;
    document.getElementById("bride-full").textContent = cfg.mempelai.wanita.namaLengkap;
    document.getElementById("bride-parents").textContent = cfg.mempelai.wanita.orangTua;
    document.getElementById("bride-address").textContent = cfg.mempelai.wanita.alamat;

    document.getElementById("groom-nick").textContent = cfg.mempelai.pria.panggilan;
    document.getElementById("groom-full").textContent = cfg.mempelai.pria.namaLengkap;
    document.getElementById("groom-parents").textContent = cfg.mempelai.pria.orangTua;
    document.getElementById("groom-address").textContent = cfg.mempelai.pria.alamat;

    document.getElementById("hero-date").textContent = cfg.acara.tanggalTampil;
    document.getElementById("hero-photo").src = cfg.heroPhoto;

    document.getElementById("std-day-num").textContent = cfg.acara.tanggalAngka;
    document.getElementById("std-month").textContent = cfg.acara.bulan;
    document.getElementById("std-year").textContent = cfg.acara.tahun;
    document.getElementById("std-day-name").textContent = cfg.acara.hari;

    const eventWrap = document.getElementById("event-cards");
    eventWrap.textContent = "";
    cfg.acara.sesi.forEach((s) => {
      const card = document.createElement("div");
      card.className = "event-card";
      const h3 = document.createElement("h3");
      h3.textContent = s.judul;
      const pDate = document.createElement("p");
      pDate.className = "ev-date";
      pDate.textContent = s.tanggal;
      const pTime = document.createElement("p");
      pTime.className = "ev-time";
      pTime.textContent = s.jam;
      const pNote = document.createElement("p");
      pNote.className = "ev-note";
      pNote.textContent = s.ketWaktu;
      card.append(h3, pDate, pTime, pNote);
      eventWrap.appendChild(card);
    });

    const addrEl = document.getElementById("event-address");
    addrEl.textContent = "";
    cfg.acara.alamat.split("\n").forEach((line, idx) => {
      if (idx > 0) addrEl.appendChild(document.createElement("br"));
      addrEl.appendChild(document.createTextNode(line));
    });

    document.getElementById("maps-btn").href = cfg.acara.mapsUrl;

    const cal = cfg.acara.kalender;
    const calUrl =
      "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      `&text=${encodeURIComponent(cal.judul)}` +
      `&dates=${cal.mulaiUtc}/${cal.selesaiUtc}` +
      `&details=${encodeURIComponent(cal.detail)}` +
      `&location=${encodeURIComponent(cal.lokasi)}`;
    document.getElementById("calendar-btn").href = calUrl;

    // Galeri
    const galWrap = document.getElementById("gallery-grid");
    galWrap.textContent = "";
    cfg.galeri.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gallery-item" + (item.wide ? " is-wide" : "");
      btn.setAttribute("aria-label", item.alt);
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.alt;
      img.loading = "lazy";
      btn.appendChild(img);
      btn.addEventListener("click", () => openLightbox(item.src, item.alt));
      galWrap.appendChild(btn);
    });

    // Kartu E-Amplop
    const giftWrap = document.getElementById("gift-cards");
    giftWrap.textContent = "";
    cfg.amplopDigital.forEach((item) => {
      const card = document.createElement("div");
      card.className = "gift-card";

      const info = document.createElement("div");
      info.className = "gift-info";

      const bank = document.createElement("p");
      bank.className = "gift-bank";
      bank.textContent = item.bank;

      const val = document.createElement("p");
      val.className = "gift-value";
      val.textContent = item.nilai;

      info.append(bank, val);

      if (item.atasNama) {
        const holder = document.createElement("p");
        holder.className = "gift-holder";
        holder.textContent = item.atasNama;
        info.appendChild(holder);
      }

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "pill-btn gift-copy-btn";
      copyBtn.textContent = "Salin";
      copyBtn.addEventListener("click", () => copyText(item.nilai, copyBtn));

      card.append(info, copyBtn);
      giftWrap.appendChild(card);
    });
  }

  /* ---------- YouTube Background Music ---------- */
  function loadYouTubeApi() {
    if (!cfg.youtubeVideoId) return;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  window.onYouTubeIframeAPIReady = () => {
    ytPlayer = new YT.Player("yt-player", {
      height: "1",
      width: "1",
      videoId: cfg.youtubeVideoId,
      playerVars: {
        autoplay: 0,
        controls: 0,
        loop: 1,
        playlist: cfg.youtubeVideoId,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          ytReady = true;
          if (pendingPlay) {
            playMusic();
          }
        },
        onStateChange: (e) => {
          if (e.data === YT.PlayerState.ENDED) {
            e.target.playVideo();
          } else if (e.data === YT.PlayerState.PLAYING) {
            setMusicUi(true);
          } else if (e.data === YT.PlayerState.PAUSED) {
            setMusicUi(false);
          }
        },
      },
    });
  };

  function playMusic() {
    if (ytReady && ytPlayer && typeof ytPlayer.playVideo === "function") {
      try {
        ytPlayer.unMute();
        ytPlayer.setVolume(70);
        ytPlayer.playVideo();
        setMusicUi(true);
        pendingPlay = false;
      } catch {
        setMusicUi(false);
      }
    } else {
      pendingPlay = true;
    }
  }

  function pauseMusic() {
    if (ytReady && ytPlayer && typeof ytPlayer.pauseVideo === "function") {
      ytPlayer.pauseVideo();
      setMusicUi(false);
    }
  }

  function setMusicUi(playing) {
    isPlaying = playing;
    const fab = document.getElementById("music-toggle");
    fab.classList.toggle("is-playing", playing);
  }

  /* ---------- Cover & Envelope Opening Transition ---------- */
  function setupOpening() {
    const openBtn = document.getElementById("open-letter-btn");
    const cover = document.getElementById("cover-screen");
    const overlay = document.getElementById("transition-overlay");
    const main = document.getElementById("invitation-wrapper");
    const musicFab = document.getElementById("music-toggle");

    openBtn.addEventListener("click", () => {
      playMusic();
      cover.classList.add("is-leaving");
      overlay.classList.add("is-active");

      setTimeout(() => {
        overlay.classList.remove("is-active");
        document.body.classList.remove("locked");
        main.setAttribute("aria-hidden", "false");
        musicFab.classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: "instant" });
        observeReveals();
      }, 1150);
    });

    musicFab.addEventListener("click", () => {
      if (isPlaying) pauseMusic();
      else playMusic();
    });
  }

  /* ---------- Scroll Reveal ---------- */
  function observeReveals() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    items.forEach((el) => io.observe(el));
  }

  /* ---------- Countdown ---------- */
  function startCountdown() {
    const target = new Date(cfg.acara.tanggalCountdown).getTime();
    const pad = (n) => String(n).padStart(2, "0");

    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);

      document.getElementById("cd-days").textContent = pad(days);
      document.getElementById("cd-hours").textContent = pad(hours);
      document.getElementById("cd-minutes").textContent = pad(minutes);
      document.getElementById("cd-seconds").textContent = pad(seconds);
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Clipboard & Toast ---------- */
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 2200);
  }

  async function copyText(text, btn) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("fallback");
      }
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    const prev = btn.textContent;
    btn.textContent = "Tersalin";
    showToast("Berhasil disalin!");
    setTimeout(() => {
      btn.textContent = prev;
    }, 1800);
  }

  /* ---------- Lightbox ---------- */
  function openLightbox(src, alt) {
    document.getElementById("lightbox-img").src = src;
    document.getElementById("lightbox-img").alt = alt;
    document.getElementById("lightbox").classList.remove("hidden");
  }

  function setupLightbox() {
    const lb = document.getElementById("lightbox");
    const closeBtn = document.getElementById("lightbox-close");
    closeBtn.addEventListener("click", () => lb.classList.add("hidden"));
    lb.addEventListener("click", (e) => {
      if (e.target === lb) lb.classList.add("hidden");
    });
  }

  /* ---------- RSVP & Wishes (Google Sheets + Apps Script) ---------- */
  function formatRelativeDate(isoStr) {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  function renderWishes(items) {
    const list = document.getElementById("wishes-list");
    list.textContent = "";

    if (!items || items.length === 0) {
      const p = document.createElement("p");
      p.className = "wishes-empty";
      p.textContent = "Belum ada ucapan. Jadilah yang pertama mengirim doa!";
      list.appendChild(p);
      return;
    }

    items.forEach((w) => {
      const card = document.createElement("div");
      card.className = "wish-card";

      const head = document.createElement("div");
      head.className = "wish-head";

      const author = document.createElement("div");
      author.className = "wish-author";

      const badge = document.createElement("span");
      const isHadir = w.status === "Hadir";
      badge.className = "status-badge " + (isHadir ? "is-hadir" : "is-tidak");
      badge.setAttribute("aria-label", w.status);
      badge.textContent = isHadir ? "✓" : "✕";

      const nameEl = document.createElement("span");
      nameEl.textContent = w.nama;

      author.append(badge, nameEl);

      const timeEl = document.createElement("span");
      timeEl.className = "wish-time";
      timeEl.textContent = formatRelativeDate(w.waktu);

      head.append(author, timeEl);

      const body = document.createElement("p");
      body.className = "wish-body";
      body.textContent = w.ucapan;

      card.append(head, body);
      list.appendChild(card);
    });
  }

  async function loadRsvpData() {
    if (!cfg.gasUrl) {
      renderWishes([]);
      return;
    }
    try {
      const res = await fetch(cfg.gasUrl, { method: "GET" });
      const data = await res.json();
      if (!data.ok) throw new Error("fetch failed");
      document.getElementById("stat-hadir").textContent = data.stats.hadir ?? 0;
      document.getElementById("stat-tidak").textContent = data.stats.tidakHadir ?? 0;
      document.getElementById("stat-orang").textContent = data.stats.totalOrang ?? 0;
      renderWishes(data.ucapan || []);
    } catch {
      const list = document.getElementById("wishes-list");
      list.textContent = "";
      const p = document.createElement("p");
      p.className = "wishes-empty";
      p.textContent = "Ucapan belum dapat dimuat saat ini.";
      list.appendChild(p);
    }
  }

  function setupRsvp() {
    const form = document.getElementById("rsvp-form");
    const jumlahWrap = document.getElementById("rsvp-jumlah-wrap");
    const feedback = document.getElementById("rsvp-feedback");
    const submitBtn = document.getElementById("rsvp-submit-btn");

    form.querySelectorAll('input[name="status"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        const isHadir = form.querySelector('input[name="status"]:checked').value === "Hadir";
        jumlahWrap.classList.toggle("hidden", !isHadir);
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      feedback.className = "form-feedback";

      const nama = document.getElementById("rsvp-nama").value.trim();
      const status = form.querySelector('input[name="status"]:checked').value;
      const jumlah = Number(document.getElementById("rsvp-jumlah").value) || 1;
      const ucapan = document.getElementById("rsvp-ucapan").value.trim();

      if (!nama) {
        feedback.textContent = "Mohon isi nama tamu terlebih dahulu.";
        feedback.classList.add("is-err");
        return;
      }

      if (!cfg.gasUrl) {
        feedback.textContent = "URL Google Apps Script belum dipasang di js/config.js.";
        feedback.classList.add("is-err");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Mengirim...";

      try {
        const res = await fetch(cfg.gasUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            mode: "rsvp",
            guestKey: guestKeyParam || nama.toLowerCase(),
            nama,
            status,
            jumlah: status === "Hadir" ? jumlah : 0,
            ucapan,
            website: (document.getElementById("rsvp-website")?.value || "").trim(),
          }),
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.message || "Gagal mengirim");

        feedback.textContent = data.message || "Terima kasih, konfirmasi berhasil dikirim.";
        feedback.classList.add("is-ok");
        document.getElementById("rsvp-ucapan").value = "";
        await loadRsvpData();
      } catch {
        feedback.textContent = "Gagal mengirim RSVP. Silakan coba lagi.";
        feedback.classList.add("is-err");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Kirim Konfirmasi";
      }
    });
  }

  /* ---------- E-Amplop Toggle & Konfirmasi Opsional ---------- */
  function setupGift() {
    const toggleBtn = document.getElementById("toggle-gift-btn");
    const panel = document.getElementById("gift-panel");
    const confirmToggle = document.getElementById("toggle-gift-confirm");
    const confirmForm = document.getElementById("gift-confirm-form");
    const feedback = document.getElementById("gift-feedback");

    toggleBtn.addEventListener("click", () => {
      const open = panel.classList.toggle("is-open");
      toggleBtn.setAttribute("aria-expanded", String(open));
    });

    confirmToggle.addEventListener("click", () => {
      confirmForm.classList.toggle("hidden");
    });

    confirmForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      feedback.className = "form-feedback";
      const bank = document.getElementById("gift-bank").value;
      const pengirim = document.getElementById("gift-sender").value.trim();

      if (!bank || !pengirim) {
        feedback.textContent = "Pilih tujuan dan isi atas nama pengirim.";
        feedback.classList.add("is-err");
        return;
      }
      if (!cfg.gasUrl) {
        feedback.textContent = "URL Google Apps Script belum dipasang.";
        feedback.classList.add("is-err");
        return;
      }

      try {
        const res = await fetch(cfg.gasUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            mode: "gift",
            guestKey: guestKeyParam || pengirim.toLowerCase(),
            nama: guestNameParam || pengirim,
            bank,
            pengirim,
          }),
        });
        const data = await res.json();
        if (!data.ok) throw new Error();
        feedback.textContent = "Terima kasih, konfirmasi tanda kasih tercatat.";
        feedback.classList.add("is-ok");
        confirmForm.reset();
      } catch {
        feedback.textContent = "Gagal mencatat konfirmasi. Coba lagi.";
        feedback.classList.add("is-err");
      }
    });
  }

  /* ---------- Init ---------- */
  hydrateContent();
  loadYouTubeApi();
  setupOpening();
  startCountdown();
  setupLightbox();
  setupRsvp();
  setupGift();
  loadRsvpData();
})();