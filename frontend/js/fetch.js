// APPLICATION URL
const BACKEND = "https://yt-analyzer-p56w.onrender.com";

// Same thresholds the backend uses (backend/app/utils/get_score.py).
// The rankings endpoint only sends the score, so we work out the label here.
function verdictFor(score) {
  if (score >= 60) return "clickbait";
  if (score >= 40) return "neutral";
  return "relevant";
}

const LABELS = {
  clickbait: "Likely clickbait",
  neutral: "Mixed",
  relevant: "Looks fine"
};

function showError(list, errorEl, message) {
  list.setAttribute("aria-busy", "false");
  list.replaceChildren();
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function showEmpty(list) {
  list.setAttribute("aria-busy", "false");
  const item = document.createElement("li");
  item.id = "no-data";
  item.textContent = "No videos have been analyzed this week yet.";
  list.replaceChildren(item);
}

function buildCard(video) {
  const score = Math.round(Number(video.clickbait_score) || 0);
  const verdict = verdictFor(score);

  const item = document.createElement("li");

  // The whole card links to the video on YouTube.
  const card = document.createElement("a");
  card.className = "card";
  card.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.video_id)}`;
  card.target = "_blank";
  card.rel = "noopener noreferrer";
  card.dataset.verdict = verdict;
  card.style.setProperty("--score", score);

  const thumb = document.createElement("img");
  thumb.className = "thumb";
  thumb.src = video.thumbnail_url;
  thumb.alt = "";
  thumb.loading = "lazy";
  // if the thumbnail can't load, show the empty tinted box instead of a broken icon
  thumb.addEventListener("error", () => {
    thumb.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  }, { once: true });

  const body = document.createElement("div");
  body.className = "card-body";

  const title = document.createElement("h2");
  title.className = "card-title";
  title.textContent = video.title;

  const meta = document.createElement("div");
  meta.className = "card-meta";

  const label = document.createElement("span");
  label.className = "score-label";
  label.textContent = LABELS[verdict];

  const miniBar = document.createElement("span");
  miniBar.className = "mini-bar";
  miniBar.setAttribute("aria-hidden", "true");
  const miniFill = document.createElement("span");
  miniFill.className = "mini-bar-fill";
  miniBar.append(miniFill);

  meta.append(label, miniBar);
  body.append(title, meta);

  const scoreBox = document.createElement("div");
  scoreBox.className = "card-score";
  scoreBox.setAttribute("aria-label", `Score ${score} out of 100`);

  const num = document.createElement("span");
  num.className = "score-num";
  num.textContent = score;

  const max = document.createElement("span");
  max.className = "score-max";
  max.textContent = "/100";

  scoreBox.append(num, max);

  card.append(thumb, body, scoreBox);
  item.append(card);
  return item;
}

document.addEventListener("DOMContentLoaded", async () => {
  let clientId = localStorage.getItem("clientId");
  if (!clientId) {
    clientId = crypto.randomUUID();
    localStorage.setItem("clientId", clientId);
  }

  const list = document.querySelector("#list");
  const errorEl = document.querySelector("#error");

  let response;
  try {
    response = await fetch(`${BACKEND}/rankings`, {
      method: "GET",
      headers: { "X-Client-ID": clientId }
    });
  } catch {
    showError(list, errorEl, "Couldn't reach the server. It may be starting up, so try refreshing in a few seconds.");
    return;
  }

  if (response.status === 429) {
    showError(list, errorEl, "Too many requests. Please wait a minute and refresh.");
    return;
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data) {
    showError(list, errorEl, "Couldn't load the rankings right now. Please try again later.");
    return;
  }

  if (!Array.isArray(data.rankings) || data.rankings.length === 0) {
    showEmpty(list);
    return;
  }

  list.setAttribute("aria-busy", "false");
  const cards = data.rankings.map((video) => buildCard(video));
  list.replaceChildren(...cards);
});
