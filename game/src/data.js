// data.js — every countable thing in Tide Ledger lives here, so the title's
// numbers can be checked against the game: 6 fishing grounds, 4 dayparts,
// 32 species, 18 tackle upgrades, 12 feats, harbour orders, 4 weathers.
// Nothing in this file is decoration: each entry is reachable in play.

export const DAYPARTS = [
  { id: 'dawn', name: 'Dawn', icon: '◐', from: 5, to: 9, bite: 1.25,
    sky: ['#2e3a5c', '#c96f4a', '#f2c078'], sun: '#ffd9a0', sunY: 0.62, light: 0.72 },
  { id: 'day', name: 'Day', icon: '☀', from: 9, to: 17, bite: 1.0,
    sky: ['#3d7dc4', '#7db8dd', '#cfe9ef'], sun: '#fff3c4', sunY: 0.18, light: 1.0 },
  { id: 'dusk', name: 'Dusk', icon: '◑', from: 17, to: 20, bite: 1.3,
    sky: ['#3a2c5e', '#b5506a', '#f0a35e'], sun: '#ffb37a', sunY: 0.66, light: 0.66 },
  { id: 'night', name: 'Night', icon: '☾', from: 20, to: 29, bite: 0.85,
    sky: ['#0b1026', '#16224a', '#27406b'], sun: '#e8ecf5', sunY: 0.22, light: 0.42 },
];

export const WEATHERS = [
  { id: 'sunny', name: 'Sunny', icon: '☀', bite: 1.0, note: 'Clear water, honest bites.' },
  { id: 'breeze', name: 'Breeze', icon: '≋', bite: 1.1, note: 'A ripple on the surface hides your line.' },
  { id: 'rain', name: 'Rain', icon: '☂', bite: 1.35, note: 'Rain stirs the shallows — fish feed boldly.' },
  { id: 'fog', name: 'Fog', icon: '☁', bite: 0.8, note: 'Fog muffles the world; rare fish drift close.' },
];

// Six grounds. `scene` picks the painted backdrop; `unlock` is the angler
// rank needed; `depth` is how deep the water runs (0 shallow, 2 abyssal).
export const GROUNDS = [
  { id: 'pond', name: 'Dawnmere Pond', scene: 'pond', unlock: 1, depth: 0,
    tag: 'Still water, patient fish',
    desc: 'A mill-pond ringed with willows. Perch and carp cruise the lily pads at first light.' },
  { id: 'marsh', name: 'Reedfen Marsh', scene: 'marsh', unlock: 1, depth: 0,
    tag: 'Reeds, mud and ambush',
    desc: 'Shallow channels through whispering reeds. Pike lie in wait where the current slows.' },
  { id: 'pier', name: 'Gullharbour Pier', scene: 'pier', unlock: 2, depth: 1,
    tag: 'Salt, gulls and harbour silver',
    desc: 'The town pier at the harbour mouth. Mackerel flash past the piles on the turning tide.' },
  { id: 'river', name: 'Emberflow River', scene: 'river', unlock: 3, depth: 1,
    tag: 'Fast water over red stone',
    desc: 'A spate river under pine bluffs. Trout hold in the seams behind boulders.' },
  { id: 'cove', name: 'Kelpfall Cove', scene: 'cove', unlock: 4, depth: 2,
    tag: 'Kelp forests and cold green light',
    desc: 'A drowned cove where kelp towers sway. Big, slow, valuable fish patrol the drop-off.' },
  { id: 'deep', name: 'The Moonlit Deep', scene: 'deep', unlock: 5, depth: 2,
    tag: 'Open sea, lantern fish, legends',
    desc: 'Beyond the lighthouse, where the chart runs out. What rises here at night is yours to name.' },
];

// 32 species. rarity 1 common … 5 legendary. depth: 0 surface, 1 mid, 2 deep.
// bait: the bait family it favours. fight: 1 gentle … 10 legendary struggle.
export const SPECIES = [
  // — Dawnmere Pond —
  { id:'perch', name:'Amber Perch', rarity:1, grounds:['pond','marsh'], day:['dawn','day','dusk'], depth:0, bait:'worm', size:[14,32], value:6, fight:2, shape:'round', pattern:'stripes', colors:['#c98a3d','#f0d9a8','#8a5a24'], blurb:'Striped, bold, and first to any bait.' },
  { id:'roach', name:'Silver Roach', rarity:1, grounds:['pond','river'], day:['day','dusk'], depth:0, bait:'crumb', size:[12,28], value:5, fight:1, shape:'round', pattern:'none', colors:['#9fb4bc','#e8f0f2','#5f7a84'], blurb:'A flash of harbour silver in still water.' },
  { id:'carp', name:'Old Mill Carp', rarity:2, grounds:['pond'], day:['dawn','dusk','night'], depth:1, bait:'crumb', size:[38,78], value:22, fight:5, shape:'round', pattern:'spots', colors:['#8a6a35','#d9bd85','#5e4620'], blurb:'Slow, heavy, and older than the mill.' },
  { id:'tench', name:'Velvet Tench', rarity:2, grounds:['pond','marsh'], day:['dawn','night'], depth:1, bait:'worm', size:[24,48], value:18, fight:4, shape:'round', pattern:'none', colors:['#4a6b3a','#a8bf7a','#2e4724'], blurb:'Green-gold and soft as river moss.' },
  { id:'koi', name:'Emperor Koi', rarity:4, grounds:['pond'], day:['dawn','day'], depth:0, bait:'crumb', size:[40,72], value:120, fight:6, shape:'long', pattern:'spots', colors:['#e8e2d4','#f7f2e4','#c4452b'], blurb:'White and vermilion. The pond keeps one.' },
  // — Reedfen Marsh —
  { id:'pike', name:'Reed Pike', rarity:3, grounds:['marsh','pond'], day:['dawn','dusk'], depth:0, bait:'lure', size:[45,95], value:38, fight:7, shape:'long', pattern:'spots', colors:['#5a7247','#c9d4a3','#33482a'], blurb:'A green torpedo with a duckbill grin.' },
  { id:'catfish', name:'Mud Catfish', rarity:3, grounds:['marsh','river'], day:['dusk','night'], depth:2, bait:'worm', size:[50,110], value:44, fight:8, shape:'long', pattern:'none', colors:['#4c4a52','#8d8a96','#2c2a32'], blurb:'Whiskered, bottom-dwelling, unbothered.' },
  { id:'eel', name:'Glass Eel', rarity:2, grounds:['marsh','pier'], day:['night'], depth:1, bait:'worm', size:[30,65], value:26, fight:4, shape:'eel', pattern:'glow', colors:['#7a9a8a','#d8ece2','#3f5c4e'], blurb:'Nearly transparent; it glows faintly at night.' },
  { id:'frogfish', name:'Marsh Frogfish', rarity:3, grounds:['marsh'], day:['day','dusk'], depth:0, bait:'lure', size:[16,30], value:34, fight:3, shape:'round', pattern:'spots', colors:['#6b8a3d','#c4d68a','#42591f'], blurb:'It walks on its fins and fishes with a lure of its own.' },
  { id:'bowfin', name:'Ancient Bowfin', rarity:4, grounds:['marsh'], day:['dawn','night'], depth:1, bait:'lure', size:[48,88], value:95, fight:8, shape:'long', pattern:'bands', colors:['#3d5c50','#93b3a0','#223a31'], blurb:'A living fossil that breathes air and grudges.' },
  // — Gullharbour Pier —
  { id:'mackerel', name:'Harbour Mackerel', rarity:1, grounds:['pier','cove'], day:['day','dusk'], depth:0, bait:'lure', size:[22,42], value:9, fight:3, shape:'long', pattern:'stripes', colors:['#3a6b8a','#d4e6ec','#1e4258'], blurb:'Fast, striped, and never alone.' },
  { id:'seabass', name:'Pier Seabass', rarity:3, grounds:['pier','cove'], day:['dawn','dusk','night'], depth:1, bait:'lure', size:[40,85], value:52, fight:7, shape:'long', pattern:'none', colors:['#7a8a94','#e2eaee','#46545e'], blurb:'The harbour’s silver landlord.' },
  { id:'flounder', name:'Sand Flounder', rarity:2, grounds:['pier','cove'], day:['day'], depth:2, bait:'worm', size:[24,45], value:20, fight:2, shape:'flat', pattern:'spots', colors:['#9a8560','#d8c8a3','#63532f'], blurb:'Flat as a doormat, twice as patient.' },
  { id:'mullet', name:'Grey Mullet', rarity:2, grounds:['pier'], day:['day','dusk'], depth:0, bait:'crumb', size:[30,58], value:16, fight:5, shape:'long', pattern:'stripes', colors:['#8a9494','#e6ecea','#525e5e'], blurb:'Vegetarian, muscular, deeply suspicious.' },
  { id:'conger', name:'Pier Conger', rarity:4, grounds:['pier'], day:['night'], depth:2, bait:'squid', size:[80,160], value:110, fight:9, shape:'eel', pattern:'none', colors:['#3a3f4a','#7d8494','#1e222c'], blurb:'It lives under the pier and owns the night shift.' },
  // — Emberflow River —
  { id:'trout', name:'Ember Trout', rarity:2, grounds:['river'], day:['dawn','day','dusk'], depth:0, bait:'fly', size:[24,52], value:28, fight:5, shape:'long', pattern:'spots', colors:['#a86a3d','#f0d0a0','#6b3d1e'], blurb:'Copper-flanked, rising to anything that drifts.' },
  { id:'grayling', name:'Sail Grayling', rarity:3, grounds:['river'], day:['day'], depth:0, bait:'fly', size:[28,48], value:42, fight:4, shape:'long', pattern:'stripes', colors:['#6b7a9a','#cfd8ec','#3d4a6b'], blurb:'Its dorsal fin is a violet sail.' },
  { id:'salmon', name:'Emberflow Salmon', rarity:4, grounds:['river','cove'], day:['dawn','dusk'], depth:1, bait:'lure', size:[55,105], value:130, fight:9, shape:'long', pattern:'spots', colors:['#9a5a52','#e8c4b8','#5e322c'], blurb:'It leaps the falls to come home. Respect it.' },
  { id:'barbel', name:'Golden Barbel', rarity:3, grounds:['river'], day:['dusk','night'], depth:2, bait:'worm', size:[42,82], value:48, fight:7, shape:'long', pattern:'none', colors:['#b08a3d','#ecd9a3','#70551e'], blurb:'Whiskers taste the riverbed for you.' },
  { id:'dace', name:'Quick Dace', rarity:1, grounds:['river','pond'], day:['day'], depth:0, bait:'fly', size:[12,24], value:4, fight:1, shape:'long', pattern:'none', colors:['#a8b8a0','#eef2e2','#68785e'], blurb:'Small, quick, and gone before the ripple settles.' },
  // — Kelpfall Cove —
  { id:'cod', name:'Kelp Cod', rarity:2, grounds:['cove','pier'], day:['day','dusk'], depth:2, bait:'squid', size:[42,88], value:36, fight:5, shape:'round', pattern:'spots', colors:['#6b7a5a','#c2cda8','#3f4a30'], blurb:'Mottled green, chin barbel, bottomless appetite.' },
  { id:'wrasse', name:'Rainbow Wrasse', rarity:3, grounds:['cove'], day:['day'], depth:1, bait:'worm', size:[22,44], value:46, fight:4, shape:'round', pattern:'bands', colors:['#2b7a8a','#f0b35e','#17505e'], blurb:'Painted like a festival lantern.' },
  { id:'halibut', name:'Cove Halibut', rarity:4, grounds:['cove','deep'], day:['day','dusk'], depth:2, bait:'squid', size:[70,150], value:150, fight:8, shape:'flat', pattern:'spots', colors:['#5a6b5e','#b3c2b0','#33403a'], blurb:'A barn door that fights like a sail.' },
  { id:'ling', name:'Long Ling', rarity:3, grounds:['cove','deep'], day:['dusk','night'], depth:2, bait:'squid', size:[70,135], value:64, fight:7, shape:'eel', pattern:'bands', colors:['#7a5a6b','#c9a8b8','#4a3240'], blurb:'Half eel, half cod, all muscle.' },
  { id:'sunfish', name:'Drift Sunfish', rarity:4, grounds:['cove','deep'], day:['day'], depth:0, bait:'crumb', size:[80,170], value:140, fight:6, shape:'flat', pattern:'spots', colors:['#8a9aa8','#dde6ec','#54626e'], blurb:'A floating dinner table that sunbathes.' },
  // — The Moonlit Deep —
  { id:'lantern', name:'Lanternfish', rarity:2, grounds:['deep'], day:['night','dusk'], depth:1, bait:'lure', size:[14,28], value:30, fight:2, shape:'round', pattern:'glow', colors:['#2c3a5e','#a8c8ec','#141e38'], blurb:'It carries its own harbour light.' },
  { id:'tuna', name:'Bluefin Tuna', rarity:4, grounds:['deep'], day:['day','dusk'], depth:1, bait:'lure', size:[90,190], value:210, fight:10, shape:'long', pattern:'stripes', colors:['#24406b','#b8cfe8','#12233e'], blurb:'A torpedo with a mortgage. Hold on.' },
  { id:'oarfish', name:'Silver Oarfish', rarity:5, grounds:['deep'], day:['night'], depth:2, bait:'squid', size:[160,320], value:420, fight:9, shape:'eel', pattern:'glow', colors:['#c2cdd8','#f2f6fa','#c4452b'], blurb:'The sea serpent of every sailor’s story, in silver.' },
  { id:'angler', name:'Abyss Angler', rarity:5, grounds:['deep'], day:['night'], depth:2, bait:'squid', size:[45,95], value:380, fight:8, shape:'round', pattern:'glow', colors:['#2a2438','#6b5e8a','#120e1e'], blurb:'It fishes for fish. You are both anglers here.' },
  { id:'marlin', name:'Moon Marlin', rarity:5, grounds:['deep'], day:['dawn','dusk'], depth:0, bait:'lure', size:[150,280], value:460, fight:10, shape:'long', pattern:'stripes', colors:['#3a4a8a','#c9d4f2','#1e2a52'], blurb:'A spear that leaps at the moon.' },
  // — wanderers, anywhere the water is right —
  { id:'gudgeon', name:'Common Gudgeon', rarity:1, grounds:['pond','marsh','river'], day:['day','dusk'], depth:2, bait:'worm', size:[10,20], value:3, fight:1, shape:'long', pattern:'spots', colors:['#8a7a5a','#ddd0ae','#57492c'], blurb:'The harbour cat’s favourite. Everyone starts here.' },
  { id:'sturgeon', name:'Ledger Sturgeon', rarity:5, grounds:['river','cove','deep'], day:['night','dawn'], depth:2, bait:'squid', size:[120,240], value:500, fight:10, shape:'long', pattern:'bands', colors:['#4a5248','#a8b3a0','#272e26'], blurb:'Armoured, ancient, and written in the first ledger.' },
];

// 18 purchasable upgrades in four families, plus the starter kit you own.
// rod: cast power + tension control. line: tension cap. bait: bite rate and
// which families of fish take notice. boat: access, luck, and harbour perks.
export const TACKLE = [
  { id:'rod-willow', kind:'rod', name:'Willow Wand', price:60, power:1.12, control:1.1, desc:'Bends like a green branch; forgives mistakes.' },
  { id:'rod-ash', kind:'rod', name:'Ashwood Rod', price:160, power:1.25, control:1.2, desc:'The harbour standard. Casts true in a breeze.' },
  { id:'rod-carbon', kind:'rod', name:'Carbon Flight Rod', price:420, power:1.42, control:1.35, desc:'Feather-light, casts to the far seam.' },
  { id:'rod-bamboo', kind:'rod', name:'Master’s Bamboo', price:900, power:1.6, control:1.55, desc:'Hand-planed by the old ledger-keeper herself.' },
  { id:'rod-moon', kind:'rod', name:'Moonspun Rod', price:2000, power:1.85, control:1.8, desc:'Silver thread wound at full moon. Legends notice it.' },
  { id:'line-silk', kind:'line', name:'Silk Line', price:50, cap:1.15, desc:'Smoother through the rings; fewer snapped knots.' },
  { id:'line-braid', kind:'line', name:'Braided Line', price:180, cap:1.35, desc:'No stretch, no lies: feel every head-shake.' },
  { id:'line-steel', kind:'line', name:'Steel Trace Line', price:520, cap:1.6, desc:'For pike teeth and conger tempers.' },
  { id:'line-gossamer', kind:'line', name:'Gossamer Line', price:1300, cap:1.95, desc:'Nearly invisible, absurdly strong.' },
  { id:'bait-worms', kind:'bait', name:'Fat Harbour Worms', price:40, family:'worm', bite:1.2, desc:'Bottom-feeders cannot walk past these.' },
  { id:'bait-crumbs', kind:'bait', name:'Honey Crumb Mix', price:90, family:'crumb', bite:1.25, desc:'Carp and mullet queue for honey crumbs.' },
  { id:'bait-flies', kind:'bait', name:'Ember Dry Flies', price:220, family:'fly', bite:1.35, desc:'Trout rise as if the river owed them money.' },
  { id:'bait-lures', kind:'bait', name:'Flashing Spoon Lures', price:480, family:'lure', bite:1.45, desc:'Predators strike first and read the label later.' },
  { id:'bait-squid', kind:'bait', name:'Midnight Squid', price:850, family:'squid', bite:1.6, desc:'Deep-water delicacy. The big ones know the smell.' },
  { id:'boat-skiff', kind:'boat', name:'Harbour Skiff', price:300, luck:1.08, desc:'Row to the quiet side of any ground.' },
  { id:'boat-lantern', kind:'boat', name:'Lantern Fitting', price:650, luck:1.15, desc:'A steady light draws night fish to the boat.' },
  { id:'boat-chart', kind:'boat', name:'Tide Chart & Compass', price:1200, luck:1.25, desc:'Know where the fish will be before they do.' },
  { id:'boat-ledger', kind:'boat', name:'The Gilded Ledger', price:2600, luck:1.4, desc:'Your logbook, bound in gold leaf. Prices respect it.' },
];

export const STARTER = {
  rod: { id:'rod-starter', kind:'rod', name:'Hazel Stick', power:1.0, control:1.0 },
  line: { id:'line-starter', kind:'line', name:'Twine Line', cap:1.0 },
  bait: { id:'bait-starter', kind:'bait', name:'Garden Worms', family:'worm', bite:1.0 },
};

// 12 feats. `test` reads the lifetime stats object.
export const FEATS = [
  { id:'first', name:'First Cast', desc:'Land your first fish', test:s=>s.caught>=1 },
  { id:'ten', name:'Creel of Ten', desc:'Land 10 fish', test:s=>s.caught>=10 },
  { id:'fifty', name:'Harbour Regular', desc:'Land 50 fish', test:s=>s.caught>=50 },
  { id:'hundred', name:'Ledger Keeper', desc:'Land 100 fish', test:s=>s.caught>=100 },
  { id:'species8', name:'Eight Kinds', desc:'Discover 8 species', test:s=>s.species>=8 },
  { id:'species20', name:'Twenty Kinds', desc:'Discover 20 species', test:s=>s.species>=20 },
  { id:'species32', name:'The Full Ledger', desc:'Discover all 32 species', test:s=>s.species>=32 },
  { id:'big', name:'Heavier Than the Cat', desc:'Land a fish over 80 cm', test:s=>s.bestSize>=80 },
  { id:'huge', name:'Longer Than the Boat', desc:'Land a fish over 160 cm', test:s=>s.bestSize>=160 },
  { id:'release', name:'Mercy', desc:'Release a fish — it will remember you', test:s=>s.released>=1 },
  { id:'reunion', name:'Old Friends', desc:'Re-catch a fish you once released', test:s=>s.reunions>=1 },
  { id:'rich', name:'A Day Worth Writing', desc:'Earn 500 coins in one day', test:s=>s.bestDay>=500 },
];

// Harbour orders: the inn, the smokehouse and the cat all want fish.
export const ORDER_GIVERS = [
  { who:'Mabel at the inn', line:'For tonight’s supper board.' },
  { who:'Old Tomas, smokehouse', line:'Smoke keeps best on fresh fish.' },
  { who:'The harbour cat', line:'No questions. Just fish.' },
  { who:'Captain Rue', line:'Crew rations, and make it snappy.' },
  { who:'The lighthouse keeper', line:'A long night wants a good supper.' },
];

// Names given to released fish — they remember, so they get names.
export const FISH_NAMES = [
  'Bramble','Socks','Captain','Pudding','Wicket','Miso','Barnaby','Pickle',
  'Sardine','Comet','Biscuit','Hector','Noodle','Pepper','Sable','Turnip',
  'Umbra','Velvet','Waffle','Yonder','Zephyr','Anchor','Bubbles','Clover',
];

export const RANKS = [
  { rank:1, title:'Pond Dabbler', xp:0 },
  { rank:2, title:'Pier Hand', xp:120 },
  { rank:3, title:'River Reader', xp:320 },
  { rank:4, title:'Cove Runner', xp:650 },
  { rank:5, title:'Deepwater Angler', xp:1100 },
  { rank:6, title:'Ledger Master', xp:1800 },
];

export const RARITY_NAMES = ['', 'Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['', '#9fb4bc', '#7ac74f', '#4aa3e8', '#b06ee8', '#f0b35e'];
