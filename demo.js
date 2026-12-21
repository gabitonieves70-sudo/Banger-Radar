// Made-up examples so you can preview the site with /?demo. Never mixed with real finds.
const H = 36e5;

const raw = [
  { product: 'Self-stirring galaxy mug', label: 'super', score: 98, h: 22, views: 6800000, likes: 540000, comments: 41000, shares: 88000, niche: 'Kitchen', audience: 'Gift buyers, coffee lovers, 18-35', hook: 'Concept vs result', handle: 'cozycupco', burner: 'burner 3',
    why: '22 hours old with 540K likes and 41K comments. Comments are almost all "where do I buy this". Only 1 other page has it.', saturation: '1 other page', us: 'US store, English comments',
    variants: ['Color-changing version', 'Matching coaster set'], up: true },
  { product: 'Light-up dog raincoat', label: 'banger', score: 91, h: 26, views: 412000, likes: 38100, comments: 2240, shares: 5100, niche: 'Dogs', audience: 'Small-dog owners, "dog mom" crowd, 25-45', hook: 'Dog owners this is for you', handle: 'pawsyfinds', burner: 'burner 1',
    why: 'Comments are full of "link??" and "my chihuahua needs this". Night-walk safety plus cute = impulse buy. Only 1 other page posting it.', saturation: '1 other page, no US ads seen', us: 'English caption, US store handle',
    variants: ['Light-up cat harness', 'Reflective puffer vest', 'Matching owner + dog set'], up: true },
  { product: 'Cat window bubble hammock', label: 'banger', score: 87, h: 40, views: 268000, likes: 21400, comments: 1310, shares: 2900, niche: 'Cats', audience: 'Indoor-cat owners, apartment renters', hook: 'Concept vs result', handle: 'whiskerwonders.shop', burner: 'burner 2',
    why: 'Concept vs result hook lands. People tagging friends and asking weight limits = real buyers.', saturation: '2 pages', us: 'Mostly US comments',
    variants: ['Double-decker bubble', 'Suction-cup bird feeder combo'] },
  { product: 'Galaxy ceiling projector for kids', label: 'banger', score: 82, h: 52, views: 156000, likes: 9800, comments: 640, shares: 1200, niche: 'Kids', audience: 'Parents of toddlers, gift buyers', hook: 'What people think we sell vs', handle: 'dreamynights.co', burner: 'burner 3',
    why: 'Strong Christmas gift angle, lots of "ordering for my niece".', saturation: '3 pages', us: 'English caption',
    variants: ['Ocean wave version', 'Dino night light'] },
  { product: 'Magnetic car phone halo', label: 'rising', score: 74, h: 5, views: 18200, likes: 1450, comments: 96, shares: 210, niche: 'Car', audience: 'Car guys, rideshare drivers', hook: '1980 vs 2026', handle: 'driveclean.us', burner: 'burner 1',
    why: '5 hours old and already 3.6K views/hour. Comments asking "does it fit iPhone 17".', saturation: 'None seen', us: 'US store handle',
    variants: ['Wireless charging version', 'Vent clip glow ring'] },
  { product: 'Star Wars-style light saber chopsticks', label: 'rising', score: 69, h: 3, views: 9100, likes: 880, comments: 41, shares: 160, niche: 'Kitchen', audience: 'Star Wars fans, gift buyers', hook: 'Star Wars fans this is for you', handle: 'glowgrub', burner: 'burner 2',
    why: '3 hours, 3K views/hour, 9.7% like rate. Funny gift product, early.', saturation: 'None seen', us: 'English caption',
    variants: ['Glow BBQ tongs', 'Kids training chopsticks'] },
  { product: 'Self-heating baby bottle', label: 'rising', score: 71, h: 8, views: 26400, likes: 2100, comments: 133, shares: 410, niche: 'Baby', audience: 'New moms, 24-38', hook: 'Moms this is for you', handle: 'tinytummy.shop', burner: 'burner 3',
    why: 'Pain point product, moms asking price in comments.', saturation: '1 page', us: 'US comments' },
  { product: 'Heated golf hand warmer', label: 'cooled', score: 58, h: 60, views: 31000, likes: 1100, comments: 47, shares: 60, niche: 'Outdoors', audience: 'Golfers, men 35-60', hook: 'Men this is for you', handle: 'fairwaygear', burner: 'burner 1',
    why: 'Was rising yesterday, stalled at 31K views.', saturation: '4 pages', us: 'English caption' }
];


// Extra made-up finds so pages fill up like real use.
const more = [
  ['LED galaxy shower head', 'super', 96, 30, 5200000, 610000, 36000, 'Home', 'Teens, apartment renters', 'What people think we sell vs', 'glowshower.co', 'burner 2'],
  ['Dog paw cleaner cup', 'banger', 89, 33, 380000, 31000, 1900, 'Dogs', 'Dog owners with muddy yards', 'Dog owners this is for you', 'muddypaws.us', 'burner 1'],
  ['Mini waffle bites maker', 'banger', 85, 47, 290000, 22000, 1400, 'Kitchen', 'Moms, brunch lovers', 'Concept vs result', 'brunchbuddy', 'burner 2'],
  ['Kids dino walkie talkies', 'banger', 84, 28, 240000, 18000, 990, 'Kids', 'Parents of boys 4-9', 'Boys this is for you', 'dinotalk.shop', 'burner 3'],
  ['Car seat gap organizer LED', 'banger', 80, 70, 175000, 12000, 610, 'Car', 'Car guys, commuters', '1980 vs 2026', 'cabincrew.us', 'burner 1'],
  ['Self-cleaning cat brush', 'banger', 78, 90, 140000, 9100, 540, 'Cats', 'Cat owners', 'Cat owners this is for you', 'purrfectgroom', 'burner 2'],
  ['Heated eyelash curler', 'banger', 76, 55, 120000, 8800, 420, 'Beauty', 'Women 18-34', 'Girls this is for you', 'lashlab.us', 'burner 3'],
  ['Moon lamp humidifier', 'rising', 73, 6, 21000, 1800, 88, 'Home', 'Gift buyers, teens', 'Expectation vs reality', 'lunamist', 'burner 1'],
  ['Pet hair roller 2.0', 'rising', 70, 4, 12500, 1100, 52, 'Pets', 'Pet owners', 'Pet owners this is for you', 'furgone.co', 'burner 2'],
  ['Gaming desk cable spine', 'rising', 66, 9, 19000, 1300, 47, 'Gaming', 'PC gamers 16-30', 'Gamers this is for you', 'setupking', 'burner 3'],
  ['Baby bath thermometer duck', 'rising', 64, 7, 11000, 900, 39, 'Baby', 'New parents', 'Moms this is for you', 'quackcheck', 'burner 1'],
  ['Christmas tree gnome lights', 'cooled', 55, 80, 44000, 1500, 61, 'Christmas', 'Holiday decorators', 'Expectation vs reality', 'gnomeglow', 'burner 2']
].map(([product, label, score, h, views, likes, comments, niche, audience, hook, handle, burner]) => ({
  product, label, score, h, views, likes, comments, shares: Math.round(likes / 8), niche, audience, hook, handle, burner,
  why: label === 'super' ? 'Exploding: about a day old with 500K+ likes, comments full of link requests.' : label === 'banger' ? 'Strong like and comment rates, people asking where to buy.' : label === 'rising' ? 'Early but growing fast for its age.' : 'Stalled after a quick start.',
  saturation: '1-2 pages', us: 'English caption, US comments', variants: ['Bundle of 2', 'Color variant']
}));
raw.push(...more);
// Some older finds for the Archive page, and a few favorites.
const old = [
  ['Pumpkin spice candle warmer', 'banger', 81, 9, 'Home'], ['Halloween fog pumpkin', 'super', 95, 10, 'Holiday'],
  ['Dog raincoat with hood', 'banger', 79, 11, 'Dogs'], ['Kids volcano night light', 'rising', 68, 12, 'Kids'],
  ['Cat tunnel bed', 'banger', 77, 8, 'Cats'], ['Car trunk organizer', 'banger', 74, 13, 'Car']
].map(([product, label, score, days, niche]) => ({ product, label, score, h: days * 24 + 20, foundDays: days, views: 150000, likes: 12000, comments: 700, shares: 4000, niche,
  audience: 'Gift buyers', hook: 'Concept vs result', handle: 'oldfinds.shop', burner: 'burner 2', why: 'Was strong last week.', saturation: '2 pages', us: 'US comments', variants: [] }));
old[0].fav = true;
raw.push(...old);
raw[1].fav = true; raw[3].fav = true;

// Potential bangers: brand-new products with only 1-2 videos on Instagram.
raw.push({ product: 'Self-stirring travel mug', label: 'potential', score: 78, h: 20, views: 0, likes: 3900, comments: 610, shares: 2100, niche: 'Kitchen', audience: 'Commuters, coffee lovers', hook: 'POV: your coffee stirs itself', handle: 'brewbuddyus', burner: 'burner 1', why: 'Never seen this product before; only one other video of it. 600+ comments asking for the link on a small page.', saturation: 'Only 1 video found', us: 'US slang in comments, USD prices' });
raw.push({ product: 'Glow-in-the-dark dog leash', label: 'potential', score: 74, h: 30, views: 0, likes: 2600, comments: 340, shares: 900, niche: 'Dogs', audience: 'Dog owners who walk at night', hook: 'Night walks just got safer', handle: 'nightpawsco', burner: 'burner 2', why: 'Brand-new product, 2 videos total on Instagram, comments full of "need this".', saturation: '2 videos found', us: 'US comments' });
// Same product from a second page (to show grouping), plus product types.
raw.push({ product: 'Dog paw cleaner cup', label: 'rising', score: 72, h: 9, views: 210000, likes: 6400, comments: 520, shares: 3900, niche: 'Dogs', audience: 'Dog owners', hook: 'Every dog owner needs this', handle: 'pawpatrolshop', burner: 'burner 3', why: 'Second page running the paw cup, also climbing.', saturation: '2 pages', us: 'US comments' });
const TYPE = { 'raincoat':'raincoat','hammock':'bed','projector':'projector','halo':'phone mount','chopsticks':'utensil','bottle':'bottle','warmer':'warmer','shower':'shower head','cup':'cleaner','waffle':'kitchen tool','walkie':'toy','organizer':'organizer','brush':'brush','curler':'beauty tool','humidifier':'humidifier','roller':'lint roller','spine':'cable organizer','thermometer':'thermometer','lights':'lights','mug':'mug','pumpkin':'decor','bed':'bed','light':'night light' };
const typeOf = p => { const w = p.toLowerCase().split(/\s+/); for (let i = w.length - 1; i >= 0; i--) for (const k in TYPE) if (w[i].startsWith(k)) return TYPE[k]; return w[w.length - 1]; };
const QUERIES = ['concept vs result', 'what people think we sell vs', 'dog owners this is for you', 'reels feed', 'every mom needs this', '1980 vs 2026', 'gamers this is for you', 'expectation vs reality'];

function demoFinds(now) {
  return raw.map((r, i) => {
    const pts = 5, hist = [];
    for (let k = 0; k < pts; k++) {
      const f = 0.35 + 0.65 * Math.pow(k / (pts - 1), r.label === 'cooled' ? 0.4 : 1.6 - (i % 3) * 0.3);
      hist.push({ t: new Date(now - (pts - 1 - k) * 5 * H).toISOString(), views: Math.round(r.views * f), likes: Math.round(r.likes * f), comments: Math.round(r.comments * f), label: r.label });
    }
    return {
      id: 'demo_' + i, platform: 'instagram', url: 'https://www.instagram.com/reel/DEMO' + (1000 + i) + '/', thumb: '',
      product: r.product, caption: r.hook + ' — Comment LINK if you want one 🔥', handle: r.handle,
      postedAt: new Date(now - r.h * H).toISOString(), views: r.views, likes: r.likes, comments: r.comments, shares: r.shares,
      label: r.label, score: r.score, niche: r.niche, audience: r.audience, hook: r.hook, why: r.why,
      variants: r.variants || [], saturation: r.saturation, us: r.us, query: QUERIES[i % QUERIES.length],
      productKey: r.product.toLowerCase(), productType: typeOf(r.product),
      videosSeen: r.label === 'potential' ? (i % 2 ? 2 : 1) : (i % 5 === 0 ? 1 : [6, 14, 3, 25, 9][i % 5]), uniqueNote: r.label === 'potential' ? 'Searched the product name and the comment keyword on Instagram' : '',
      intent: [72, 41, 58, 23, 66, 35, 80, 49][i % 8], intentNote: 'Lots of "LINK" and "how much?" comments',
      burner: r.burner, lastBurner: r.burner,
      foundAt: new Date(r.foundDays ? now - r.foundDays * 24 * H : now - Math.min(r.h, 6) * H - (i % 7) * 20 * H + i * 6e5).toISOString(),
      updatedAt: new Date(now - i * 9e5).toISOString(), fav: !!r.fav,
      upgradedAt: r.up ? new Date(now - 2 * H).toISOString() : undefined,
      feedback: i === 6 ? { type: 'not-banger', note: 'Comments are mostly tags, not buyers', at: new Date(now - 3 * H).toISOString() } : undefined,
      removed: i === 9 ? true : undefined, removedAt: i === 9 ? new Date(now - 5 * H).toISOString() : undefined,
      notes: i === 0 ? 'Ordered sample from supplier, $6.20 + $3 ship. Arrives Friday.' : i === 1 ? 'Test with dog-mom angle first' : '',
      history: hist
    };
  });
}

module.exports = { demoFinds };
