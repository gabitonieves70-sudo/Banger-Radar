// Banger Radar scoring v2 - the POST matters, not the account.
// Hard rules (from Settings): posted within N days, min views, min comments, min like rate,
// a real product, mostly-US comments, not saturated. Survivors get a Banger % (0-100).

const WEIGHTS = {
  buyIntent: 25,     // % of comments that want to buy
  engagement: 20,    // like rate, comment rate, comments-per-like, shares
  velocity: 15,      // views per hour since posted
  productFit: 20,    // Claude: wow factor, pain point/emotion, impulse price, markup, evergreen
  saturation: 10,    // few other pages / US ads on it
  margin: 10         // estimated supplier cost vs. sell price
};

const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const fmtK = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(n);

const { usStoreSignal, captionLooksUS } = require('./textcheck');

function analyze(v, S, now = Date.now()) {
  if (v.usStore === undefined) v = { ...v, usStore: usStoreSignal(v.handle, v.caption) };   // older saved scans
  const hours = Math.max(0.5, (now - new Date(v.postedAt).getTime()) / 36e5);
  const cb = v.comments_breakdown || {};
  const likeRate = v.likes / Math.max(1, v.views);
  const commentRate = v.comments / Math.max(1, v.views);
  const commentsPerLike = v.likes ? v.comments / v.likes : 0;
  const shareRate = (v.shares || 0) / Math.max(1, v.views);
  const viewsPerHour = v.views / hours;
  const competitors = (v.saturation?.copycatPages || 0) + (v.saturation?.usAds || 0);
  const margin = v.price && v.price.sell ? (v.price.sell - v.price.costHigh) / v.price.sell : null;

  // ---- hard rules, each with pass/fail so the site can show a checklist ----
  const rules = [
    { key: 'age', label: `Posted within ${S.maxAgeDays} days`, ok: hours <= S.maxAgeDays * 24, value: hours < 48 ? `${Math.round(hours)} hrs ago` : `${Math.round(hours / 24)} days ago` },
    { key: 'views', label: `${S.minViews.toLocaleString()}+ views`, ok: v.views >= S.minViews, value: v.views.toLocaleString() },
    { key: 'comments', label: `${S.minComments}+ comments`, ok: v.comments >= S.minComments, value: v.comments.toLocaleString() },
    { key: 'likes', label: `Like rate ${S.minLikeRatePct}%+`, ok: likeRate * 100 >= S.minLikeRatePct, value: (likeRate * 100).toFixed(1) + '%' },
    { key: 'product', label: 'Real physical product', ok: !v.notProduct, value: v.notProduct ? 'No (Claude)' : 'Yes' },
    // US: judged by the SELLER (US store handle / English caption aimed at the US). Viral reels get worldwide
    // comments even from US stores, so comment % only decides it in Strict US mode.
    { key: 'us', label: S.usStrict ? `${S.minUsPct}%+ US comments` : 'Sold to the US',
      ok: S.usStrict ? (cb.usShare == null ? null : cb.usShare * 100 >= S.minUsPct)
        : (v.usStore ? true : captionLooksUS(v.caption) >= 0.7 ? true : (cb.usShare == null ? null : cb.usShare * 100 >= S.minUsPct)),
      value: [v.usStore ? '🇺🇸 US store' : captionLooksUS(v.caption) >= 0.7 ? 'English caption' : 'non-English caption',
        cb.usShare == null ? null : Math.round(cb.usShare * 100) + '% US comments'].filter(Boolean).join(' · ') },
    { key: 'real', label: 'Numbers look real', ok: !(v.growth && v.growth.likesDropped), value: v.growth?.likesDropped ? `Likes dropped ${fmtK(v.growth.prevLikes)} → ${fmtK(v.likes)} (fake likes removed?)` : 'Yes' },
    { key: 'sat', label: `Not saturated (≤ ${S.maxCopycats})`, ok: competitors <= S.maxCopycats, value: `${v.saturation?.copycatPages || 0} pages · ${v.saturation?.usAds || 0} ads` }
  ];
  const fails = rules.filter(r => r.ok === false);

  // ---- score parts (0..1) ----
  // "Comment KITTY for the link" comments are people asking to buy, so they count (no penalty).
  // Growth since the last scan beats lifetime average when we have it.
  const growthPerHour = v.growth ? v.growth.viewsPerDay / 24 : null;
  const speed = growthPerHour != null ? Math.max(growthPerHour, viewsPerHour * 0.5) : viewsPerHour;
  const rising = (growthPerHour != null && growthPerHour >= 5000) || (hours <= 48 && viewsPerHour >= 5000);
  const parts = {
    // Tuned to real viral Instagram numbers: 5% like rate, 0.3% comment rate, 5 comments per 100 likes = full marks
    buyIntent: cb.buyIntent == null ? 0.3 + clamp(commentsPerLike / 0.05) * 0.3 : clamp(cb.buyIntent / 0.35),
    engagement: (clamp(likeRate / 0.05) + clamp(commentRate / 0.003) + clamp(commentsPerLike / 0.05) + (shareRate ? clamp(shareRate / 0.005) : 0.5)) / 4,
    velocity: clamp(Math.log10(Math.max(1, speed)) / 4),       // 10K views/hr = max
    productFit: v.productFit == null ? 0.5 : v.productFit,
    saturation: competitors === 0 ? 1 : clamp(1 - competitors / (S.maxCopycats + 1)),
    margin: margin == null ? 0.5 : clamp((margin - 0.4) / 0.35)
  };
  let score = 0;
  for (const k in WEIGHTS) score += parts[k] * WEIGHTS[k];
  score -= clamp((cb.redFlag || 0) / 0.2) * 15;
  score -= clamp(((cb.bait || 0) - 0.15) / 0.35) * 15;
  score = Math.round(clamp(score, 0, 100));

  const passed = fails.length === 0;
  const tier = !passed ? (fails.length === 1 && !v.notProduct ? 'close' : 'out') : score >= (S.bangerScore || 70) ? 'banger' : 'test';

  return {
    ...v, passed, fails: fails.map(f => f.label), rules, score, tier, parts, rising,
    stats: { hours, likeRate, commentRate, commentsPerLike, shareRate, viewsPerHour, growthPerHour, competitors, margin }
  };
}

module.exports = { analyze, WEIGHTS };
