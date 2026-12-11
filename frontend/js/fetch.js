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

function showError(errorEl, message) {
  document.querySelector("#list").replaceChildren();
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function showEmpty(list) {
  const empty = document.createElement("p");
  empty.id = "no-data";
  empty.textContent = "No videos have been analyzed this week yet.";
  list.replaceChildren(empty);
}

function buildCard(video, index) {
  const score = Math.round(Number(video.clickbait_score) || 0);
  const verdict = verdictFor(score);

  // The whole card links to the video on YouTube.
  const card = document.createElement("a");
  card.className = "card";
  card.href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.video_id)}`;
  card.target = "_blank";
  card.rel = "noopener";
  card.dataset.verdict = verdict;
  card.style.setProperty("--score", score);

  const rank = document.createElement("span");
  rank.className = "rank";
  rank.textContent = index + 1;

  const thumb = document.createElement("img");
  thumb.className = "thumb";
  thumb.src = video.thumbnail_url;
  thumb.alt = "";
  thumb.loading = "lazy";
  // if the thumbnail can't load, show the empty gray box instead of a broken icon
  thumb.addEventListener("error", () => {
    thumb.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  }, { once: true });

  const body = document.createElement("div");
  body.className = "card-body";

  const title = document.createElement("h2");
  title.className = "card-title";
  title.textContent = video.title;

  const scoreBox = document.createElement("div");
  scoreBox.className = "card-score";

  const num = document.createElement("span");
  num.className = "score-num";
  num.textContent = score;

  const max = document.createElement("span");
  max.className = "score-max";
  max.textContent = "/100";

  const label = document.createElement("span");
  label.className = "score-label";
  label.textContent = LABELS[verdict];

  scoreBox.append(num, max, label);
  body.append(title, scoreBox);
  card.append(rank, thumb, body);
  return card;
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
    showError(errorEl, "Couldn't reach the server. It may be starting up, so try refreshing in a few seconds.");
    return;
  }

  if (response.status === 429) {
    showError(errorEl, "Too many requests. Please wait a minute and refresh.");
    return;
  }

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || !data) {
    showError(errorEl, "Couldn't load the rankings right now. Please try again later.");
    return;
  }

  if (!Array.isArray(data.rankings) || data.rankings.length === 0) {
    showEmpty(list);
    return;
  }

  const cards = data.rankings.map((video, i) => buildCard(video, i));
  list.replaceChildren(...cards);
});
