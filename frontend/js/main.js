// APPLICATION URL
const BACKEND = "https://yt-analyzer-p56w.onrender.com";

const form = document.querySelector("#form");
const urlInput = document.querySelector("#url");
const runBtn = document.querySelector("#run");
const loadingEl = document.querySelector("#loading");
const errorEl = document.querySelector("#error");
const resultEl = document.querySelector("#result");

let clientId = localStorage.getItem("clientId");
if (!clientId) {
  clientId = crypto.randomUUID();
  localStorage.setItem("clientId", clientId);
}

// Labels and short explanations for each result.
// Keep these honest: the score comes from negative comments (80%)
// and the title model (20%). It doesn't watch the video.
const VERDICT = {
  clickbait: {
    label: "Likely clickbait",
    explain: "A lot of the comments are negative. Sometimes that means viewers felt the title was misleading, but it can have other reasons too."
  },
  neutral: {
    label: "Mixed",
    explain: "Some comments are negative, some aren't. Not enough to say much either way."
  },
  relevant: {
    label: "Looks fine",
    explain: "Most comments aren't negative, and nothing here points to clickbait."
  }
};

const NO_COMMENTS_TEXT =
  "We couldn't read any comments for this video, so only the title was checked. In this case the score can't go above 20.";

const SOURCE = {
  database: "Saved result (analyzed in the last 10 days)",
  youtube_api_and_nlp: "New analysis"
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Sets text only if the element exists on the page.
function setText(selector, value) {
  const el = document.querySelector(selector);
  if (el) el.textContent = value;
  return el;
}

function toggle(selector, show) {
  const el = document.querySelector(selector);
  if (el) el.classList.toggle("hidden", !show);
}

function formatNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString("en-US") : "";
}

function showError(message) {
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function hideError() {
  errorEl.classList.add("hidden");
}

// Turns a failed response into a message people can understand.
async function readError(response) {
  if (response.status === 429) {
    return "Too many requests. Please wait a minute and try again.";
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // not JSON (for example a proxy error page)
  }

  if (data && data.detail) {
    if (Array.isArray(data.detail) && data.detail[0]?.msg) {
      return "That doesn't look like a valid link. Please paste a full YouTube URL.";
    }
    if (typeof data.detail === "string") {
      if (data.detail === "Invalid video url") {
        return "We couldn't find a video ID in that link. Please check it and try again.";
      }
      if (data.detail === "Video not found") {
        return "We couldn't find that video. It might be private or deleted.";
      }
      return data.detail;
    }
  }

  return "Something went wrong on the server. Please try again in a bit.";
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const url = urlInput.value.trim();
  if (!url) {
    showError("Please paste a YouTube video link first.");
    return;
  }

  hideError();
  resultEl.classList.add("hidden");
  loadingEl.classList.add("visible");
  runBtn.disabled = true;

  const MIN_LOADING_TIME = 600;
  try {
    let response;
    try {
      [response] = await Promise.all([
        fetch(`${BACKEND}/analyze`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Client-ID": clientId
          },
          body: JSON.stringify({ video_url: url })
        }),
        sleep(MIN_LOADING_TIME)
      ]);
    } catch {
      // fetch only throws when the server can't be reached at all
      throw new Error("Couldn't reach the server. It may be starting up, so try again in a few seconds.");
    }

    if (!response.ok) {
      throw new Error(await readError(response));
    }

    const data = await response.json();
    displayResults(data);
    urlInput.value = "";
  } catch (err) {
    showError(err.message);
  } finally {
    loadingEl.classList.remove("visible");
    runBtn.disabled = false;
  }
});

function displayResults(data) {
  const results = data.analyze_results || {};
  const video = data.video_info || {};
  const verdict = results.overall_sentiment;
  const score = Math.round(Number(results.clickbait_score) || 0);
  const meta = VERDICT[verdict] || { label: "Unknown", explain: "We couldn't make sense of this result." };

  // Colors and the score bar are handled in CSS using these two values.
  resultEl.dataset.verdict = verdict || "unknown";
  resultEl.style.setProperty("--score", score);

  // video
  setText("#videoTitle", video.title || "");
  const channel = video.channel_title || "";
  setText("#channel", channel);
  toggle("#channel", Boolean(channel));

  // score + verdict
  setText("#score", score);
  setText("#verdict", meta.label);

  // Fresh analyses tell us how many comments were read.
  // Cached results don't, so we only show the note when we know.
  const commentCount = data.comments_count_retrieved;
  const noComments = commentCount === 0;
  setText("#explain", noComments ? NO_COMMENTS_TEXT : meta.explain);

  // details
  setText("#source", SOURCE[data.source] || data.source || "");

  if (typeof commentCount === "number" && commentCount > 0) {
    setText("#comments", formatNumber(commentCount));
    toggle("#commentsMeta", true);
  } else {
    toggle("#commentsMeta", false);
  }

  resultEl.classList.remove("hidden");
}
