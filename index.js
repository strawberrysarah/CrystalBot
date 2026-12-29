import { 
  Client, 
  GatewayIntentBits, 
  Partials, 
  EmbedBuilder, 
  AttachmentBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  ComponentType,
  PermissionFlagsBits,
  ChannelType
} from 'discord.js';
import mongoose from 'mongoose';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import dotenv from 'dotenv';
dotenv.config();

// ==========================================
// 1. CONFIGURATION & CONSTANTS
// ==========================================
const client = new Client({
  allowedMentions: { parse: ['users'], repliedUser: true },
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions
  ],
  partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.User, Partials.GuildMember]
});

const PREFIX_REGEX = /^cry!\s*/i;
const cryCoin = '<:emoji_51:1531598791063638036>';
const VIP_USER_ID = '1471141307400454245';

const MAIN_SERVER_ID = '1530807035015331891';
const WELCOME_CHANNEL_ID = '1531265642928541786';
const GOODBYE_CHANNEL_ID = '1558487271630708756';
const STARBOARD_CHANNEL_ID = '1532734149574660207';

// Extra channels for the second server
const WELCOME_CHANNELS = [WELCOME_CHANNEL_ID, '1587459742991786097'];
const GOODBYE_CHANNELS = [GOODBYE_CHANNEL_ID, '1587459742991786097'];
const STARBOARD_CHANNELS = [STARBOARD_CHANNEL_ID, '1586671893786656889'];
const LEVELUP_CHANNELS = ['1587460616795459674'];
const pickChannel = (guild, ids) => ids.map(id => guild.channels.cache.get(id)).find(Boolean);

const REACTION_ROLES_MAP = {
  // 1. Gender / Pronouns
  '🌸': '1558480429273583678',
  '🌿': '1558480593073868841',
  '🌙': '1558480712695414874',
  '✨': '1558480820874780722',

  // 2. Age Bracket
  '🐣': '1558481003746697266',
  '🪷': '1558481095446495233',
  '☕': '1558481253370433536',

  // 3. Region / Continent
  '🌏': '1558481398069727362',
  '🌍': '1558481498347413584',
  '🌎': '1558481607093125200',
  '🏝️': '1558482222242209904',

  // 4. Relationship Status
  '💙': '1558482393395101897',
  '💖': '1558482471891247204',
  '💍': '1558482562593067089',
  '🍿': '1558482718705188874',
  '💌': '1558482810136694844',
  '🥀': '1558482907755053286',

  // 5. Aesthetic Colors
  '🔮': '1558483084884574411',
  '☁️': '1558483165293707344',
  '🩷': '1558483247237828681',
  '💜': '1558483493644668998',
  '🌌': '1558483592378581113',
  '🌷': '1558483731701047406',

  // 6. Notifications
  '🔔': '1558483922654863370',
  '🎮': '1558484017710629075',
  '🎬': '1558484104843100190',
  '⛩️': '1558484202184515734'
};

// Memory maps for cooldowns, active games, snipe, and AFK
if (!global.botCooldowns) global.botCooldowns = new Map();
if (!global.snipes) global.snipes = new Map();
if (!global.afkUsers) global.afkUsers = new Map();
const activeGames = new Map();
const xpCooldowns = new Set();

function checkCooldown(key, durationMs) {
  const now = Date.now();
  if (global.botCooldowns.has(key)) {
    const expiration = global.botCooldowns.get(key) + durationMs;
    if (now < expiration) {
      return Math.ceil((expiration - now) / 1000);
    }
  }
  global.botCooldowns.set(key, now);
  return 0;
}

function getCooldownTimeRemaining(key, durationMs) {
  const now = Date.now();
  if (global.botCooldowns.has(key)) {
    const expiration = global.botCooldowns.get(key) + durationMs;
    if (now < expiration) {
      return Math.ceil((expiration - now) / 1000);
    }
  }
  return 0;
}

function formatDuration(seconds) {
  if (seconds <= 0) return 'READY';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m${s}s`;
  if (m > 0) return `${m}m${s}s`;
  return `${s}s`;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// ==========================================
// 2. STATIC CATALOGS & DATA
// ==========================================
const MARKET_ITEMS = {
  unemployed_badge: { id: 'unemployed_badge', name: 'Unemployed Badge', price: 0, sell: 0, category: 'mental', desc: 'Proof that you do absolutely nothing all day.' },
  left_sock: { id: 'left_sock', name: 'Left Sock', price: 69, sell: 34, category: 'mental', desc: 'Where did the right one go? Nobody knows.' },
  potato: { id: 'potato', name: 'Potato', price: 2300, sell: 1150, category: 'mental', desc: 'Can survive nuclear fallout and runs basic bots.' },
  toilet_paper: { id: 'toilet_paper', name: 'Toilet Paper', price: 8888, sell: 4444, category: 'mental', desc: 'Peak pandemic luxury flex.' },
  wizard_hat: { id: 'wizard_hat', name: 'Wizard Hat', price: 12000, sell: 6000, category: 'mental', desc: '+5 Intelligence, -10 social competence.' },
  cocopeat: { id: 'cocopeat', name: 'Cocopeat (Fertiliser)', price: 800, sell: 400, category: 'nursery', desc: 'Rich compost that boosts plants by 2 stages.' },
  watering_can: { id: 'watering_can', name: 'Watering Can', price: 1500, sell: 750, category: 'nursery', desc: 'Starlight vessel required for daily hydration.' },
  rose_seed: { id: 'rose_seed', name: 'Rose Seed', price: 500, sell: 250, category: 'seeds', plantName: 'Rose' },
  lavender_seed: { id: 'lavender_seed', name: 'Lavender Seed', price: 600, sell: 300, category: 'seeds', plantName: 'Lavender' },
  sunflower_seed: { id: 'sunflower_seed', name: 'Sunflower Seed', price: 700, sell: 350, category: 'seeds', plantName: 'Sunflower' },
  moonflower_seed: { id: 'moonflower_seed', name: 'Moonflower Seed', price: 800, sell: 400, category: 'seeds', plantName: 'Moonflower' },
  orchid_seed: { id: 'orchid_seed', name: 'Orchid Seed', price: 900, sell: 450, category: 'seeds', plantName: 'Orchid' },
  lotus_seed: { id: 'lotus_seed', name: 'Lotus Seed', price: 950, sell: 475, category: 'seeds', plantName: 'Lotus' },
  crystal_geode_seed: { id: 'crystal_geode_seed', name: 'Crystal Geode Seed', price: 1000, sell: 500, category: 'seeds', plantName: 'Crystal Geode' },
  normal_ring: { id: 'normal_ring', name: 'Normal Ring', price: 5000, sell: 2500, category: 'jewellery', desc: 'Required to propose and become BF/GF.' },
  wedding_ring: { id: 'wedding_ring', name: 'Wedding Ring', price: 10000, sell: 5000, category: 'jewellery', desc: 'Required to bind souls in holy matrimony.' },
  crystal_badge: { id: 'crystal_badge', name: 'Crystal Badge', price: 30000, sell: 15000, category: 'jewellery', desc: 'A gleaming sigil of crystal affluence.' },
  celestial_crystal: { id: 'celestial_crystal', name: 'Celestial Crystal', price: 150000, sell: 75000, category: 'jewellery', desc: 'A fragment of primordial astral energy.' }
};

const ROLE_CATALOG = [
  { id: 'goofy', name: 'Goofy', roleId: '1544638730948841592', price: 1000, desc: 'Always ready to do something silly.' },
  { id: 'potato', name: 'Potato', roleId: '1544638907826573362', price: 5000, desc: 'Just a potato trying its best.' },
  { id: 'lilac', name: 'Lilac', roleId: '1544639041838915674', price: 8000, desc: 'Soft, pretty, and effortlessly charming.' },
  { id: 'yapper', name: 'Yapper', roleId: '1544639230373003374', price: 10000, desc: 'They always have something to say.' },
  { id: 'insomniac', name: 'Insomniac', roleId: '1544639354197246002', price: 12500, desc: 'Sleep is apparently optional.' },
  { id: 'pookie', name: 'Pookie', roleId: '1544639615137349692', price: 15000, desc: 'Everyone\'s favorite little sweetheart.' },
  { id: 'snacklord', name: 'Snacklord', roleId: '1544640217884008479', price: 18000, desc: 'Always thinking about the next snack.' },
  { id: 'nonchalant', name: 'Nonchalant', roleId: '1544640380081807405', price: 20000, desc: 'Nothing seems to bother them.' },
  { id: 'tranquil', name: 'Tranquil', roleId: '1544640618008023090', price: 25000, desc: 'Calm, peaceful, and unbothered.' },
  { id: 'delulu', name: 'Delulu', roleId: '1544640794210607184', price: 30000, desc: 'Reality is merely a suggestion.' },
  { id: 'gremlin', name: 'Gremlin', roleId: '1544641298949083258', price: 35000, desc: 'Small amounts of chaos are their specialty.' },
  { id: 'boisterous', name: 'Boisterous', roleId: '1544641471980896267', price: 40000, desc: 'Quiet is simply not their thing.' },
  { id: 'serendipity', name: 'Serendipity', roleId: '1544641691473158225', price: 45000, desc: 'Good things seem to find them by chance.' },
  { id: 'rogue', name: 'Rogue', roleId: '1544642099901890612', price: 50000, desc: 'They play by their own rules.' },
  { id: 'catastrophist', name: 'Catastrophist', roleId: '1544642245012226108', price: 80000, desc: 'They expect everything to go terribly wrong.' },
  { id: 'perspicacious', name: 'Perspicacious', roleId: '1544642396388724828', price: 90000, desc: 'They notice things everyone else misses.' },
  { id: 'taciturn', name: 'Taciturn', roleId: '1544642801138933811', price: 100000, desc: 'They prefer silence over unnecessary words.' },
  { id: 'ferocious', name: 'Ferocious', roleId: '1544643151375900762', price: 115000, desc: 'Cute until you give them a reason not to be.' },
  { id: 'unhinged', name: 'Unhinged', roleId: '1544643298025668618', price: 125000, desc: 'There is absolutely no telling what they will do.' },
  { id: 'ruthless', name: 'Ruthless', roleId: '1544643504603533332', price: 140000, desc: 'They never back down from a challenge.' },
  { id: 'sinister', name: 'Sinister', roleId: '1544643660946219110', price: 150000, desc: 'Something about them feels suspicious.' },
  { id: 'moonflower', name: 'Moonflower', roleId: '1544643837819883540', price: 200000, desc: 'Quietly beautiful with a mysterious charm.' },
  { id: 'rosaline', name: 'Rosaline', roleId: '1544644059857952819', price: 250000, desc: 'Elegant, graceful, and a little romantic.' },
  { id: 'vellichor', name: 'Vellichor', roleId: '1544644535555199038', price: 300000, desc: 'They find beauty in old things and memories.' },
  { id: 'elysian', name: 'Elysian', roleId: '1544644783002091520', price: 350000, desc: 'Graceful, peaceful, and effortlessly elegant.' },
  { id: 'aurelia', name: 'Aurelia', roleId: '1544645000057323560', price: 400000, desc: 'They carry a warm and radiant presence.' },
  { id: 'nocturne', name: 'Nocturne', roleId: '1544645875559563344', price: 500000, desc: 'They belong where the night begins.' },
  { id: 'crystalborn', name: 'Crystalborn', roleId: '1544646075388919851', price: 650000, desc: 'Born to shine brighter than the rest.' },
  { id: 'supercalifragilisticexpialidocious', name: 'Supercalifragilisticexpialidocious', roleId: '1544646431682596895', price: 800000, desc: 'Wonderful in every single possible way.' },
  { id: 'floccinaucinihilipilification', name: 'Floccinaucinihilipilification', roleId: '1544646793520873542', price: 900000, desc: 'Nothing is ever good enough for them.' },
  { id: 'broke', name: 'Broke', roleId: '1544647240952582214', price: 1000000, desc: 'The richest person in Crystals... someday.' }
];

const BOTANICAL_FACTS = {
  Rose: [
    "Fossil evidence shows roses have existed on Earth for over 35 million years.",
    "Rose hips contain more concentrated Vitamin C than oranges.",
    "Wild roses naturally have exactly five petals.",
    "During the Roman era, rose petals were used as confetti and currency.",
    "Attar of roses requires thousands of pounds of petals to yield just one ounce of oil."
  ],
  Lavender: [
    "The word lavender comes from the Latin verb 'lavare', which translates to 'to wash'.",
    "Lavender naturally deters insects like mosquitoes and flies using its essential oils.",
    "Queen Elizabeth I insisted on having fresh lavender flowers in her tea every day.",
    "Lavender is part of the mint (Lamiaceae) plant family.",
    "Bees produce exceptionally high-quality monofloral honey from lavender nectar."
  ],
  Sunflower: [
    "Young sunflowers exhibit heliotropism, turning from east to west each day to follow the sun.",
    "A single sunflower head is actually made up of 1,000 to 2,000 tiny individual flowers.",
    "The spiral pattern of seeds in a sunflower head follows the Fibonacci mathematical sequence.",
    "Sunflowers were used to clean up radiation after the Chernobyl disaster.",
    "Sunflowers can grow over 30 feet tall under optimal conditions."
  ],
  Moonflower: [
    "Moonflowers bloom exclusively at dusk and close before the morning sun touches them.",
    "Their intense nocturnal fragrance is designed specifically to attract nighttime hawkmoths.",
    "Moonflowers are closely related to the morning glory family.",
    "They produce large, pure white blossoms that glow noticeably under moonlight.",
    "The opening of a moonflower blossom can happen quickly enough to watch in real-time."
  ],
  Orchid: [
    "Orchids constitute one of the two largest families of flowering plants on Earth.",
    "Vanilla flavoring is harvested directly from the seed pods of the Vanilla planifolia orchid.",
    "Orchid seeds are microscopic and have zero endosperm, relying entirely on fungi to sprout.",
    "Some orchid species can live for more than 100 years.",
    "Certain orchids mimic female wasps in look and scent to fool male wasps into pollinating them."
  ],
  Lotus: [
    "Lotus seeds can remain viable and sprout after lying dormant for over 1,300 years.",
    "The lotus leaf exhibits extreme superhydrophobicity, naturally repelling all mud and water.",
    "The lotus flower regulates its internal temperature like a warm-blooded animal.",
    "In ancient Egyptian and Asian traditions, the lotus symbolizes purity and rebirth.",
    "Every single part of the lotus plant—from root to flower—is completely edible."
  ],
  'Crystal Geode': [
    "Geodes form inside hollow cavities created by volcanic gas bubbles over millions of years.",
    "The outer shell of a geode is hardened chalcedony, protecting the inner crystal matrix.",
    "Amethyst crystals inside geodes acquire their violet color from irradiated iron impurities.",
    "The world's largest known geode is the Pulpí Geode in Spain, measuring 8 meters long.",
    "A geode may look like an ordinary, rough stone until cracked open to reveal its treasure."
  ]
};

const TRIVIA_QUESTIONS = [
  { q: "Whom do I love unconditionally in this server?", a: ["sarah", "mom", "my mom"] },
  { q: "Which planet in our solar system has the highest number of recognized moons?", a: ["saturn"] },
  { q: "What is the hardest known naturally occurring mineral on Earth?", a: ["diamond"] },
  { q: "What element gives natural amethyst its signature purple hue?", a: ["iron", "fe"] },
  { q: "What is the capital of Japan?", a: ["tokyo"] },
  { q: "Which anime features characters fighting colossal humanoids with 3D maneuver gear?", a: ["attack on titan", "aot", "shingeki no kyojin"] },
  { q: "What is the chemical symbol for the element Gold?", a: ["au"] },
  { q: "How many squares are there on a standard tournament chessboard?", a: ["64"] },
  { q: "Which gas makes up approximately 78% of Earth's atmosphere?", a: ["nitrogen", "n2"] },
  { q: "In cricket, how many runs are awarded when a batter hits the ball over the boundary on the full?", a: ["6", "six"] },
  { q: "Which legendary Studio Ghibli film tells the story of an engineer designing airplanes?", a: ["the wind rises"] },
  { q: "What is the powerhouse organelle of eukaryotic cells?", a: ["mitochondria", "mitochondrion"] },
  { q: "What is the largest ocean on Earth?", a: ["pacific", "pacific ocean"] },
  { q: "What is the fastest land animal?", a: ["cheetah"] },
  { q: "Which scientist formulated the theory of relativity?", a: ["einstein", "albert einstein"] },
  { q: "What is the name of the fantasy drama series based on George R.R. Martin's novels?", a: ["game of thrones", "got"] },
  { q: "Which planet is known as the Red Planet?", a: ["mars"] },
  { q: "Who is the founder and CEO of SpaceX?", a: ["elon musk", "musk"] },
  { q: "Which superhero is known as the Man of Steel?", a: ["superman"] },
  { q: "How many continents are there on Earth?", a: ["7", "seven"] },
  { q: "How many sides does a decagon have?", a: ["10", "ten"] },
  { q: "What is the smallest prime number?", a: ["2", "two"] },
  { q: "How many minutes are in 24 hours?", a: ["1440"] },
  { q: "What is the freezing point of water in degree celsius?", a: ["0", "zero", "0c"] },
  { q: "What is the largest organ in the human body?", a: ["skin"] },
  { q: "The ancient pyramids of Giza are located in which country?", a: ["egypt"] },
  { q: "What is the smallest country in the world?", a: ["vatican city", "vatican"] },
  { q: "How many teeth does an adult human have?", a: ["32"] },
  { q: "How many chambers does a human heart have?", a: ["4", "four"] },
  { q: "Who is known as the father of genetics?", a: ["mendel", "gregor mendel"] }
];

const ROAST_BANK = [
  "has the turning radius of a loaded cargo ship and the ping of dial-up internet.",
  "is like an optional software update—whenever people see them, they click 'Remind me tomorrow'.",
  "brings so much radiant joy to the call... whenever they disconnect.",
  "is living proof that light travels faster than sound; they looked brilliant until they spoke.",
  "could drop their weapon in a turn-based RPG and still find a way to lose their turn.",
  "possesses the charisma and emotional depth of an unseasoned potato in a microwave.",
  "is the human equivalent of a 404 page not found error.",
  "has a brain with 2 tabs open: one is frozen, and the other is playing elevator music.",
  "has a face that would make onions cry.",
  "I consider you my Sun. Now, please get 93 million miles away from here.",
  "You are the human version of cramps.",
  "Were you born this dumb, or did you acquire experience over time?",
  "is the reason why the middle finger was invented in the first place.",
  "You can’t imagine how much happiness you can bring…by leaving the server.",
  "Somewhere, a tree is producing oxygen for you. I’m sorry for it.",
  "A glowstick has a brighter future than you.",
  "Your birth certificate needs to be rewritten as a letter of apology.",
  "If I throw a stick for you, will you leave?",
  "needs a kiss on the neck from an alligator.",
  "I will kick your ass so hard that you will fly to the farthest planet and it will also crash.",
  "is the reason I don’t want kids.",
  "Your face could scare the shit out of a toilet.",
  "Twinkle, twinkle, little star, I want to hit you with my car.",
  "Roses are red, monsters are green, look in the mirror, you’ll see what I mean.",
  "If I were a dog and you were a flower, I’d lift my leg up and give you a shower."
];

const PICKUP_BANK = [
  "Are you a celestial beacon? Because my entire orbital plane just shifted toward you.",
  "Are you made of quartz? Because you bring pure crystal clarity into my chaotic server.",
  "Do you have a map of the cosmos? Because I just got lost in your celestial frequency.",
  "My internet ping might be 200ms, but my heart registers you at 0ms.",
  "If crystals were smiles, you would own the wealthiest geode mine in the multiverse.",
  "Are you an astral anomaly? Because every time you enter chat, time completely dilates.",
  "You must be an end-game drop, because people grind for weeks just to catch your attention.",
  "I'd like to take you to the movies but they don't let you bring your own snacks in.",
  "I'm lost. Can you give me directions to your heart?",
  "Wanna be Minecraft without the craft?",
  "You know, I'm actually terrible at flirting. How about you try to pick me up instead?",
  "4+4=8 but you+me=fate.",
  "What's your favorite drink? I'm asking so I know what to buy you when we go on our first date.",
  "Do you have Instagram? My parents always told me to follow my dreams.",
  "What is it like to be the most gorgeous person in this server?",
  "They say nothing lasts forever. Want to be my nothing?",
  "Are your parents bakers? Because you're a cutie pie.",
  "I had a good pickup line ready to go, but you're so good-looking I'm literally speechless.",
  "On a scale of 1 to 10, you're a 9…because I'm the 1 you need.",
  "Want to go outside and get some fresh air with me? You just took my breath away.",
  "I'm not currently an organ donor, but I'd love to give you my heart.",
  "My mom told me not to talk to strangers online, but I'll make an exception for you.",
  "Trust me, I'm not drunk I'm just intoxicated by you."
];

// ==========================================
// 3. MONGOOSE SCHEMAS & DATABASE ENGINE
// ==========================================
const plantDocSchema = new mongoose.Schema({
  plantName: { type: String, required: true },
  stage: { type: Number, default: 1 },
  plantedAt: { type: Date, default: Date.now },
  lastWatered: { type: Date, default: null },
  fertilised: { type: Boolean, default: false },
  neglectDays: { type: Number, default: 0 },
  lastCheckedDate: { type: Date, default: Date.now }
});

const userProfileSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  guildId: { type: String, required: true },
  decosOwned: { type: [String], default: [] },
  deco: {
    bg: String,
    frame: String,
    accent: String,
    badges: { type: [String], default: [] },
    quote: String
  },
  balance: { type: Number, default: 100 },
  bank: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  exp: { type: Number, default: 0 },

  warnings: [{
    moderatorId: String,
    reason: String,
    timestamp: { type: Date, default: Date.now }
  }],

  birthday: {
    day: { type: Number, default: null },
    month: { type: Number, default: null }
  },
  lastBirthdayYear: { type: Number, default: null },

  workAttempts: { type: Number, default: 0 },
  workResetTime: { type: Date, default: null },
  begAttempts: { type: Number, default: 0 },
  begResetTime: { type: Date, default: null },
  dailyLastClaimed: { type: Date, default: null },

  inventory: { type: Map, of: Number, default: {} },
  equippedRole: { type: String, default: 'Default Prism' },
  rolesOwned: { type: [String], default: ['Default Prism'] },

  datingPartnerId: { type: String, default: null },
  datingDate: { type: Date, default: null },
  spouseId: { type: String, default: null },
  marriageDate: { type: Date, default: null },
  loviesCount: { type: Number, default: 0 },
  lastLoveDate: { type: Date, default: null },

  activePlant: { type: plantDocSchema, default: null },
  harvestedPlants: { type: [String], default: [] },

  anonymousCount: { type: Number, default: 0 }
});

userProfileSchema.index({ userId: 1, guildId: 1 }, { unique: true });

const User = mongoose.model('CrystalUser', userProfileSchema, 'crystalusers');

async function getUser(guildId, userId) {
  let user = await User.findOne({ guildId, userId });
  if (!user) {
    user = await User.create({ guildId, userId });
  }

  if (user.workResetTime && Date.now() >= new Date(user.workResetTime).getTime()) {
    user.workAttempts = 0;
    user.workResetTime = null;
  }

  if (user.begResetTime && Date.now() >= new Date(user.begResetTime).getTime()) {
    user.begAttempts = 0;
    user.begResetTime = null;
  }

  return user;
}

function getRequiredXp(lvl) {
  return Math.floor(100 * Math.pow(lvl, 1.5));
}

async function addExperience(user, amount, message) {
  user.exp += amount;
  let needed = getRequiredXp(user.level || 1);
  if (user.exp >= needed) {
    user.level += 1;
    user.exp -= needed;
    const bonus = user.level * 50;
    user.balance += bonus;
    (pickChannel(message.guild, LEVELUP_CHANNELS) || message.channel).send(`🎉 <@${user.userId}> hit **Level ${user.level}** and got **${bonus}** ${cryCoin}. All that yapping paid off.`).catch(() => {});
  }
}

// ==========================================
// CANVAS RENDER ENGINES
// ==========================================
// ==========================================
// CANVAS CARDS (large text, readable on phones)
// ==========================================
const UI = { bg: '#111218', panel: '#1b1d27', line: '#2b2e3d', text: '#ffffff', muted: '#b4b8c9', accent: '#8b7cf6', gold: '#f5c451', silver: '#cfd6e4', bronze: '#d99a6c', green: '#4ade80', pink: '#fb7185' };

function baseCard(w, h, accent = UI.accent) {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = UI.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 10);
  return { canvas, ctx };
}

function box(ctx, x, y, w, h, color = UI.panel) {
  ctx.fillStyle = color;
  drawRoundedRect(ctx, x, y, w, h, 20);
  ctx.fill();
}

// Draws text and shrinks it until it fits, so long names never overflow
function label(ctx, text, x, y, size, color = UI.text, align = 'left', maxW = 900, bold = true) {
  let s = size;
  do { ctx.font = `${bold ? 'bold ' : ''}${s}px sans-serif`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 16);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

async function avatarCircle(ctx, user, cx, cy, r, ring) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = UI.line;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  try {
    ctx.drawImage(await loadImage(user.displayAvatarURL({ extension: 'png', forceStatic: true, size: 256 })), cx - r, cy - r, r * 2, r * 2);
  } catch {}
  ctx.restore();
  if (ring) {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.strokeStyle = ring;
    ctx.lineWidth = 7;
    ctx.stroke();
  }
}

function bar(ctx, x, y, w, h, ratio, color) {
  ctx.fillStyle = UI.line;
  drawRoundedRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (ratio > 0) {
    ctx.fillStyle = color;
    drawRoundedRect(ctx, x, y, Math.max(h, w * Math.min(1, ratio)), h, h / 2);
    ctx.fill();
  }
}

async function renderShipCard(u1, u2, score) {
  const verdict = score === 100 ? 'Perfect. Disgusting. Congrats.'
    : score >= 90 ? 'The whole server already knows.'
    : score >= 75 ? 'Explain those late night chats.'
    : score >= 50 ? 'Somebody text first. We are tired.'
    : score >= 30 ? 'Besties. Keep it that way.'
    : score >= 10 ? 'Couples therapy, before the couple.'
    : 'Run. Opposite directions.';
  const color = score >= 75 ? UI.pink : score >= 40 ? UI.accent : UI.muted;
  const { canvas, ctx } = baseCard(1000, 630, color);
  ctx.translate(0, 90);
  await avatarCircle(ctx, u1, 185, 185, 125, color);
  await avatarCircle(ctx, u2, 815, 185, 125, color);
  const couple = (u1.username.slice(0, Math.ceil(u1.username.length / 2)) + u2.username.slice(Math.floor(u2.username.length / 2))).replace(/[^\p{L}\p{N}]/gu, '').toUpperCase() || 'THE COUPLE';
  label(ctx, couple, 500, -28, 64, color, 'center', 940);
  label(ctx, `${score}%`, 500, 185, 110, UI.text, 'center', 300);
  label(ctx, u1.username, 230, 355, 44, UI.text, 'center', 440);
  label(ctx, u2.username, 770, 355, 44, UI.text, 'center', 440);
  bar(ctx, 60, 400, 880, 34, score / 100, color);
  label(ctx, verdict, 500, 488, 42, UI.text, 'center', 900);
  return canvas.toBuffer('image/png');
}

async function renderGauge(user, pct, title, colors) {
  const { canvas, ctx } = baseCard(1000, 340, colors[0]);
  await avatarCircle(ctx, user, 160, 175, 105, colors[0]);
  label(ctx, user.username, 310, 90, 52, UI.text, 'left', 640);
  label(ctx, title, 310, 160, 36, UI.muted, 'left', 400);
  label(ctx, `${pct}%`, 940, 160, 66, UI.text, 'right', 220);
  const grad = ctx.createLinearGradient(310, 0, 940, 0);
  colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
  bar(ctx, 310, 225, 630, 50, pct / 100, grad);
  return canvas.toBuffer('image/png');
}

// mode: 'crystals' (cry!lb) or 'level' (cry!rank)
async function renderBoardCard(mode, rows, you) {
  const isLevel = mode === 'level';
  const accent = isLevel ? UI.accent : UI.gold;
  const { canvas, ctx } = baseCard(1000, 1310, accent);
  label(ctx, isLevel ? 'LEVEL RANKING' : 'RICHEST MEMBERS', 40, 75, 56, accent);
  const value = d => isLevel ? `Lv ${d.level || 1}` : (d.balance || 0).toLocaleString('en-US');
  const medals = [UI.gold, UI.silver, UI.bronze];
  for (let i = 0; i < 10; i++) {
    const y = 135 + i * 102;
    box(ctx, 30, y, 940, 90);
    label(ctx, `${i + 1}`, 80, y + 46, 40, medals[i] || UI.muted, 'center', 80);
    const row = rows[i];
    if (!row) { label(ctx, 'Open spot', 140, y + 46, 34, UI.muted); continue; }
    await avatarCircle(ctx, row.member.user, 175, y + 45, 34);
    label(ctx, row.member.user.username, 230, y + 46, 40, UI.text, 'left', 440);
    label(ctx, value(row.doc), 940, y + 46, 40, accent, 'right', 250);
  }
  box(ctx, 30, 1175, 940, 105, UI.line);
  label(ctx, `You: #${you.rank}`, 60, 1228, 44, UI.text, 'left', 380);
  label(ctx, isLevel ? `Lv ${you.doc.level || 1}  |  ${you.doc.exp || 0}/${getRequiredXp(you.doc.level || 1)} XP` : `${value(you.doc)} crystals`, 940, 1228, 38, accent, 'right', 500);
  return canvas.toBuffer('image/png');
}

async function renderPlantsCard(userDoc, username) {
  const { canvas, ctx } = baseCard(1000, 560, UI.green);
  label(ctx, `${username}'s garden`, 40, 80, 56, UI.text, 'left', 920);
  const plant = userDoc.activePlant;
  if (!plant) {
    box(ctx, 40, 150, 920, 260);
    label(ctx, 'Nothing planted yet', 500, 245, 52, UI.text, 'center');
    label(ctx, 'Type cry!sow <seed_id> to start', 500, 320, 38, UI.muted, 'center');
  } else {
    const stage = plant.stage || 1;
    label(ctx, plant.plantName, 40, 175, 66, UI.green, 'left', 640);
    label(ctx, `Stage ${stage}/5`, 960, 175, 50, UI.text, 'right');
    for (let i = 0; i < 5; i++) box(ctx, 40 + i * 186, 225, 172, 50, i < stage ? UI.green : UI.line);
    const last = plant.lastWatered ? new Date(plant.lastWatered).toLocaleDateString('en-GB') : 'Never';
    [['LAST WATERED', last], ['FERTILISED', plant.fertilised ? 'Yes' : 'Not yet']].forEach(([k, v], i) => {
      box(ctx, 40 + i * 470, 310, 450, 130);
      label(ctx, k, 70 + i * 470, 348, 28, UI.muted);
      label(ctx, v, 70 + i * 470, 400, 46, UI.text, 'left', 390);
    });
  }
  label(ctx, `Total harvests: ${userDoc.harvestedPlants?.length || 0}`, 500, 505, 38, UI.gold, 'center');
  return canvas.toBuffer('image/png');
}

async function renderWelcomeCard(member) {
  const { canvas, ctx } = baseCard(1000, 360);
  await avatarCircle(ctx, member.user, 180, 185, 120, UI.accent);
  label(ctx, 'WELCOME', 350, 100, 44, UI.accent);
  label(ctx, member.user.username, 350, 185, 66, UI.text, 'left', 610);
  label(ctx, `Member #${member.guild.memberCount}`, 350, 270, 40, UI.muted);
  return canvas.toBuffer('image/png');
}

// ==========================================
// PROFILE DECORATIONS
// ==========================================
const DECOS = {
  midnight: { type: 'bg', name: 'Midnight', price: 15000, colors: ['#05060f', '#1c2451'] },
  ocean: { type: 'bg', name: 'Ocean', price: 20000, colors: ['#062a3f', '#0f6d80'] },
  sunset: { type: 'bg', name: 'Sunset', price: 25000, colors: ['#3b1c4a', '#c2603f'] },
  sakura: { type: 'bg', name: 'Sakura', price: 35000, colors: ['#4a1f38', '#a84f74'] },
  galaxy: { type: 'bg', name: 'Galaxy', price: 50000, colors: ['#0b0b2a', '#3b1c6b'], stars: true },
  goldring: { type: 'frame', name: 'Gold Ring', price: 20000 },
  doublering: { type: 'frame', name: 'Double Ring', price: 30000 },
  neon: { type: 'frame', name: 'Neon', price: 45000 },
  flowercrown: { type: 'frame', name: 'Flower Crown', price: 75000 },
  pink: { type: 'accent', name: 'Pink', price: 12000, color: '#ffc2d9' },
  cyan: { type: 'accent', name: 'Cyan', price: 12000, color: '#5ef2ff' },
  gold: { type: 'accent', name: 'Gold', price: 12000, color: '#f5c451' },
  mint: { type: 'accent', name: 'Mint', price: 12000, color: '#7ef0b2' },
  red: { type: 'accent', name: 'Red', price: 12000, color: '#ff6b6b' },
  moon: { type: 'badge', name: 'Moon', price: 10000 },
  heart: { type: 'badge', name: 'Heart', price: 10000 },
  star: { type: 'badge', name: 'Star', price: 10000 },
  flame: { type: 'badge', name: 'Flame', price: 10000 },
  butterfly: { type: 'badge', name: 'Butterfly', price: 10000 },
  vipgold: { type: 'theme', name: 'VIP Gold', price: 0, colors: ['#15110a', '#4a3810'], vipOnly: true }
};
const findDeco = input => {
  const id = (input || '').toLowerCase().replace(/[^a-z]/g, '');
  return Object.hasOwn(DECOS, id) ? { id, ...DECOS[id] } : null;
};

// Returns a copy of the user's look with one item put on
function wearing(current, item) {
  const look = { bg: current?.bg, frame: current?.frame, accent: current?.accent, badges: [...(current?.badges || [])], quote: current?.quote };
  if (item.type === 'theme') Object.assign(look, { bg: item.id, frame: 'doublering', accent: 'gold' });
  else if (item.type === 'badge') look.badges = [...look.badges.filter(b => b !== item.id), item.id].slice(-3);
  else look[item.type] = item.id;
  return look;
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// Badges are drawn as shapes, so they work on hosts with no emoji fonts
function drawBadge(ctx, type, x, y) {
  circle(ctx, x, y, 27, 'rgba(0,0,0,0.45)');
  if (type === 'moon') { circle(ctx, x, y, 16, '#ffe08a'); circle(ctx, x + 8, y - 5, 14, '#24202f'); return; }
  if (type === 'butterfly') {
    [[-9, -7, 11], [9, -7, 11], [-8, 9, 8], [8, 9, 8]].forEach(([dx, dy, r]) => circle(ctx, x + dx, y + dy, r, '#8fd3ff'));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 14, 4, 30);
    return;
  }
  ctx.beginPath();
  if (type === 'heart') {
    ctx.fillStyle = '#ff6b8a';
    ctx.moveTo(x, y + 16);
    ctx.bezierCurveTo(x - 28, y - 4, x - 10, y - 24, x, y - 7);
    ctx.bezierCurveTo(x + 10, y - 24, x + 28, y - 4, x, y + 16);
  } else if (type === 'flame') {
    ctx.fillStyle = '#ff8a3d';
    ctx.moveTo(x, y - 19);
    ctx.bezierCurveTo(x + 4, y - 8, x + 17, y - 2, x + 13, y + 9);
    ctx.bezierCurveTo(x + 8, y + 22, x - 14, y + 20, x - 13, y + 5);
    ctx.bezierCurveTo(x - 12, y - 6, x - 2, y - 6, x, y - 19);
  } else {
    ctx.fillStyle = '#ffd34d';
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 8 : 18, t = -Math.PI / 2 + i * Math.PI / 5;
      ctx.lineTo(x + r * Math.cos(t), y + r * Math.sin(t));
    }
  }
  ctx.fill();
}

function drawRing(ctx, x, y, r, color, width, glow = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.stroke();
  ctx.restore();
}

async function renderProfileCard(userDoc, member, rankStr, isVip, lookOverride) {
  const look = lookOverride || userDoc.deco || {};
  const bg = DECOS[look.bg];
  const accent = DECOS[look.accent]?.color || UI.accent;
  const { canvas, ctx } = baseCard(1000, 700, accent);
  if (bg) {
    const grad = ctx.createLinearGradient(0, 0, 1000, 700);
    grad.addColorStop(0, bg.colors[0]);
    grad.addColorStop(1, bg.colors[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 10, 1000, 690);
    if (bg.stars) for (let n = 0; n < 100; n++) circle(ctx, (n * 137) % 1000, 10 + (n * 71) % 690, n % 9 ? 1.5 : 3, 'rgba(255,255,255,0.7)');
  }

  await avatarCircle(ctx, member.user, 150, 160, 95);
  const ringColor = look.frame === 'goldring' ? UI.gold : accent;
  drawRing(ctx, 150, 160, 102, ringColor, 8, look.frame === 'neon' ? 30 : 0);
  if (look.frame === 'doublering') drawRing(ctx, 150, 160, 118, ringColor, 4);
  if (look.frame === 'flowercrown') {
    for (let n = 0; n < 7; n++) {
      const t = Math.PI * (1.12 + n * 0.127), x = 150 + 108 * Math.cos(t), y = 160 + 108 * Math.sin(t);
      for (let p = 0; p < 5; p++) circle(ctx, x + 11 * Math.cos(p * 1.256), y + 11 * Math.sin(p * 1.256), 9, n % 2 ? '#ffffff' : '#ff9fc2');
      circle(ctx, x, y, 7, '#ffd34d');
    }
  }

  label(ctx, member.user.username, 300, 90, 58, UI.text, 'left', 660);
  label(ctx, `${isVip ? 'VIP  |  ' : ''}${userDoc.equippedRole || 'Default Prism'}`, 300, 152, 34, accent, 'left', 660);
  label(ctx, `Wealth rank ${rankStr}`, 300, 200, 30, '#d5d5e0');
  (look.badges || []).forEach((b, i) => drawBadge(ctx, b, 327 + i * 65, 253));
  if (look.quote) label(ctx, `“${look.quote}”`, 40, 325, 34, UI.text, 'left', 920, false);

  const need = getRequiredXp(userDoc.level || 1);
  label(ctx, `Level ${userDoc.level || 1}`, 40, 385, 38);
  label(ctx, `${userDoc.exp || 0} / ${need} XP`, 960, 385, 30, '#d5d5e0', 'right');
  box(ctx, 40, 415, 920, 30, 'rgba(0,0,0,0.4)');
  bar(ctx, 40, 415, 920, 30, 0, accent);
  const ratio = Math.min(1, (userDoc.exp || 0) / need);
  if (ratio > 0) box(ctx, 40, 415, Math.max(40, 920 * ratio), 30, accent);

  const stats = [
    ['CRYSTALS', (userDoc.balance || 0).toLocaleString('en-US')],
    ['STATUS', userDoc.spouseId ? 'Married' : userDoc.datingPartnerId ? 'Dating' : 'Single'],
    ['BLOOMS', `${userDoc.harvestedPlants?.length || 0}`],
    ['LOVIES', `${userDoc.loviesCount || 0}`]
  ];
  stats.forEach(([k, v], i) => {
    const x = 40 + (i % 2) * 470, y = 470 + Math.floor(i / 2) * 110;
    box(ctx, x, y, 450, 100, 'rgba(0,0,0,0.38)');
    label(ctx, k, x + 25, y + 28, 24, '#d5d5e0');
    label(ctx, v, x + 25, y + 68, 40, UI.text, 'left', 400);
  });
  return canvas.toBuffer('image/png');
}

// ==========================================
// MAKE IT A QUOTE
// ==========================================
const QUOTE_THEMES = {
  crystal: ['#0b0918', '#2b1d5c', '#ffffff', '#b7a6ff'],
  moonlight: ['#eef0ff', '#cfc6f5', '#1d1638', '#5b45b8'],
  sakura: ['#2a0f22', '#7a355c', '#fff5fa', '#ffb3d4'],
  galaxy: ['#050816', '#123a5c', '#f2fbff', '#67e8f9'],
  gold: ['#100c05', '#453208', '#fff4d6', '#f5c451']
};
const QUOTE_FONTS = { sans: 'sans-serif', serif: 'serif', mono: 'monospace' };
const nextKey = (obj, key) => { const keys = Object.keys(obj); return keys[(keys.indexOf(key) + 1) % keys.length]; };

// Emojis are drawn as images, so they show up even if the host has no emoji font
const EMOJI_BASE = 'https://cdn.jsdelivr.net/npm/emoji-datasource-twitter@15.1.2/img/twitter/64/';
const emojiCache = new Map();
function loadEmoji(key) {
  if (!emojiCache.has(key)) {
    const urls = key.startsWith('custom:')
      ? [`https://cdn.discordapp.com/emojis/${key.slice(7)}.png`]
      : [key, `${key}-fe0f`, key.replace(/-fe0f/g, '')].map(k => `${EMOJI_BASE}${k}.png`);
    emojiCache.set(key, (async () => {
      for (const url of urls) {
        try {
          const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
          if (res.ok) return await loadImage(Buffer.from(await res.arrayBuffer()));
        } catch {}
      }
      emojiCache.delete(key);
      return null;
    })());
  }
  return emojiCache.get(key);
}

// Splits text into words made of letters and emoji images
async function toWords(text) {
  const words = [[]];
  const segmenter = new Intl.Segmenter();
  for (const part of text.normalize('NFKC').split(/(<a?:\w+:\d+>)/)) {
    const custom = part.match(/^<a?:\w+:(\d+)>$/);
    const pieces = custom ? [part] : [...segmenter.segment(part)].map(x => x.segment);
    for (const piece of pieces) {
      if (/^\s+$/.test(piece)) { words.push([]); continue; }
      const isEmoji = custom || /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(piece);
      if (!isEmoji) { words[words.length - 1].push({ t: piece }); continue; }
      const key = custom ? `custom:${custom[1]}` : [...piece].map(c => c.codePointAt(0).toString(16).padStart(4, '0')).join('-');
      const img = await loadEmoji(key);
      if (img) words[words.length - 1].push({ img });
    }
  }
  return words.filter(w => w.length);
}

const atomWidth = (ctx, a, size) => a.img ? size * 1.15 : ctx.measureText(a.t).width;
const lineWidth = (ctx, line, size) => line.reduce((sum, a) => sum + atomWidth(ctx, a, size), 0);

function wrapWords(ctx, words, size, max) {
  const lines = [[]];
  for (const word of words) {
    const line = lines[lines.length - 1];
    const next = line.length ? [...line, { t: ' ' }, ...word] : [...word];
    if (lineWidth(ctx, next, size) <= max) { lines[lines.length - 1] = next; continue; }
    if (line.length) lines.push([]);
    for (const atom of word) {
      if (lineWidth(ctx, [...lines[lines.length - 1], atom], size) > max) lines.push([]);
      lines[lines.length - 1].push(atom);
    }
  }
  return lines;
}

// Draws one centred line of letters and emojis, shrinking it if it is too wide
function drawLine(ctx, line, cx, y, size, color, font, max, style = '') {
  let s = size;
  ctx.font = `${style}${s}px ${font}`;
  while (lineWidth(ctx, line, s) > max && s > 12) { s -= 1; ctx.font = `${style}${s}px ${font}`; }
  let x = cx - lineWidth(ctx, line, s) / 2;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const a of line) {
    if (a.img) ctx.drawImage(a.img, x + s * 0.07, y - s / 2, s, s);
    else ctx.fillText(a.t, x, y);
    x += atomWidth(ctx, a, s);
  }
}
const oneLine = words => words.flatMap((w, i) => i ? [{ t: ' ' }, ...w] : w);

function crystalShape(ctx, x, y, w, h, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - h); ctx.lineTo(x + w, y - h / 3); ctx.lineTo(x + w * 0.6, y + h); ctx.lineTo(x - w * 0.6, y + h); ctx.lineTo(x - w, y - h / 3);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = alpha * 1.8;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - w, y - h / 3); ctx.lineTo(x, y); ctx.lineTo(x + w, y - h / 3); ctx.moveTo(x, y - h); ctx.lineTo(x, y); ctx.lineTo(x, y + h);
  ctx.stroke();
  ctx.restore();
}

function hexPath(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const t = -Math.PI / 2 + i * Math.PI / 3;
    ctx.lineTo(cx + r * Math.cos(t), cy + r * Math.sin(t));
  }
  ctx.closePath();
}

async function renderQuoteImage(text, author, name, quoter, look) {
  const [from, to, color, accent] = QUOTE_THEMES[look.theme];
  const font = QUOTE_FONTS[look.font];
  const canvas = createCanvas(1000, 600);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1000, 600);
  grad.addColorStop(0, from);
  grad.addColorStop(1, to);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1000, 600);

  const glow = ctx.createRadialGradient(190, 240, 40, 190, 240, 330);
  glow.addColorStop(0, `${accent}66`);
  glow.addColorStop(1, `${accent}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1000, 600);

  // stars and crystals
  for (let n = 0; n < 80; n++) circle(ctx, (n * 137 + 41) % 1000, (n * 89 + 23) % 600, n % 11 ? 1.4 : 3, `${accent}aa`);
  [[945, 505, 34, 70], [892, 535, 22, 45], [975, 450, 16, 34], [50, 540, 24, 50], [92, 565, 15, 30], [940, 75, 14, 30]]
    .forEach(([x, y, w, h]) => crystalShape(ctx, x, y, w, h, accent, 0.22));
  ctx.strokeStyle = `${accent}77`;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 18, 18, 964, 564, 26);
  ctx.stroke();

  // crystal-cut avatar
  ctx.save();
  hexPath(ctx, 190, 230, 135);
  ctx.clip();
  try {
    ctx.drawImage(await loadImage(author.displayAvatarURL({ extension: 'png', forceStatic: true, size: 512 })), 55, 95, 270, 270);
  } catch {}
  ctx.restore();
  if (look.bw) {
    const img = ctx.getImageData(55, 95, 270, 270);
    for (let i = 0; i < img.data.length; i += 4) {
      const p = i / 4, x = (p % 270) - 135, y = Math.floor(p / 270) - 135;
      if (Math.abs(x) > 117 || Math.abs(x) * 0.577 + Math.abs(y) > 135) continue;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11;
    }
    ctx.putImageData(img, 55, 95);
  }
  ctx.save();
  ctx.shadowColor = accent;
  ctx.shadowBlur = 30;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  hexPath(ctx, 190, 230, 138);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = `${accent}88`;
  ctx.lineWidth = 2;
  hexPath(ctx, 190, 230, 153);
  ctx.stroke();

  drawLine(ctx, oneLine(await toWords(name)), 190, 420, 36, color, 'sans-serif', 300, 'bold ');
  drawLine(ctx, oneLine(await toWords(`@${author.username}`)), 190, 462, 26, accent, 'sans-serif', 300);

  // the quote itself, shrunk until it fits
  const words = await toWords(text);
  let size = 56, lines;
  do {
    ctx.font = `${size}px ${font}`;
    lines = wrapWords(ctx, words, size, 540);
    size -= 2;
  } while (lines.length * (size + 2) * 1.3 > 320 && size > 20);
  size += 2;

  ctx.fillStyle = `${accent}55`;
  ctx.font = 'bold 150px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('“', 395, 110);
  ctx.fillText('”', 915, 440);
  let y = 270 - ((lines.length - 1) * size * 1.3) / 2;
  for (const line of lines) { drawLine(ctx, line, 655, y, size, color, font, 540); y += size * 1.3; }

  // divider with a small crystal, then the credit line
  ctx.fillStyle = `${accent}88`;
  ctx.fillRect(180, 505, 290, 2);
  ctx.fillRect(530, 505, 290, 2);
  crystalShape(ctx, 500, 506, 10, 18, accent, 0.55);
  drawLine(ctx, oneLine(await toWords(`Quoted by ${quoter}, showing their peak unemployment 🥹🥹`)), 500, 545, 26, accent, 'sans-serif', 760, 'italic ');
  return canvas.toBuffer('image/png');
}

async function makeItAQuote(message, args, isStaff) {
  if (!message.reference?.messageId) return message.reply('Reply to a message with `cry!miq`. Extras: `crystal moonlight sakura galaxy gold` `sans serif mono` `bw`');
  const target = await message.fetchReference().catch(() => null);
  if (!target) return message.reply('That message vanished.');
  const text = target.cleanContent.replace(/\s+/g, ' ').trim();
  if (!text) return message.reply('Nothing to quote. I need actual words.');
  if (text.length > 300) return message.reply('That is an essay, not a quote. 300 characters max.');

  const words = args.map(a => a.toLowerCase());
  const look = {
    theme: words.find(w => Object.hasOwn(QUOTE_THEMES, w)) || 'crystal',
    font: words.find(w => Object.hasOwn(QUOTE_FONTS, w)) || 'serif',
    bw: words.includes('bw')
  };
  const member = await message.guild.members.fetch(target.author.id).catch(() => null);
  const name = member?.displayName || target.author.globalName || target.author.username;
  const quoter = message.member.displayName || message.author.username;
  const draw = async () => new AttachmentBuilder(await renderQuoteImage(text, target.author, name, quoter, look), { name: 'quote.png' });
  const button = (id, labelText, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setLabel(labelText).setStyle(style);
  const row = () => new ActionRowBuilder().addComponents(
    button('q_theme', `Theme: ${look.theme}`), button('q_font', `Font: ${look.font}`),
    button('q_bw', look.bw ? 'Colour PFP' : 'B&W PFP'), button('q_del', 'Delete', ButtonStyle.Danger));

  const sent = await message.reply({ files: [await draw()], components: [row()] });
  const collector = sent.createMessageComponentCollector({ componentType: ComponentType.Button, time: 120000 });
  let deleted = false;
  collector.on('collect', async i => {
    try {
      const requester = i.user.id === message.author.id;
      // the person being quoted can always remove it
      if (i.customId === 'q_del') {
        if (!requester && i.user.id !== target.author.id && !isStaff && i.user.id !== VIP_USER_ID) return i.reply({ content: 'Not yours to delete.', ephemeral: true });
        deleted = true;
        collector.stop();
        return await sent.delete();
      }
      if (!requester) return i.reply({ content: 'Make your own with cry!miq.', ephemeral: true });
      if (i.customId === 'q_theme') look.theme = nextKey(QUOTE_THEMES, look.theme);
      if (i.customId === 'q_font') look.font = nextKey(QUOTE_FONTS, look.font);
      if (i.customId === 'q_bw') look.bw = !look.bw;
      await i.deferUpdate();
      await i.editReply({ files: [await draw()], attachments: [], components: [row()] });
    } catch (err) {
      console.error('Quote Error:', err);
    }
  });
  collector.on('end', () => { if (!deleted) sent.edit({ components: [] }).catch(() => {}); });
}

// ==========================================
// SERVER CONFIG, HELP, TOGGLES & TICKETS
// ==========================================
const ACCENT = '#8b7cf6';
const pick = (...lines) => lines[Math.floor(Math.random() * lines.length)];
class Card extends EmbedBuilder {
  toJSON() {
    const { title, description, ...rest } = super.toJSON();
    const text = [title && `## ${title}`, description].filter(Boolean).join('\n');
    return text ? { ...rest, description: text } : rest;
  }
}
const homeGuildId = () => process.env.HOME_GUILD_ID || MAIN_SERVER_ID;
let dbReady = false;

function panel(title, body, color = ACCENT) {
  return new Card().setColor(color).setDescription(`## ${title}\n${body}`);
}

const guildConfigSchema = new mongoose.Schema({
  guildId: { type: String, required: true, unique: true },
  disabled: { type: Map, of: [String], default: {} }, // channelId -> disabled commands/categories
  ticketStaffRoleId: String,
  ticketLogChannelId: String,
  ticketCategoryId: String,
  ticketCount: { type: Number, default: 0 },
  roleIds: { type: Map, of: String, default: {} }
});
const GuildConfig = mongoose.model('CrystalGuild', guildConfigSchema, 'crystalguilds');
const getConfig = guildId => GuildConfig.findOneAndUpdate({ guildId }, {}, { upsert: true, new: true, setDefaultsOnInsert: true });

// One list drives both cry!help and cry!disable
const CATEGORIES = {
  economy: { title: '💎 Economy', cmds: ['work', 'daily', 'beg', 'bal', 'pay', 'lb', 'rank'] },
  shop: { title: '🛍️ Shop & Roles', cmds: ['shop', 'buy', 'sell', 'inv', 'roleshop', 'buyrole', 'equip', 'unequip', 'myroles', 'decoshop', 'preview', 'buydeco', 'equipdeco', 'unequipdeco', 'mydecos', 'quote'] },
  games: { title: '🎮 Games', cmds: ['slots', 'rps', 'chessduel', 'trivia', 'imposter', 'imposterlearn', 'crystalstorm', 'cf', 'dice'] },
  garden: { title: '🌱 Garden', cmds: ['sow', 'water', 'fertilise', 'harvest', 'plants'] },
  love: { title: '💞 Love', cmds: ['propose', 'breakup', 'marry', 'divorce', 'love', 'partner', 'ship'] },
  social: { title: '🤝 Social', cmds: ['hug', 'pat', 'kiss', 'highfive', 'dance', 'laugh', 'blush', 'poke', 'pinch', 'bite', 'bonk', 'slap', 'punch'] },
  fun: { title: '✨ Fun', cmds: ['gay', 'lesbian', 'rate', 'pickup', 'roast', 'anonymous', 'miq'] },
  utility: { title: '🧰 Utility', cmds: ['profile', 'cd', 'afk', 'snipe', 'setbirthday', 'updatebirthday', 'removebirthday', 'birthdays', 'userinfo', 'serverinfo'] }
};
const ALIASES = { balance: 'bal', send: 'pay', leaderboard: 'lb', p: 'profile', me: 'profile', inventory: 'inv', fertilize: 'fertilise', makeitaquote: 'miq', rockpaperscissors: 'rps', coinflip: 'cf', roll: 'dice', whois: 'userinfo' };
const categoryOf = cmd => Object.keys(CATEGORIES).find(k => CATEGORIES[k].cmds.includes(cmd));

function helpPage(page) {
  const keys = page === 0 ? ['economy', 'shop', 'games', 'garden'] : ['love', 'social', 'fun', 'utility'];
  const body = keys.map(k => `### ${CATEGORIES[k].title}\n${CATEGORIES[k].cmds.map(c => `\`${c}\``).join(' ')}`).join('\n');
  return panel('CrystalBot Commands', `Start every command with **cry!**\n${body}`).setFooter({ text: `Page ${page + 1}/2 | You read this far. Proud of you.` });
}

function adminPanel() {
  return panel('Staff Commands', [
    '### 🛡️ Moderation', '`ban` `unban` `mute` `unmute` `warn` `warnings` `clearwarns` `clearquote` `purge` `lock` `unlock`',
    '### ⚙️ Server setup', '`createroles` `setup-roles` `poll` `ticketsetup`',
    '### 🔕 Turn commands off or on', '`disable <name> [#channel]`', '`enable <name> [#channel]`', '`disabled`',
    `Names: any command, \`all\`, or ${Object.keys(CATEGORIES).map(k => `\`${k}\``).join(' ')}`,
    '### 💎 Crystals', '`ac @user <amount>` `rc @user <amount>`'
  ].join('\n'));
}

// Fresh anime GIF from nekos.best (free, no key). The message still sends if it is down.
async function fetchGif(command) {
  const category = command === 'pinch' ? 'poke' : command;
  try {
    const res = await fetch(`https://nekos.best/api/v2/${category}`, {
      headers: { 'User-Agent': `CrystalBot/1.0 (https://discord.com/oauth2/authorize?client_id=${client.user.id})` },
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).results?.[0]?.url;
  } catch (err) {
    console.error('GIF Error:', err.message);
    return null;
  }
}

// Each server has its own role IDs. This maps a main-server role to the local copy.
const roleMaps = new Map();
const rid = (guildId, mainId) => roleMaps.get(guildId)?.get(mainId) || mainId;

async function createRoles(message, config) {
  const source = client.guilds.cache.get(homeGuildId());
  if (!source) return message.reply('I cannot see the main server, so I have nothing to copy.');
  if (source.id === message.guild.id) return message.reply('This is the main server. The roles are already here.');
  await message.reply('🎨 Copying roles. Give me a minute.');
  const originals = await source.roles.fetch();
  const existing = await message.guild.roles.fetch();
  const ids = [...new Set([...ROLE_CATALOG.map(r => r.roleId), ...Object.values(REACTION_ROLES_MAP)])];
  let made = 0, failed = 0;
  for (const id of ids) {
    const original = originals.get(id);
    if (!original) { failed++; continue; }
    const copy = existing.get(config.roleIds.get(id));
    if (copy) {
      if (copy.mentionable !== original.mentionable) await copy.setMentionable(original.mentionable).catch(() => {});
      continue;
    }
    try {
      // only reuse a same-named role if it grants no permissions
      const same = existing.find(r => r.name === original.name && r.permissions.bitfield === 0n);
      const role = same || await message.guild.roles.create({ name: original.name, color: original.color, mentionable: original.mentionable, permissions: [], reason: 'CrystalBot role copy' });
      config.roleIds.set(id, role.id);
      await config.save();
      if (!same) made++;
    } catch (err) {
      console.error('Role copy error:', err.message);
      failed++;
    }
  }
  roleMaps.set(message.guild.id, new Map(config.roleIds));
  return message.channel.send(`✅ Done. **${made}** roles created${failed ? `, **${failed}** failed (check my Manage Roles permission, then run it again)` : ''}. Now run \`cry!setup-roles\` in your roles channel.`);
}

// Returns true if the command was one of the new ones and has been handled
async function handleServerCommand(message, command, args, isAdmin) {
  if (command === 'help') {
    let page = 0;
    const row = () => new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('h0').setLabel('Page 1').setStyle(page === 0 ? ButtonStyle.Primary : ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('h1').setLabel('Page 2').setStyle(page === 1 ? ButtonStyle.Primary : ButtonStyle.Secondary));
    const msg = await message.reply({ embeds: [helpPage(0)], components: [row()] });
    const col = msg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 120000 });
    col.on('collect', async i => {
      if (i.user.id !== message.author.id) return i.reply({ content: 'Type cry!help to get your own.', ephemeral: true });
      page = i.customId === 'h1' ? 1 : 0;
      await i.update({ embeds: [helpPage(page)], components: [row()] });
    });
    col.on('end', () => msg.edit({ components: [] }).catch(() => {}));
    return true;
  }

  const staffAny = isAdmin || [PermissionFlagsBits.ModerateMembers, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.BanMembers].some(p => message.member.permissions.has(p));
  if (command === 'admin') {
    await message.reply(staffAny ? { embeds: [adminPanel()] } : 'Only staff can open this.');
    return true;
  }

  if (!['disable', 'enable', 'disabled', 'ticketsetup', 'createroles'].includes(command)) return false;
  if (!isAdmin) { await message.reply('You need Administrator permission for this.'); return true; }
  const config = await getConfig(message.guild.id);
  const channel = message.mentions.channels.first() || message.channel;

  if (command === 'createroles') {
    await createRoles(message, config);
    return true;
  }

  if (command === 'disabled') {
    const lines = [...config.disabled.entries()].filter(([, l]) => l.length).map(([id, l]) => `<#${id}>: ${l.map(x => `\`${x}\``).join(' ')}`);
    await message.reply({ embeds: [panel('Turned off', lines.join('\n') || 'Everything is on.')] });
    return true;
  }

  if (command === 'ticketsetup') {
    const role = message.mentions.roles.first();
    const log = message.mentions.channels.first();
    if (!role || !log?.isTextBased()) { await message.reply('Usage: `cry!ticketsetup @StaffRole #log-channel` (run it where the panel should appear)'); return true; }
    let category = message.guild.channels.cache.get(config.ticketCategoryId);
    if (!category) category = await message.guild.channels.create({ name: 'Tickets', type: ChannelType.GuildCategory });
    Object.assign(config, { ticketStaffRoleId: role.id, ticketLogChannelId: log.id, ticketCategoryId: category.id });
    await config.save();
    const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_open').setLabel('Open a ticket').setEmoji('🎫').setStyle(ButtonStyle.Primary));
    await message.channel.send({ embeds: [panel('Need help?', 'Press the button to open a private chat with the staff team.')], components: [row] });
    await message.delete().catch(() => {});
    return true;
  }

  const raw = (args.find(a => !a.startsWith('<#')) || '').toLowerCase();
  const name = ALIASES[raw] || raw;
  if (name !== 'all' && !CATEGORIES[name] && !categoryOf(name)) { await message.reply(`Usage: \`cry!${command} <command or category> [#channel]\`. See \`cry!admin\` for names.`); return true; }
  let list = [...(config.disabled.get(channel.id) || [])];
  if (command === 'disable') list = [...new Set([...list, name])];
  else list = name === 'all' ? [] : list.filter(x => x !== name);
  config.disabled.set(channel.id, list);
  await config.save();
  const note = command === 'enable' && list.includes('all') ? ' `all` is still off here, so run `cry!enable all` to clear it.' : '';
  await message.reply(`**${name}** is now ${command === 'disable' ? 'off' : 'on'} in <#${channel.id}>.${note}`);
  return true;
}

async function isDisabled(message, command) {
  const category = categoryOf(command);
  if (!category) return false; // help, admin, moderation and setup can never be disabled
  const config = await GuildConfig.findOne({ guildId: message.guild.id });
  const list = config?.disabled.get(message.channel.id) || [];
  return list.includes('all') || list.includes(command) || list.includes(category);
}

const openingTickets = new Set();
async function buildTranscript(channel) {
  const all = [];
  let before;
  for (let i = 0; i < 10; i++) {
    const batch = await channel.messages.fetch({ limit: 100, before });
    if (!batch.size) break;
    all.push(...batch.values());
    before = batch.last().id;
  }
  return all.reverse().map(m => `[${m.createdAt.toISOString()}] ${m.author.tag}: ${m.content} ${m.attachments.map(a => a.url).join(' ')}`).join('\n') || 'No messages.';
}

// Buttons are handled here so tickets keep working after a restart
client.on('interactionCreate', async i => {
  if (!i.isButton() || !i.customId.startsWith('ticket_') || !i.guild) return;
  try {
    await i.deferReply({ ephemeral: true });
    const config = await getConfig(i.guild.id);
    const isStaffMember = i.member.roles.cache.has(config.ticketStaffRoleId) || i.member.permissions.has(PermissionFlagsBits.Administrator) || i.user.id === VIP_USER_ID;

    if (i.customId === 'ticket_open') {
      const key = `${i.guild.id}_${i.user.id}`;
      if (openingTickets.has(key)) return i.editReply('Your ticket is already being created.');
      openingTickets.add(key);
      try {
        const channels = await i.guild.channels.fetch();
        const open = channels.find(c => c?.topic === `ticket:${i.user.id}`);
        if (open) return await i.editReply(`You already have a ticket: <#${open.id}>`);
        const num = (await GuildConfig.findOneAndUpdate({ guildId: i.guild.id }, { $inc: { ticketCount: 1 } }, { new: true })).ticketCount;
        const allow = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles];
        const channel = await i.guild.channels.create({
          name: `ticket-${String(num).padStart(4, '0')}`,
          type: ChannelType.GuildText,
          parent: config.ticketCategoryId,
          topic: `ticket:${i.user.id}`,
          permissionOverwrites: [
            { id: i.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: i.user.id, allow },
            { id: config.ticketStaffRoleId, allow },
            { id: client.user.id, allow: [...allow, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.EmbedLinks] }
          ]
        });
        const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Close ticket').setEmoji('🔒').setStyle(ButtonStyle.Danger));
        await channel.send({ content: `<@${i.user.id}> <@&${config.ticketStaffRoleId}>`, allowedMentions: { users: [i.user.id], roles: [config.ticketStaffRoleId] }, embeds: [panel(`Ticket #${num}`, 'Tell us what you need. Staff will reply here.')], components: [row] });
        return await i.editReply(`Your ticket is ready: <#${channel.id}>`);
      } finally {
        openingTickets.delete(key);
      }
    }

    if (i.customId === 'ticket_close') {
      const ownerId = i.channel.topic?.replace('ticket:', '');
      if (!ownerId || (i.user.id !== ownerId && !isStaffMember)) return i.editReply('Only the ticket owner or staff can close this.');
      const log = i.guild.channels.cache.get(config.ticketLogChannelId);
      if (!log) return i.editReply('The log channel is missing. Ask an admin to run cry!ticketsetup again.');
      const file = new AttachmentBuilder(Buffer.from(await buildTranscript(i.channel)), { name: `${i.channel.name}.txt` });
      await log.send({ content: `**${i.channel.name}** opened by <@${ownerId}>, closed by <@${i.user.id}>`, files: [file], allowedMentions: { parse: [] } });
      await i.editReply('Transcript saved. Closing in 5 seconds.');
      setTimeout(() => i.channel.delete().catch(() => {}), 5000);
    }
  } catch (err) {
    console.error('Ticket Error:', err);
    i.editReply('Ticket failed. Check that I have Manage Channels and Manage Roles.').catch(() => {});
  }
});

// Moves old (single-server) data into your main server, then fixes the database index
client.once('ready', async () => {
  try {
    const home = homeGuildId();
    if (!home) throw new Error('Set HOME_GUILD_ID in your environment to your main server ID.');
    await User.collection.updateMany({ guildId: { $exists: false } }, { $set: { guildId: home } });
    await User.syncIndexes();
    for (const c of await GuildConfig.find({})) roleMaps.set(c.guildId, new Map(c.roleIds));
    dbReady = true;
    console.log('Database ready (per-server data)');
  } catch (err) {
    console.error('Migration failed, commands are paused:', err);
  }
});

// ==========================================
// 4. GUILD MEMBER EVENT LISTENERS
// ==========================================
client.on('guildMemberAdd', async (member) => {
  try {
    const channel = pickChannel(member.guild, WELCOME_CHANNELS);
    if (!channel) return;

    const attachment = new AttachmentBuilder(await renderWelcomeCard(member), { name: 'welcome-card.png' });

    await channel.send({
      content: `${member} has arrived. Grab your roles, act normal, fail happily.`,
      files: [attachment]
    });
  } catch (err) {
    console.error('Welcome Card Error:', err);
  }
});

client.on('guildMemberRemove', async (member) => {
  try {
    const channel = pickChannel(member.guild, GOODBYE_CHANNELS);
    if (!channel) return;

    const goodbyeEmbed = new Card()
      .setColor('#4a6572')
      .setTitle('👋 And they left')
      .setDescription(`**${member.user.username}** left. We will pretend to be fine.`)
      .setFooter({ text: `Member count now: ${member.guild.memberCount}` })
      .setTimestamp();

    await channel.send({ embeds: [goodbyeEmbed] });
  } catch (err) {
    console.error('Goodbye Embed Error:', err);
  }
});

// ==========================================
// 5. REACTION ROLE LISTENERS
// ==========================================
client.on('messageReactionAdd', async (reaction, user) => {
  if (user.bot) return;

  if (reaction.partial) {
    try { await reaction.fetch(); } catch { return; }
  }
  if (reaction.message.partial) {
    try { await reaction.message.fetch(); } catch { return; }
  }

  const mainRoleId = REACTION_ROLES_MAP[reaction.emoji.name];
  if (!mainRoleId) return;
  const roleId = rid(reaction.message.guildId, mainRoleId);

  const guild = reaction.message.guild;
  if (!guild) return;
  if (reaction.message.author?.id !== client.user.id || !reaction.message.embeds[0]?.description?.includes(`<@&${roleId}>`)) return;

  try {
    const member = await guild.members.fetch(user.id);
    if (member) {
      await member.roles.add(roleId);
    }
  } catch (err) {
    console.error(`Could not add role ${roleId} to${user.tag}:`, err.message);
  }
});

client.on('messageReactionRemove', async (reaction, user) => {
  if (user.bot) return;

  if (reaction.partial) {
    try { await reaction.fetch(); } catch { return; }
  }
  if (reaction.message.partial) {
    try { await reaction.message.fetch(); } catch { return; }
  }

  const mainRoleId = REACTION_ROLES_MAP[reaction.emoji.name];
  if (!mainRoleId) return;
  const roleId = rid(reaction.message.guildId, mainRoleId);

  const guild = reaction.message.guild;
  if (!guild) return;
  if (reaction.message.author?.id !== client.user.id || !reaction.message.embeds[0]?.description?.includes(`<@&${roleId}>`)) return;

  try {
    const member = await guild.members.fetch(user.id);
    if (member) {
      await member.roles.remove(roleId);
    }
  } catch (err) {
    console.error(`Could not remove role ${roleId} from${user.tag}:`, err.message);
  }
});

// ==========================================
// CELESTIAL STARBOARD / HALL OF FAME
// ==========================================
client.on('messageReactionAdd', async (reaction, user) => {
  if (user.bot) return;

  if (reaction.partial) {
    try { await reaction.fetch(); } catch { return; }
  }
  if (reaction.message.partial) {
    try { await reaction.message.fetch(); } catch { return; }
  }

  const validTriggers = ['⭐', '🌟', '💎', 'emoji_51'];
  const isMatch = validTriggers.includes(reaction.emoji.name) || reaction.emoji.id === '1531598791063638036';
  if (!isMatch) return;

  if (reaction.count === 5) {
    const starChannel = pickChannel(reaction.message.guild, STARBOARD_CHANNELS);
    if (!starChannel || starChannel.id === reaction.message.channel.id) return;

    const starEmbed = new Card()
      .setColor('#ffd700')
      .setAuthor({ name: reaction.message.author.tag, iconURL: reaction.message.author.displayAvatarURL({ dynamic: true }) })
      .setDescription(reaction.message.content || '*(picture, no words needed)*')
      .addFields({ name: 'Source', value: `[Go see it](${reaction.message.url})`, inline: true })
      .setFooter({ text: `Message ID: ${reaction.message.id} • 5x${reaction.emoji.name}` })
      .setTimestamp(reaction.message.createdAt);

    if (reaction.message.attachments.size > 0) {
      starEmbed.setImage(reaction.message.attachments.first().url);
    }

    await starChannel.send({
      content: `⭐ **This one is going in the history books** from <#${reaction.message.channel.id}>`,
      embeds: [starEmbed]
    }).catch(() => {});
  }
});

// ==========================================
// SNIPE LISTENER
// ==========================================
client.on('messageDelete', async (message) => {
  if (!message || message.partial || message.author?.bot || !message.guild) return;

  global.snipes.set(message.channel.id, {
    content: message.content || '',
    author: message.author,
    member: message.member,
    timestamp: Date.now(),
    attachments: message.attachments.map(a => a.url)
  });
});

// ==========================================
// 6. READY & STATUS
// ==========================================
client.once('ready', () => {
  console.log(`✨ CrystalBot is online as ${client.user.tag}`);
  console.log(`💎 All engines loaded: Market, Wardrobe, Games, Economy, Love, Nursery`);

  setInterval(async () => {
    const now = new Date();
    const currentDay = now.getDate();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();

    if (!dbReady) return;
    const birthdayUsers = await User.find({
      'birthday.day': currentDay,
      'birthday.month': currentMonth,
      $or: [{ lastBirthdayYear: { $ne: currentYear } }, { lastBirthdayYear: null }]
    });

    for (const doc of birthdayUsers) {
      doc.balance += 500;
      doc.lastBirthdayYear = currentYear;
      await doc.save();

      const guild = client.guilds.cache.get(doc.guildId);
      const channel = guild?.systemChannel;
      if (channel && await guild.members.fetch(doc.userId).catch(() => null)) {
        channel.send(`🎂 Happy birthday <@${doc.userId}>! One year older, **500** ${cryCoin} richer. Fair trade.`).catch(() => {});
      }
    }
  }, 1800000);
});

// ==========================================
// 7. MESSAGE DISPATCHER & COMMAND ROUTING
// ==========================================
client.on('messageCreate', async message => {
  if (message.author.bot || !message.guild || !dbReady) return;
  const gid = message.guild.id;
  const isHome = gid === homeGuildId();

  const quotePing = message.reference && [...message.content.matchAll(/<@&(\d+)>/g)]
    .some(m => message.guild.roles.cache.get(m[1])?.name.toLowerCase() === 'cryquote');
  if (quotePing) {
    const isVipQuote = message.author.id === VIP_USER_ID;
    if (!isVipQuote && await isDisabled(message, 'miq')) return;
    if (!isVipQuote && checkCooldown(`${gid}_miq_${message.author.id}`, 8000) > 0) return;
    const extras = message.content.replace(/<@[&!]?\d+>/g, ' ').trim().split(/\s+/);
    return makeItAQuote(message, extras, message.member.permissions.has(PermissionFlagsBits.ManageMessages))
      .catch(err => console.error('Quote Error:', err));
  }

  // AFK AUTO-RESPONSE & CLEAR ENGINE
  if (global.afkUsers.has(`${gid}_${message.author.id}`)) {
    const afkData = global.afkUsers.get(`${gid}_${message.author.id}`);
    global.afkUsers.delete(`${gid}_${message.author.id}`);
    const timeAway = formatDuration(Math.max(1, Math.floor((Date.now() - afkData.timestamp) / 1000)));
    message.reply(`👀 Look who is back, <@${message.author.id}>. Gone for **${timeAway}**.`).then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
  }

  if (message.mentions.users.size > 0) {
    message.mentions.users.forEach(u => {
      if (global.afkUsers.has(`${gid}_${u.id}`)) {
        const data = global.afkUsers.get(`${gid}_${u.id}`);
        const timeAway = formatDuration(Math.floor((Date.now() - data.timestamp) / 1000));
        message.channel.send(`💤 **${u.username}** is away: ${data.reason} (${timeAway} ago). Yelling will not help.`).then(m => setTimeout(() => m.delete().catch(() => {}), 6000));
      }
    });
  }

  // XP Engine
  if (!xpCooldowns.has(`${gid}_${message.author.id}`)) {
    xpCooldowns.add(`${gid}_${message.author.id}`);
    setTimeout(() => xpCooldowns.delete(`${gid}_${message.author.id}`), 30000);

    const user = await getUser(gid, message.author.id);
    const earnedXp = Math.floor(Math.random() * 16) + 25;
    await addExperience(user, earnedXp, message);
    await user.save();
  }

  // Easter Egg Triggers (Only for casual chat, commands bypass)
  if (!PREFIX_REGEX.test(message.content) && message.content.toLowerCase().includes('sarah')) {
    return message.channel.send(pick('Sarah mentioned. Everyone act natural. ✨', 'Ikrr, Sarah is so peak. You are peak too, twin. 🥹', 'Did someone say Sarah? Best part of my day.'));
  }

  if (message.content.toLowerCase().trim() === 'cry!cry') {
    return message.channel.send(pick('Who did this? Sit. Tissues are free, crystals are not. 🥹', 'Aww, no tears on my floor. Who are we missing? 🫂', 'Why are you crying sweetie? I am right here.'));
  }

  // Verify prefix match
  if (!PREFIX_REGEX.test(message.content)) return;

  const rawArgs = message.content.replace(PREFIX_REGEX, '').trim().split(/ +/);
  const command = rawArgs.shift().toLowerCase();
  const args = rawArgs;

  try {
    const isVip = message.author.id === VIP_USER_ID;
    const isAdmin = message.member.permissions.has(PermissionFlagsBits.Administrator) || isVip;
    const can = perm => isAdmin || message.member.permissions.has(perm);
    if (await handleServerCommand(message, command, args, isAdmin)) return;
    if (!isVip && await isDisabled(message, ALIASES[command] || command)) {
      return message.reply('Not here, bestie. That one is off in this channel.').then(m => setTimeout(() => m.delete().catch(() => {}), 5000));
    }

    // ==========================================
    // MODULE: UTILITY
    // ==========================================
    if (command === 'cd') {
      const user = await getUser(gid, message.author.id);

      const workRem = getCooldownTimeRemaining(`${gid}_work_${message.author.id}`, 180000);
      const begRem = getCooldownTimeRemaining(`${gid}_beg_${message.author.id}`, 180000);
      const chessRem = getCooldownTimeRemaining(`${gid}_chess_${message.author.id}`, 180000);
      const imposterRem = getCooldownTimeRemaining(`${gid}_imposter_global`, 600000);
      const stormRem = getCooldownTimeRemaining(`${gid}_crystalstorm_global`, 10800000);

      let dailyStr = 'READY';
      if (user.dailyLastClaimed) {
        const diff = Date.now() - new Date(user.dailyLastClaimed).getTime();
        if (diff < 86400000) dailyStr = formatDuration(Math.ceil((86400000 - diff) / 1000));
      }

      let loveStr = 'READY';
      if (user.lastLoveDate) {
        const diff = Date.now() - new Date(user.lastLoveDate).getTime();
        if (diff < 86400000) loveStr = formatDuration(Math.ceil((86400000 - diff) / 1000));
      }

      let waterStr = 'READY';
      if (user.activePlant && user.activePlant.lastWatered) {
        const diff = Date.now() - new Date(user.activePlant.lastWatered).getTime();
        if (diff < 86400000) waterStr = formatDuration(Math.ceil((86400000 - diff) / 1000));
      }

      const show = v => (v === 'READY' ? '**Ready**' : v);
      const cdEmbed = panel('⏳ Cooldowns', [
        `⛏️ Work: ${show(formatDuration(workRem))} (${user.workAttempts}/40)`,
        `🤲 Beg: ${show(formatDuration(begRem))} (${user.begAttempts}/20)`,
        `🎁 Daily: ${show(dailyStr)}`, `🌱 Water: ${show(waterStr)}`, `💞 Lovies: ${show(loveStr)}`,
        `♟️ Chess: ${show(formatDuration(chessRem))}`, `🏰 Imposter: ${show(formatDuration(imposterRem))}`,
        `⚡ Crystalstorm: ${show(formatDuration(stormRem))}`
      ].join('\n')).setFooter({ text: 'Patience. It is free, unlike the rings.' });

      return message.reply({ embeds: [cdEmbed] });
    }

    // ==========================================
    // MODULE: PROFILE & RANK CARDS
    // ==========================================
    if (command === 'profile' || command === 'p' || command === 'me') {
      const cd = checkCooldown(`${gid}_prof_${message.author.id}`, 60000);
      if (cd > 0 && !isVip) return message.reply(`⏳ You still look the same. **${cd}s**.`);

      const targetMember = message.mentions.members.first() || message.member;
      const userDoc = await getUser(gid, targetMember.id);
      const isTargetVip = targetMember.id === VIP_USER_ID;

      const allSorted = await User.find({ guildId: gid }).sort({ balance: -1 });
      const rankIdx = allSorted.findIndex(u => u.userId === targetMember.id);
      const rankStr = rankIdx !== -1 ? `#${rankIdx + 1}` : 'Unranked';

      const cardBuffer = await renderProfileCard(userDoc, targetMember, rankStr, isTargetVip);
      const attachment = new AttachmentBuilder(cardBuffer, { name: 'profile_card.png' });

      return message.reply({ files: [attachment] });
    }

    if (command === 'rank' || command === 'lb' || command === 'leaderboard') {
      const mode = command === 'rank' ? 'level' : 'crystals';
      const cd = checkCooldown(`${gid}_${mode}_${message.author.id}`, 60000);
      if (cd > 0 && !isVip) return message.reply(`⏳ Easy, speedrunner. **${cd}s** left.`);

      const authorDoc = await getUser(gid, message.author.id);
      const sort = mode === 'level' ? { level: -1, exp: -1 } : { balance: -1 };
      const all = await User.find({ guildId: gid }).sort(sort);
      const ids = all.slice(0, 100).map(d => d.userId);
      const members = await message.guild.members.fetch({ user: ids });
      const rows = all.slice(0, 100).filter(d => members.has(d.userId)).slice(0, 10).map(doc => ({ doc, member: members.get(doc.userId) }));
      const rank = all.findIndex(d => d.userId === message.author.id) + 1;

      const buffer = await renderBoardCard(mode, rows, { doc: authorDoc, rank });
      return message.reply({ files: [new AttachmentBuilder(buffer, { name: `${mode}.png` })] });
    }

    // ==========================================
    // MODULE: ECONOMY
    // ==========================================
    if (command === 'work') {
      const user = await getUser(gid, message.author.id);

      if (user.workAttempts >= 40) {
        if (!user.workResetTime) user.workResetTime = new Date(Date.now() + 86400000);
        await user.save();
        const remSecs = Math.ceil((new Date(user.workResetTime).getTime() - Date.now()) / 1000);
        return message.reply(`🛑 40 shifts done. Even rocks need a break. Back in **${formatDuration(remSecs)}**.`);
      }

      const cd = checkCooldown(`${gid}_work_${message.author.id}`, 180000);
      if (cd > 0) return message.reply(`⏳ Your pickaxe is filing a complaint. **${cd}s**.`);

      const earned = Math.floor(Math.random() * 61) + 20;
      user.balance += earned;
      user.workAttempts += 1;
      await addExperience(user, 15, message);

      let extra = '';
      if (user.workAttempts === 40) {
        user.balance += 500;
        user.workResetTime = new Date(Date.now() + 86400000);
        extra = `\n🎉 All 40 shifts! Employee of the day: **+500 ${cryCoin}**. Now go outside.`;
      }

      await user.save();
      return message.reply(pick(`⛏️ You hit a rock. It had **${earned}** ${cryCoin}. Don't ask.`, `⛏️ Honest work. Weird. **+${earned}** ${cryCoin}.`, `⛏️ The boss paid you **${earned}** ${cryCoin} to look busy.`) + ` (Shift ${user.workAttempts}/40)${extra}`);
    }

    if (command === 'bal' || command === 'balance') {
      const cd = checkCooldown(`${gid}_bal_${message.author.id}`, 60000);
      if (cd > 0 && !isVip) return message.reply(`⏳ Easy, speedrunner. **${cd}s** left.`);

      const target = message.mentions.users.first() || message.author;
      const user = await getUser(gid, target.id);

      const balEmbed = panel(`💰 ${target.username}'s Wallet`, `**${user.balance.toLocaleString()}** ${cryCoin}`)
        .setColor('#f5c451')
        .setThumbnail(target.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: user.balance >= 100000 ? 'Rich. Share maybe?' : user.balance >= 1000 ? 'Not rich. Not broke. Suspicious.' : 'Thoughts and prayers.' });

      return message.reply({ embeds: [balEmbed] });
    }

    if (command === 'daily') {
      const user = await getUser(gid, message.author.id);
      if (user.dailyLastClaimed) {
        const diff = Date.now() - new Date(user.dailyLastClaimed).getTime();
        if (diff < 86400000) {
          const rem = Math.ceil((86400000 - diff) / 1000);
          return message.reply(`⏳ You already got your pocket money. Back in **${formatDuration(rem)}**.`);
        }
      }

      user.balance += 667;
      user.dailyLastClaimed = new Date();
      await addExperience(user, 25, message);
      await user.save();

      return message.reply(`🎁 Pocket money: **667 ${cryCoin}**. Spend it badly.`);
    }

    if (command === 'pay' || command === 'send') {
      const cd = checkCooldown(`${gid}_pay_${message.author.id}`, 60000);
      if (cd > 0 && !isVip) return message.reply(`⏳ Your wallet needs a breather. **${cd}s**.`);

      const target = message.mentions.users.first();
      const amt = parseInt(args[1], 10);

      if (!target || target.bot || target.id === message.author.id) {
        return message.reply(`It goes: \`cry!${command} @user <amount>\``);
      }
      if (isNaN(amt) || amt <= 0) return message.reply('Send a real number. Above zero, genius.');

      const sender = await getUser(gid, message.author.id);
      if (sender.balance < amt) return message.reply(`You have **${sender.balance}** ${cryCoin}. Generous heart, empty pockets.`);

      const receiver = await getUser(gid, target.id);
      sender.balance -= amt;
      receiver.balance += amt;

      await sender.save();
      await receiver.save();

      return message.reply(`💸 **${amt.toLocaleString()}** ${cryCoin} sent to <@${target.id}>. Hope they are worth it.`);
    }

    // ==========================================
    // MODULE: MARKET & WARDROBE
    // ==========================================
    if (command === 'shop') {
      let page = 1;
      const renderShop = (p) => {
        const groups = [['Items', ['mental']], ['Garden', ['nursery', 'seeds']], ['Jewellery', ['jewellery']]];
        const [name, cats] = groups[p - 1];
        const lines = Object.values(MARKET_ITEMS).filter(it => cats.includes(it.category))
          .map(it => `**${it.name}**  ${it.price ? it.price.toLocaleString() : 'Free'} ${cryCoin}\n\`${it.id}\`${it.desc ? `  ${it.desc}` : ''}`).join('\n');
        return panel(`Shop: ${name}`, lines).setFooter({ text: `Page ${p}/3 | cry!buy <id> [amount]` });
      };

      const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('shop_prev').setLabel('◀ Previous').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('shop_next').setLabel('Next ▶').setStyle(ButtonStyle.Primary)
      );

      const msg = await message.reply({ embeds: [renderShop(1)], components: [btnRow] });
      const collector = msg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60000 });

      collector.on('collect', async i => {
        if (i.user.id !== message.author.id) return i.reply({ content: 'Get your own window. Type cry!shop.', ephemeral: true });
        if (i.customId === 'shop_prev') page = page > 1 ? page - 1 : 3;
        else page = page < 3 ? page + 1 : 1;
        await i.update({ embeds: [renderShop(page)], components: [btnRow] });
      });

      collector.on('end', () => {
        btnRow.components.forEach(b => b.setDisabled(true));
        msg.edit({ components: [btnRow] }).catch(() => {});
      });
      return;
    }

    if (command === 'buy') {
      const itemId = (args[0] || '').toLowerCase();
      const qty = parseInt(args[1], 10) || 1;
      const item = MARKET_ITEMS[itemId];

      if (!item) return message.reply('That item does not exist. Peek at `cry!shop`.');
      if (qty <= 0) return message.reply('How many? A real number, please.');

      const totalCost = item.price * qty;
      const user = await getUser(gid, message.author.id);

      if (user.balance < totalCost && !isVip) {
        return message.reply(`You need **${totalCost.toLocaleString()}** ${cryCoin}. Window shopping is free though.`);
      }

      if (!isVip) user.balance -= totalCost;
      const currentQty = user.inventory.get(itemId) || 0;
      user.inventory.set(itemId, currentQty + qty);

      await user.save();
      return message.reply(`🛍️ **${qty}x ${item.name}** bagged for **${totalCost.toLocaleString()}** ${cryCoin}. No regrets allowed.`);
    }

    if (command === 'sell') {
      const itemId = (args[0] || '').toLowerCase();
      const qty = parseInt(args[1], 10) || 1;
      const item = MARKET_ITEMS[itemId];

      if (!item) return message.reply('Never heard of it. Check `cry!inv`.');
      if (qty <= 0) return message.reply('How many? A real number, please.');

      const user = await getUser(gid, message.author.id);
      const currentQty = user.inventory.get(itemId) || 0;

      if (currentQty < qty) return message.reply(`You only have **${currentQty}x ${item.name}**. Nice try.`);

      const refund = item.sell * qty;
      user.balance += refund;
      if (currentQty === qty) user.inventory.delete(itemId);
      else user.inventory.set(itemId, currentQty - qty);

      await user.save();
      return message.reply(`💰 Sold **${qty}x ${item.name}** for **${refund.toLocaleString()}** ${cryCoin}. Half price. It's a tough market.`);
    }

    if (command === 'inv' || command === 'inventory') {
      const user = await getUser(gid, message.author.id);
      let desc = '';

      if (isVip) {
        desc = "**👑 VIP vault:** you own everything. Show off.\n\n";
        for (const it of Object.values(MARKET_ITEMS)) {
          desc += `• **${it.name}** \`[${it.id}]\` — 999x\n`;
        }
      } else {
        if (!user.inventory || user.inventory.size === 0) {
          desc = "Just air and crumbs. Try `cry!shop`.";
        } else {
          for (const [key, amount] of user.inventory.entries()) {
            const it = MARKET_ITEMS[key];
            if (it && amount > 0) {
              desc += `• **${it.name}** \`[${it.id}]\` — **${amount}x**\n`;
            }
          }
        }
      }

      const invEmbed = new Card()
        .setTitle(`🎒 ${message.author.username}'s Bag`)
        .setColor(ACCENT)
        .setDescription(desc)
        .setFooter({ text: 'cry!sell gives half back. Hoard wisely.' });

      return message.reply({ embeds: [invEmbed] });
    }

    if (command === 'roleshop') {
      let rPage = 1;
      const totalPages = Math.ceil(ROLE_CATALOG.length / 5);

      const renderRoles = (p) => {
        const start = (p - 1) * 5;
        const pageRoles = ROLE_CATALOG.slice(start, start + 5);

        const lines = pageRoles.map(r => {
          return `${message.guild.roles.cache.has(rid(gid, r.roleId)) ? `<@&${rid(gid, r.roleId)}>` : `**${r.name}**`}  ${r.price.toLocaleString()} ${cryCoin}\n\`${r.id}\`  ${r.desc}`;
        }).join('\n\n');

        return new Card()
          .setTitle(`👗 Wardrobe (${p}/${totalPages})`)
          .setColor(ACCENT)
          .setDescription(lines)
          .setFooter({ text: 'cry!buyrole <id> | New title, same you' });
      };

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('rshop_prev').setLabel('◀ Previous').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('rshop_next').setLabel('Next ▶').setStyle(ButtonStyle.Primary)
      );

      const rMsg = await message.reply({ embeds: [renderRoles(1)], components: [row] });
      const collector = rMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60000 });

      collector.on('collect', async i => {
        if (i.user.id !== message.author.id) return i.reply({ content: 'Open your own closet with cry!roleshop.', ephemeral: true });
        if (i.customId === 'rshop_prev') rPage = rPage > 1 ? rPage - 1 : totalPages;
        else rPage = rPage < totalPages ? rPage + 1 : 1;
        await i.update({ embeds: [renderRoles(rPage)], components: [row] });
      });

      collector.on('end', () => {
        row.components.forEach(b => b.setDisabled(true));
        rMsg.edit({ components: [row] }).catch(() => {});
      });
      return;
    }

    if (command === 'buyrole') {
      const rId = (args[0] || '').toLowerCase();
      const roleItem = ROLE_CATALOG.find(r => r.id === rId);

      if (!roleItem) return message.reply('No such title. Check `cry!roleshop`.');

      const user = await getUser(gid, message.author.id);
      if (user.rolesOwned.includes(roleItem.name) && !isVip) {
        return message.reply(`You already own **${roleItem.name}**. Twice won't make you more of it.`);
      }

      if (user.balance < roleItem.price && !isVip) {
        return message.reply(`**${roleItem.price.toLocaleString()}** ${cryCoin} needed. Fashion is pain.`);
      }

      if (!isVip) user.balance -= roleItem.price;
      if (!user.rolesOwned.includes(roleItem.name)) user.rolesOwned.push(roleItem.name);
      user.equippedRole = roleItem.name;

      try {
        const guildRole = message.guild.roles.cache.get(rid(gid, roleItem.roleId));
        if (guildRole) await message.member.roles.add(guildRole);
      } catch (err) {
        console.warn('Role assign failed in guild hierarchy:', err.message);
      }

      await user.save();
      return message.reply(`✨ You are now officially **${roleItem.name}**. It suits you, sadly.`);
    }

    if (command === 'equip') {
      const query = args.join(' ').toLowerCase().trim();
      if (!query) return message.reply('Which one? `cry!equip <id or name>`');

      const roleItem = ROLE_CATALOG.find(r => r.id.toLowerCase() === query || r.name.toLowerCase() === query);
      if (!roleItem) return message.reply('Not in the catalogue. Check `cry!roleshop`.');

      const user = await getUser(gid, message.author.id);
      const ownsRole = user.rolesOwned.some(r => r.toLowerCase() === roleItem.name.toLowerCase()) || isVip;

      if (!ownsRole) {
        return message.reply(`You don't own **${roleItem.name}** yet. It's in \`cry!roleshop\`.`);
      }

      try {
        const allVanityIds = ROLE_CATALOG.map(r => rid(gid, r.roleId));
        await message.member.roles.remove(allVanityIds);
      } catch {}

      user.equippedRole = roleItem.name;

      let roleNotice = '';
      try {
        const targetGuildRole = message.guild.roles.cache.get(rid(gid, roleItem.roleId));
        if (targetGuildRole) {
          await message.member.roles.add(targetGuildRole);
          roleNotice = ` and assigned you the **${targetGuildRole.name}** server role!`;
        }
      } catch {
        roleNotice = ' (Title updated in profile; ensure bot role is higher to assign server role).';
      }

      await user.save();
      return message.reply(`✨ Wearing **${roleItem.name}** now${roleNotice}`);
    }

    if (command === 'unequip') {
      const user = await getUser(gid, message.author.id);
      user.equippedRole = 'Default Prism';

      try {
        const allVanityIds = ROLE_CATALOG.map(r => rid(gid, r.roleId));
        await message.member.roles.remove(allVanityIds);
      } catch {}

      await user.save();
      return message.reply('Titles off. Back to plain old Default Prism.');
    }

    if (command === 'myroles') {
      const user = await getUser(gid, message.author.id);
      const list = user.rolesOwned.map(r => `• **${r}**`).join('\n') || '• Default Prism';

      const myRolesEmbed = new Card()
        .setTitle(`👗 ${message.author.username}'s Closet`)
        .setColor(ACCENT)
        .setDescription(list)
        .setFooter({ text: 'cry!equip <id> | Outfit change' });

      return message.reply({ embeds: [myRolesEmbed] });
    }

    // ==========================================
    // MODULE: BOTANICAL NURSERY
    // ==========================================
    if (command === 'sow') {
      const user = await getUser(gid, message.author.id);
      if (user.activePlant) {
        return message.reply('One plant at a time, plant parent. See `cry!plants`.');
      }

      const seedId = (args[0] || '').toLowerCase();
      const seedItem = MARKET_ITEMS[seedId];

      if (!seedItem || seedItem.category !== 'seeds') {
        return message.reply('Which seed? Try `cry!sow moonflower_seed`.');
      }

      const count = user.inventory.get(seedId) || 0;
      if (count < 1 && !isVip) {
        return message.reply(`No **${seedItem.name}** in your bag. Visit \`cry!shop\`.`);
      }

      if (!isVip) {
        if (count === 1) user.inventory.delete(seedId);
        else user.inventory.set(seedId, count - 1);
      }

      user.activePlant = {
        plantName: seedItem.plantName,
        stage: 1,
        plantedAt: new Date(),
        lastWatered: new Date(),
        fertilised: false,
        neglectDays: 0,
        lastCheckedDate: new Date()
      };

      await user.save();
      const factList = BOTANICAL_FACTS[seedItem.plantName] || ["Crystals resonate with botanical life."];
      return message.reply(`🌱 **${seedItem.plantName}** planted. Please don't kill it.\n\n📜 ${factList[0]}`);
    }

    if (command === 'water') {
      const user = await getUser(gid, message.author.id);
      if (!user.activePlant) return message.reply('🥀 Just dirt here. Try `cry!sow <seed_id>`.');

      const cd = checkCooldown(`${gid}_water_${message.author.id}`, 86400000);
      if (cd > 0) return message.reply(`⏳ It's a plant, not a fish. Water again in **${formatDuration(cd)}**.`);

      if (user.activePlant.lastWatered) {
        const daysPassed = Math.floor((Date.now() - new Date(user.activePlant.lastWatered).getTime()) / (1000 * 60 * 60 * 24));
        if (daysPassed > 3) {
          user.activePlant = null;
          await user.save();
          return message.reply('💀 Over 3 days without water. It has left us. Moment of silence.');
        } else if (daysPassed > 1) {
          user.activePlant.stage = Math.max(1, user.activePlant.stage - (daysPassed - 1));
        }
      }

      user.activePlant.stage = Math.min(5, user.activePlant.stage + 1);
      user.activePlant.lastWatered = new Date();
      user.activePlant.neglectDays = 0;

      const facts = BOTANICAL_FACTS[user.activePlant.plantName] || ["Botanical frequencies align with crystals."];
      const fact = facts[user.activePlant.stage - 1] || facts[0];

      await addExperience(user, 20, message);
      await user.save();

      return message.reply(`💧 **${user.activePlant.plantName}** says thanks. **Stage ${user.activePlant.stage}/5**.\n\n📜 ${fact}`);
    }

    if (command === 'fertilise' || command === 'fertilize') {
      const user = await getUser(gid, message.author.id);
      if (!user.activePlant) return message.reply('Fertilise what? The air?');
      if (user.activePlant.fertilised) return message.reply('Already fed. It is full.');

      const count = user.inventory.get('cocopeat') || 0;
      if (count < 1 && !isVip) return message.reply('No **Cocopeat**. It is in `cry!shop`.');

      if (!isVip) {
        if (count === 1) user.inventory.delete('cocopeat');
        else user.inventory.set('cocopeat', count - 1);
      }

      user.activePlant.fertilised = true;
      user.activePlant.stage = Math.min(5, user.activePlant.stage + 2);
      await user.save();

      return message.reply(`🧪 Plant steroids (legal). **${user.activePlant.plantName}** is now **Stage ${user.activePlant.stage}/5**.`);
    }

    if (command === 'harvest') {
      const user = await getUser(gid, message.author.id);
      if (!user.activePlant) return message.reply('Harvesting imaginary plants? Sow one first.');
      if (user.activePlant.stage < 5) {
        return message.reply(`🌿 Patience. **${user.activePlant.plantName}** is only **Stage ${user.activePlant.stage}/5**.`);
      }

      const pName = user.activePlant.plantName;
      const facts = BOTANICAL_FACTS[pName] || ["Botanical magic."];
      const FALSE_FACTS = {
        Rose: 'Wild roses naturally have exactly twelve petals.',
        Lavender: 'Lavender belongs to the cactus family.',
        Sunflower: 'A sunflower head is one single giant flower.',
        Moonflower: 'Moonflowers open only under the midday sun.',
        Orchid: 'Orchid seeds are among the largest seeds on Earth.',
        Lotus: 'Lotus seeds stop being able to sprout after one week.',
        'Crystal Geode': 'Geodes are grown from seeds by tree roots.'
      };
      const answer = Math.random() < 0.5;
      const correctFact = answer ? facts[Math.floor(Math.random() * facts.length)] : FALSE_FACTS[pName];

      const qEmbed = new Card()
        .setTitle(`🌾 Pop Quiz: ${pName}`)
        .setColor(ACCENT)
        .setDescription(`Earn your harvest. **True or false?**\n\n> ${correctFact}`)
        .setFooter({ text: '20 seconds. No googling, we can tell.' });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('quiz_true').setLabel('TRUE').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('quiz_false').setLabel('FALSE').setStyle(ButtonStyle.Danger)
      );

      const qMsg = await message.reply({ embeds: [qEmbed], components: [row] });
      const collector = qMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 20000 });

      collector.on('collect', async i => {
        if (i.user.id !== message.author.id) return i.reply({ content: 'Not your exam. Eyes on your own plant.', ephemeral: true });

        row.components.forEach(b => b.setDisabled(true));
        await qMsg.edit({ components: [row] });

        collector.stop('user');
        const fresh = await getUser(gid, message.author.id);
        if (!fresh.activePlant || fresh.activePlant.stage < 5) return i.reply('This plant was already harvested.');

        if ((i.customId === 'quiz_true') === answer) {
          const reward = 1200;
          fresh.balance += reward;
          fresh.harvestedPlants.push(pName);
          fresh.activePlant = null;
          await addExperience(fresh, 50, message);
          await fresh.save();
          return i.reply(`🎉 Big brain! **${pName}** harvested, **+${reward}** ${cryCoin}.`);
        } else {
          fresh.activePlant.stage = Math.max(1, fresh.activePlant.stage - 2);
          await fresh.save();
          return i.reply(`❌ Wrong. The plant heard you and shrank to **Stage ${fresh.activePlant.stage}/5**.`);
        }
      });

      collector.on('end', async (_, reason) => {
        if (reason !== 'user') {
          row.components.forEach(b => b.setDisabled(true));
          qMsg.edit({ components: [row] }).catch(() => {});
        }
      });
      return;
    }

    if (command === 'plants') {
      const user = await getUser(gid, message.author.id);
      const plantsBuffer = await renderPlantsCard(user, message.author.username);
      const attachment = new AttachmentBuilder(plantsBuffer, { name: 'botanical_sanctuary.png' });

      return message.reply({ files: [attachment] });
    }

    // ==========================================
    // MODULE: GAMES & GAMBLING
    // ==========================================
    if (command === 'chessduel') {
      const opponent = message.mentions.users.first();
      const wager = parseInt(args[1], 10) || 0;

      if (!opponent || opponent.bot || opponent.id === message.author.id) {
        return message.reply('Pick a victim: `cry!chessduel @user <wager>`');
      }
      if (wager < 0) return message.reply('Negative money? Cute.');

      const cd = checkCooldown(`${gid}_chess_${message.author.id}`, 180000);
      if (cd > 0 && !isVip) return message.reply(`⏳ The board is still being set. **${cd}s**.`);

      const p1 = await getUser(gid, message.author.id);
      const p2 = await getUser(gid, opponent.id);

      if (p1.balance < wager) return message.reply(`You can't afford a **${wager}** ${cryCoin} wager. Humble yourself.`);
      if (p2.balance < wager) return message.reply(`<@${opponent.id}> is too broke for this.`);

      const duelEmbed = new Card()
        .setTitle('♟️ Chess Duel')
        .setColor(ACCENT)
        .setDescription(`<@${message.author.id}> vs <@${opponent.id}>\nPot: **${wager * 2}** ${cryCoin}\n\nPick a strategy. Pretend you know chess.`)
        .setFooter({ text: 'Attack beats Squeeze, Squeeze beats Defense, Defense beats Attack' });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('chess_attack').setLabel('⚔ All-Out Attack').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('chess_defense').setLabel('🛡️ Solid Defense').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('chess_squeeze').setLabel('🧠 Position Squeeze').setStyle(ButtonStyle.Secondary)
      );

      const duelMsg = await message.channel.send({ embeds: [duelEmbed], components: [row] });
      const choices = new Map();

      const collector = duelMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 35000 });

      collector.on('collect', async i => {
        if (i.user.id !== message.author.id && i.user.id !== opponent.id) {
          return i.reply({ content: 'Spectators stay quiet.', ephemeral: true });
        }
        if (choices.has(i.user.id)) {
          return i.reply({ content: 'No take-backs.', ephemeral: true });
        }

        const picked = i.customId.replace('chess_', '');
        choices.set(i.user.id, picked);
        await i.reply({ content: `Locked in: **${picked.toUpperCase()}**. Bold.`, ephemeral: true });

        if (choices.size === 2) collector.stop('resolved');
      });

      collector.on('end', async (_, reason) => {
        row.components.forEach(b => b.setDisabled(true));
        await duelMsg.edit({ components: [row] });

        if (reason !== 'resolved') {
          return message.channel.send('⌛ Someone froze. Duel cancelled, no crystals lost.');
        }

        const c1 = choices.get(message.author.id);
        const c2 = choices.get(opponent.id);

        let winner = null;
        let story = "";

        if (c1 === c2) {
          story = `Both picked **${c1.toUpperCase()}**. Great minds, or the same empty one. Draw.`;
        } else if (
          (c1 === 'attack' && c2 === 'squeeze') ||
          (c1 === 'defense' && c2 === 'attack') ||
          (c1 === 'squeeze' && c2 === 'defense')
        ) {
          winner = message.author;
          if (c1 === 'attack') story = `<@${message.author.id}> unleashed an aggressive king-hunt before <@${opponent.id}> could finish developing! Checkmate!`;
          if (c1 === 'defense') story = `<@${opponent.id}> sacrificed pieces recklessly, but <@${message.author.id}> held an impenetrable pawn fortress! Resignation on move 24!`;
          if (c1 === 'squeeze') story = `<@${message.author.id}> quietly dominated every open file and ground down <@${opponent.id}> in the endgame!`;
        } else {
          winner = opponent;
          if (c2 === 'attack') story = `<@${opponent.id}> caught <@${message.author.id}> unawares with a deadly queen-side tactic! Checkmate!`;
          if (c2 === 'defense') story = `<@${message.author.id}> overextended, and <@${opponent.id}> converted the clean counter-punch victory!`;
          if (c2 === 'squeeze') story = `<@${opponent.id}> completely dominated the center squares, taking the victory effortlessly!`;
        }

        const [f1, f2] = [await getUser(gid, message.author.id), await getUser(gid, opponent.id)];
        if (f1.balance < wager || f2.balance < wager) return message.channel.send('Match cancelled: someone no longer has the wager.');

        if (winner && wager > 0) {
          const wUser = await getUser(gid, winner.id);
          const lUser = await getUser(gid, winner.id === message.author.id ? opponent.id : message.author.id);
          wUser.balance += wager;
          lUser.balance -= wager;
          await wUser.save();
          await lUser.save();
        }

        const resEmbed = new Card()
          .setTitle('♟️ Final Score')
          .setColor(ACCENT)
          .setDescription(`${story}\n\n🏆 **Winner:** ${winner ? `<@${winner.id}> (+${wager} ${cryCoin})` : '**DRAW**'}`)
          .setFooter({ text: 'Magnus is not worried' });

        return message.channel.send({ embeds: [resEmbed] });
      });
      return;
    }

    if (command === 'imposterlearn') {
      let page = 1;
      const getLearnEmbed = (p) => {
        const pages = [
          ['🏰 How to Play', '**1.** `cry!imposter`, then 3+ people join\n**2.** Night: special roles act in DMs (30s)\n**3.** Morning: see who is gone\n**4.** Debate 60s, then vote'],
          ['🎭 Roles', '🗡️ **Phantom** removes one player a night\n🔮 **Oracle** checks one player a night\n🛡️ **Guardian** protects one player, never the same twice in a row\n🕯️ **Explorer** talks, suspects, votes'],
          ['🏆 Winning', '**Innocents:** vote out the Phantom, **+200** each\n**Phantom:** survive to the final two, **+500**\n\nTied vote means nobody leaves. Keep your DMs open.']
        ];
        return panel(pages[p - 1][0], pages[p - 1][1]).setFooter({ text: `Page ${p}/3 | Trust no one` });
      };

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('imp_prev').setLabel('◀ Previous').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('imp_next').setLabel('Next ▶').setStyle(ButtonStyle.Primary)
      );

      const lMsg = await message.reply({ embeds: [getLearnEmbed(1)], components: [row] });
      const collector = lMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60000 });

      collector.on('collect', async i => {
        if (i.user.id !== message.author.id) return i.reply({ content: 'Get your own rulebook: cry!imposterlearn', ephemeral: true });
        if (i.customId === 'imp_prev') page = page > 1 ? page - 1 : 3;
        else page = page < 3 ? page + 1 : 1;
        await i.update({ embeds: [getLearnEmbed(page)], components: [row] });
      });

      collector.on('end', () => {
        row.components.forEach(b => b.setDisabled(true));
        lMsg.edit({ components: [row] }).catch(() => {});
      });
      return;
    }

    if (command === 'imposter') {
      const toRows = buttons => Array.from({ length: Math.ceil(buttons.length / 5) }, (_, n) => new ActionRowBuilder().addComponents(buttons.slice(n * 5, n * 5 + 5)));
      const cd = checkCooldown(`${gid}_imposter_global`, 600000);
      if (cd > 0 && !isVip) return message.reply(`⏳ The mansion is being mopped. **${formatDuration(cd)}**.`);

      if (activeGames.has(message.channel.id)) return message.reply('A game is already running here. Wait your turn.');

      const lobbyEmbed = new Card()
        .setTitle('🏰 Mansion Imposter')
        .setColor(ACCENT)
        .setDescription('Someone in this mansion is lying. Probably your best friend.\nNeeds **3 players**. Join below.')
        .setFooter({ text: '25 seconds. Cowards may leave.' });

      const joinBtn = new ButtonBuilder().setCustomId('join_imposter').setLabel('Join Expedition').setStyle(ButtonStyle.Primary).setEmoji('🚪');
      const row = new ActionRowBuilder().addComponents(joinBtn);

      const lobbyMsg = await message.channel.send({ embeds: [lobbyEmbed], components: [row] });
      const players = new Set([message.author.id]);

      const lobbyCollector = lobbyMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 25000 });

      lobbyCollector.on('collect', async i => {
        if (players.size >= 25) return i.reply({ content: 'The lobby is full.', ephemeral: true });
        if (players.has(i.user.id)) return i.reply({ content: 'You are in. Calm down.', ephemeral: true });
        players.add(i.user.id);
        await i.reply({ content: `✅ Registered! (${players.size} players in lobby)`, ephemeral: true });
      });

      lobbyCollector.on('end', async () => {
        row.components[0].setDisabled(true);
        await lobbyMsg.edit({ components: [row] });

        if (players.size < 3) {
          return message.channel.send('Fewer than 3 players. The imposter got bored and left.');
        }

        activeGames.set(message.channel.id, true);
        const playerArray = Array.from(players);
        
        const roles = new Map();
        let living = [...playerArray];
        let dead = [];
        let lastProtected = null;
        let dayCount = 1;

        const shuffled = [...playerArray].sort(() => Math.random() - 0.5);
        const phantomId = shuffled[0];
        roles.set(phantomId, 'Phantom');

        let oracleId = null;
        let guardianId = null;

        if (shuffled.length === 3 || shuffled.length === 4) {
          if (Math.random() < 0.5) {
            oracleId = shuffled[1];
            roles.set(oracleId, 'Oracle');
          } else {
            guardianId = shuffled[1];
            roles.set(guardianId, 'Guardian');
          }
        } else if (shuffled.length >= 5) {
          oracleId = shuffled[1];
          guardianId = shuffled[2];
          roles.set(oracleId, 'Oracle');
          roles.set(guardianId, 'Guardian');
        }

        for (const pid of playerArray) {
          if (!roles.has(pid)) roles.set(pid, 'Explorer');
        }

        for (const pid of playerArray) {
          try {
            const member = await message.guild.members.fetch(pid);
            const role = roles.get(pid);
            if (role === 'Phantom') {
              await member.send("🗡️ **YOU ARE THE PHANTOM.** Eliminate the explorers one by one without getting caught.");
            } else if (role === 'Oracle') {
              await member.send("🔮 **YOU ARE THE ORACLE.** Each night, inspect one guest to uncover their aura.");
            } else if (role === 'Guardian') {
              await member.send("🛡️ **YOU ARE THE GUARDIAN.** Each night, shield one guest from being attacked.");
            } else {
              await member.send("🕯️ **YOU ARE AN EXPLORER.** Survive the nights, analyze clues, and vote out the Phantom during the council.");
            }
          } catch {}
        }

        message.channel.send(`🕯️ Doors locked. Check your DMs, **${playerArray.length}** suspects.`);

        const renderRollCall = (day) => {
          const aliveLines = living.map(id => `• <@${id}>`).join('\n') || '*None*';
          const deadLines = dead.map(d => `• ~~<@${d.id}>~~ *(${d.reason})*`).join('\n') || '*None yet*';

          return new Card()
            .setTitle(`🕯️ Day ${day}`)
            .setColor(ACCENT)
            .addFields(
              { name: `🕯️ Survivors Standing (${living.length})`, value: aliveLines, inline: true },
              { name: `💀 Fallen Guests (${dead.length})`, value: deadLines, inline: true }
            );
        };

        async function runRound() {
          if (!living.includes(phantomId)) {
            message.channel.send('🎉 Caught! The Phantom is out. **Innocents win.**');
            for (const sid of living) {
              const survivor = await getUser(gid, sid);
              survivor.balance += 200;
              await survivor.save();
            }
            message.channel.send(`💎 All surviving innocents received **+200 ${cryCoin}**!`);
            activeGames.delete(message.channel.id);
            return;
          }

          if (living.length <= 2) {
            message.channel.send('💀 You trusted the wrong person. **Phantom wins.**');
            const killer = await getUser(gid, phantomId);
            killer.balance += 500;
            await killer.save();
            message.channel.send(`👑 <@${phantomId}> was the Phantom and escaped with **+500 ${cryCoin}**!`);
            activeGames.delete(message.channel.id);
            return;
          }

          message.channel.send(`🌑 **Night ${dayCount}.** Lights out. Special roles, check DMs. (30s)`);

          let targetKillId = null;
          let targetProtectId = null;

          try {
            const pMember = await message.guild.members.fetch(phantomId);
            const killButtons = living.filter(id => id !== phantomId).map(id => {
              const mem = message.guild.members.cache.get(id);
              return new ButtonBuilder().setCustomId(`kill_${id}`).setLabel(mem ? mem.displayName.slice(0, 20) : 'Explorer').setStyle(ButtonStyle.Danger);
            });
            const kRow = toRows(killButtons);
            const kMsg = await pMember.send({ content: "🗡️ **Choose your strike target for tonight:**", components: kRow });
            const kCollector = kMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 25000 });
            kCollector.on('collect', async ki => {
              targetKillId = ki.customId.replace('kill_', '');
              await ki.reply({ content: `Target locked: <@${targetKillId}>`, ephemeral: true });
              kCollector.stop();
            });
          } catch {}

          if (guardianId && living.includes(guardianId)) {
            try {
              const gMember = await message.guild.members.fetch(guardianId);
              const protectButtons = living.filter(id => id !== lastProtected).map(id => {
                const mem = message.guild.members.cache.get(id);
                return new ButtonBuilder().setCustomId(`ward_${id}`).setLabel(mem ? mem.displayName.slice(0, 20) : 'Guest').setStyle(ButtonStyle.Primary);
              });
              const gRow = toRows(protectButtons);
              const gMsg = await gMember.send({ content: "🛡️ **Choose someone to shield tonight:**", components: gRow });
              const gCollector = gMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 25000 });
              gCollector.on('collect', async gi => {
                targetProtectId = gi.customId.replace('ward_', '');
                lastProtected = targetProtectId;
                await gi.reply({ content: `Barrier raised over <@${targetProtectId}>`, ephemeral: true });
                gCollector.stop();
              });
            } catch {}
          }

          if (oracleId && living.includes(oracleId)) {
            try {
              const oMember = await message.guild.members.fetch(oracleId);
              const inspectButtons = living.filter(id => id !== oracleId).map(id => {
                const mem = message.guild.members.cache.get(id);
                return new ButtonBuilder().setCustomId(`inspect_${id}`).setLabel(mem ? mem.displayName.slice(0, 20) : 'Guest').setStyle(ButtonStyle.Secondary);
              });
              const oRow = toRows(inspectButtons);
              const oMsg = await oMember.send({ content: "🔮 **Choose a guest's aura to inspect:**", components: oRow });
              const oCollector = oMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 25000 });
              oCollector.on('collect', async oi => {
                const inspectTarget = oi.customId.replace('inspect_', '');
                const isTargetPhantom = inspectTarget === phantomId;
                await oi.reply({
                  content: isTargetPhantom ? "🔮 **Dark, malevolent resonance detected! They are the Phantom!**" : "✨ **Pure starlight aura. They are an innocent explorer.**",
                  ephemeral: true
                });
                oCollector.stop();
              });
            } catch {}
          }

          setTimeout(async () => {
            let morningMessage = "";

            if (targetKillId && targetKillId === targetProtectId) {
              morningMessage = "🛡️ **A clash in the shadows!** The Phantom attempted a strike, but the Guardian's starlight ward blocked the blade! **Nobody died tonight!**";
            } else if (targetKillId) {
              living = living.filter(id => id !== targetKillId);
              dead.push({ id: targetKillId, reason: `Eliminated Night ${dayCount}` });
              morningMessage = `🚨 <@${targetKillId}> did not make it to breakfast.`;
            } else {
              morningMessage = '🕊️ A quiet night. Suspiciously quiet.';
            }

            message.channel.send(`🌅 **MORNING BREAKS (DAY ${dayCount})**\n${morningMessage}`);
            message.channel.send({ embeds: [renderRollCall(dayCount)] });

            if (living.length <= 2 || !living.includes(phantomId)) {
              return runRound();
            }

            message.channel.send('🗣️ Group meeting. **60 seconds** to accuse each other.');

            setTimeout(async () => {
              const voteButtons = living.map(pid => {
                const mem = message.guild.members.cache.get(pid);
                return new ButtonBuilder()
                  .setCustomId(`vote_${pid}`)
                  .setLabel(mem ? mem.displayName.slice(0, 20) : 'Explorer')
                  .setStyle(ButtonStyle.Danger);
              });

              const vRow = toRows(voteButtons);
              const voteMsg = await message.channel.send({
                content: '⚖️ Debate over. Vote someone out.',
                components: vRow
              });

              const votes = new Map();
              const vCollector = voteMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 25000 });

              vCollector.on('collect', async vi => {
                if (!living.includes(vi.user.id)) return vi.reply({ content: 'Ghosts do not vote.', ephemeral: true });
                const votedFor = vi.customId.replace('vote_', '');
                votes.set(vi.user.id, votedFor);
                await vi.reply({ content: "Vote cast secretly.", ephemeral: true });
              });

              vCollector.on('end', async () => {
                vRow.forEach(r => r.components.forEach(b => b.setDisabled(true)));
                await voteMsg.edit({ components: vRow });

                const voteTally = {};
                for (const [, targetId] of votes) voteTally[targetId] = (voteTally[targetId] || 0) + 1;

                let exiledId = null;
                let highest = 0;
                for (const [tId, cnt] of Object.entries(voteTally)) {
                  if (cnt > highest) {
                    highest = cnt;
                    exiledId = tId;
                  }
                }

                if (!exiledId || highest <= 1 || Object.values(voteTally).filter(c => c === highest).length > 1) {
                  message.channel.send('⚖️ No majority. Nobody leaves, everybody is annoyed.');
                } else {
                  living = living.filter(id => id !== exiledId);
                  const exiledRole = roles.get(exiledId);
                  dead.push({ id: exiledId, reason: `Banished Day ${dayCount} (${exiledRole})` });
                  message.channel.send(`🪟 <@${exiledId}> got thrown out. They were: **${exiledRole.toUpperCase()}**.`);
                }

                dayCount++;
                setTimeout(() => runRound(), 5000);
              });
            }, 60000);
          }, 30000);
        }

        runRound();
      });
      return;
    }

    if (command === 'beg') {
      const user = await getUser(gid, message.author.id);

      if (user.begAttempts >= 20) {
        if (!user.begResetTime) user.begResetTime = new Date(Date.now() + 86400000);
        await user.save();
        const remSecs = Math.ceil((new Date(user.begResetTime).getTime() - Date.now()) / 1000);
        return message.reply(`🛑 20 begs. Have some dignity until **${formatDuration(remSecs)}** passes.`);
      }

      const cd = checkCooldown(`${gid}_beg_${message.author.id}`, 180000);
      if (cd > 0) return message.reply(`⏳ People are crossing the road to avoid you. **${cd}s**.`);

      const roll = Math.floor(Math.random() * 68);
      user.begAttempts += 1;

      if (roll === 0) {
        const trollQuotes = [
          "A passerby glanced at you, sighed, and handed you a coupon for expired milk.",
          "Someone dropped a rusty button into your chalice and sprinted away.",
          "A stray astral cat strolled over and knocked your cup over.",
          "A traveler told you to 'invest in your mindset' and gave zero crystals."
        ];
        await user.save();
        return message.reply(`💀 ${trollQuotes[Math.floor(Math.random() * trollQuotes.length)]} (${user.begAttempts}/20)`);
      }

      user.balance += roll;
      await addExperience(user, 5, message);
      await user.save();

      if (roll >= 60) {
        return message.reply(`🗣️ Someone paid **${roll}** ${cryCoin} to hear that brainrot again. (${user.begAttempts}/20)`);
      }

      return message.reply(pick(`🤲 A stranger paid you **${roll}** ${cryCoin} to stop.`, `🤲 **${roll}** ${cryCoin}. Pity works.`) + ` (${user.begAttempts}/20)`);
    }

    if (command === 'slots') {
      const bet = parseInt(args[0], 10);
      if (isNaN(bet) || bet <= 0) return message.reply('How much are we losing? `cry!slots <bet>`');

      const cd = checkCooldown(`${gid}_slots_${message.author.id}`, 180000);
      if (cd > 0 && !isVip) return message.reply(`⏳ The machine is crying. **${cd}s**.`);

      const user = await getUser(gid, message.author.id);
      if (user.balance < bet) return message.reply('Your wallet said no.');

      const symbols = ['💎', '🌸', '🔮', '🌙', '🍒'];
      const s1 = symbols[Math.floor(Math.random() * symbols.length)];
      const s2 = symbols[Math.floor(Math.random() * symbols.length)];
      const s3 = symbols[Math.floor(Math.random() * symbols.length)];

      let winAmt = 0;
      let title = 'House Wins';

      if (s1 === s2 && s2 === s3) {
        winAmt = bet * 5;
        title = 'JACKPOT!';
      } else if (s1 === s2 || s2 === s3 || s1 === s3) {
        winAmt = Math.floor(bet * 0.5);
        title = 'Close Enough';
      } else {
        winAmt = -bet;
      }

      user.balance += winAmt;
      await user.save();

      const slotsEmbed = new Card()
        .setTitle(`🎰 ${title}`)
        .setColor(ACCENT)
        .setDescription(`[ ${s1} | ${s2} | ${s3} ]\n\n` + (winAmt > 0 ? `**+${winAmt.toLocaleString()}** ${cryCoin}. Quit while ahead.` : `**-${bet.toLocaleString()}** ${cryCoin}. Donation received.`))
        .setFooter({ text: `Wallet: ${user.balance.toLocaleString()} crystals` });

      return message.reply({ embeds: [slotsEmbed] });
    }

    if (command === 'rockpaperscissors' || command === 'rps') {
      const bet = parseInt(args[0], 10);
      const choice = (args[1] || '').toLowerCase();

      if (isNaN(bet) || bet <= 0 || !['rock', 'paper', 'scissors', 'r', 'p', 's'].includes(choice)) {
        return message.reply('Try `cry!rps <bet> <rock/paper/scissors>`');
      }

      const cd = checkCooldown(`${gid}_rps_${message.author.id}`, 180000);
      if (cd > 0 && !isVip) return message.reply(`⏳ Easy, speedrunner. **${cd}s** left.`);

      const user = await getUser(gid, message.author.id);
      if (user.balance < bet) return message.reply('Your wallet said no.');

      const botOptions = ['rock', 'paper', 'scissors'];
      const botChoice = botOptions[Math.floor(Math.random() * botOptions.length)];
      const playerChoice = choice.startsWith('r') ? 'rock' : choice.startsWith('p') ? 'paper' : 'scissors';

      if (playerChoice === botChoice) {
        return message.reply(`⚖️ Both **${playerChoice}**. Copycat. Bet refunded.`);
      }

      const won = (playerChoice === 'rock' && botChoice === 'scissors') ||
                  (playerChoice === 'paper' && botChoice === 'rock') ||
                  (playerChoice === 'scissors' && botChoice === 'paper');

      if (won) {
        user.balance += bet;
        await user.save();
        return message.reply(`🎉 Your **${playerChoice}** beat my **${botChoice}**. **+${bet.toLocaleString()}** ${cryCoin}. I let you.`);
      } else {
        user.balance -= bet;
        await user.save();
        return message.reply(`💀 My **${botChoice}** beat your **${playerChoice}**. **-${bet.toLocaleString()}** ${cryCoin}. Skill issue.`);
      }
    }

    if (command === 'trivia') {
      const cd = checkCooldown(`${gid}_trivia_${message.author.id}`, 60000);
      if (cd > 0) return message.reply(`⏳ Your one brain cell is resting. **${cd}s**.`);

      const selected = TRIVIA_QUESTIONS[Math.floor(Math.random() * TRIVIA_QUESTIONS.length)];
      await message.reply(`🧠 **Quick, nerds:** ${selected.q}\n(15 seconds)`);

      const filter = m => !m.author.bot;
      const collector = message.channel.createMessageCollector({ filter, time: 15000 });

      let answered = false;
      const acceptedAnswers = Array.isArray(selected.a) 
        ? selected.a.map(ans => ans.toLowerCase().trim()) 
        : [selected.a.toLowerCase().trim()];

      collector.on('collect', async m => {
        const userMsg = m.content.toLowerCase().trim();
        const isCorrect = acceptedAnswers.some(ans => new RegExp(`(^|[^a-z0-9])${ans}($|[^a-z0-9])`).test(userMsg));

        if (isCorrect) {
          answered = true;
          collector.stop();
          const winner = await getUser(gid, m.author.id);
          winner.balance += 50;
          await addExperience(winner, 20, message);
          await winner.save();
          return m.reply(`🎉 Correct, show-off. **+50 ${cryCoin}**.`);
        }
      });

      collector.on('end', () => {
        if (!answered) {
          const displayAnswer = Array.isArray(selected.a) ? selected.a.join(' / ') : selected.a;
          message.channel.send(`⏰ Silence. Embarrassing. It was **${displayAnswer}**.`);
        }
      });
      return;
    }

    // ==========================================
    // MODULE: ROMANCE
    // ==========================================
    if (command === 'propose') {
      const target = message.mentions.users.first();
      if (!target || target.bot || target.id === message.author.id) {
        return message.reply('Propose to whom? The air? `cry!propose @user`');
      }

      const user = await getUser(gid, message.author.id);
      const ringCount = user.inventory.get('normal_ring') || 0;
      if (ringCount < 1 && !isVip) {
        return message.reply('No ring, no romance. Get a **Normal Ring** in `cry!shop`.');
      }

      const spouse = await getUser(gid, target.id);
      if (user.datingPartnerId) return message.reply('You are taken. `cry!breakup` first, drama later.');
      if (spouse.datingPartnerId) return message.reply(`<@${target.id}> is taken. Move along.`);

      const pRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('accept_prop').setLabel('Accept').setStyle(ButtonStyle.Success).setEmoji('💖'),
        new ButtonBuilder().setCustomId('reject_prop').setLabel('Reject').setStyle(ButtonStyle.Danger)
      );

      const pMsg = await message.channel.send({
        content: `💖 <@${target.id}>, <@${message.author.id}> wants to date you. Think carefully.`,
        components: [pRow]
      });

      const collector = pMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 30000 });

      collector.on('collect', async i => {
        if (i.user.id !== target.id) return i.reply({ content: 'Not your moment.', ephemeral: true });

        pRow.components.forEach(b => b.setDisabled(true));
        await pMsg.edit({ components: [pRow] });

        if (i.customId === 'accept_prop') {
          if (!isVip) {
            if (ringCount === 1) user.inventory.delete('normal_ring');
            else user.inventory.set('normal_ring', ringCount - 1);
          }
          user.datingPartnerId = target.id;
          user.datingDate = new Date();
          spouse.datingPartnerId = message.author.id;
          spouse.datingDate = new Date();

          await user.save();
          await spouse.save();
          return i.reply(`💞 <@${message.author.id}> and <@${target.id}> are dating. The server will be unbearable.`);
        } else {
          return i.reply(`🥀 <@${target.id}> said no. We all saw that.`);
        }
      });
      return;
    }

    if (command === 'clearquote') {
      if (!can(PermissionFlagsBits.ModerateMembers)) return message.reply('You need the Timeout Members permission for this.');
      const target = message.mentions.users.first();
      if (!target) return message.reply('Usage: `cry!clearquote @user`');
      await User.updateOne({ guildId: gid, userId: target.id }, { $unset: { 'deco.quote': 1 } });
      return message.reply(`Removed the profile quote of **${target.username}**.`);
    }

    if (command === 'decoshop') {
      const groups = [['bg', '🖼️ Backgrounds'], ['frame', '⭕ Frames'], ['accent', '🎨 Accent Colours'], ['badge', '🏅 Badges']];
      const body = groups.map(([type, title]) => `### ${title}\n` + Object.entries(DECOS).filter(([, d]) => d.type === type)
        .map(([id, d]) => `\`${id}\` ${d.price.toLocaleString()}`).join('\n')).join('\n');
      const vipLine = isVip ? '\n### 👑 VIP\n`vipgold` yours, obviously' : '';
      return message.reply({ embeds: [panel('✨ Deco Shop', `${body}${vipLine}\n\nQuote: **free** with \`cry!quote <text>\``).setFooter({ text: 'cry!preview <id> before you splurge' })] });
    }

    if (['preview', 'buydeco', 'equipdeco'].includes(command)) {
      const item = findDeco(args.join(''));
      if (!item || (item.vipOnly && !isVip)) return message.reply(`No such deco. Try \`cry!${command} sakura\` or check \`cry!decoshop\`.`);
      const user = await getUser(gid, message.author.id);
      const owns = isVip || user.decosOwned.includes(item.id);

      if (command === 'preview') {
        const cd = checkCooldown(`${gid}_preview_${message.author.id}`, 10000);
        if (cd > 0 && !isVip) return message.reply(`⏳ The fitting room is busy. **${cd}s**.`);
        const buffer = await renderProfileCard(user, message.member, 'preview', isVip, wearing(user.deco, item));
        return message.reply({ content: owns ? `Looking good. \`cry!equipdeco ${item.id}\` to wear it.` : `**${item.name}**: ${item.price.toLocaleString()} ${cryCoin}. \`cry!buydeco ${item.id}\``, files: [new AttachmentBuilder(buffer, { name: 'preview.png' })] });
      }

      if (command === 'buydeco') {
        if (owns) return message.reply(isVip ? `VIPs don't pay. Just \`cry!equipdeco ${item.id}\` 💅` : 'You already own that one.');
        // one atomic update, so spamming the command can't charge twice
        const bought = await User.findOneAndUpdate(
          { guildId: gid, userId: message.author.id, balance: { $gte: item.price }, decosOwned: { $ne: item.id } },
          { $inc: { balance: -item.price }, $push: { decosOwned: item.id } },
          { new: true });
        if (!bought) return message.reply(`**${item.name}** costs **${item.price.toLocaleString()}** ${cryCoin}. Your wallet said "lol".`);
        return message.reply(`🛍️ **${item.name}** is yours. Put it on with \`cry!equipdeco ${item.id}\`.`);
      }

      if (!owns) return message.reply(`You don't own **${item.name}** yet. Try \`cry!preview ${item.id}\`.`);
      const look = wearing(user.deco, item);
      await User.updateOne({ guildId: gid, userId: message.author.id }, { $set: { deco: look } });
      return message.reply(`✨ **${item.name}** equipped. Check \`cry!profile\`, superstar.`);
    }

    if (command === 'unequipdeco') {
      const raw = (args.join('') || '').toLowerCase();
      const item = findDeco(raw);
      const set = {};
      const user = await getUser(gid, message.author.id);
      if (raw === 'all') Object.assign(set, { 'deco.bg': null, 'deco.frame': null, 'deco.accent': null, 'deco.badges': [] });
      else if (item?.type === 'badge') set['deco.badges'] = [...(user.deco?.badges || [])].filter(b => b !== item.id);
      else if (item?.type === 'theme') Object.assign(set, { 'deco.bg': null, 'deco.frame': null, 'deco.accent': null });
      else if (item) set[`deco.${item.type}`] = null;
      else if (['bg', 'frame', 'accent'].includes(raw)) set[`deco.${raw}`] = null;
      else if (raw === 'badges') set['deco.badges'] = [];
      else return message.reply('Take off what? `cry!unequipdeco <id | bg | frame | accent | badges | all>`');
      await User.updateOne({ guildId: gid, userId: message.author.id }, { $set: set });
      return message.reply('Removed. Back to basics.');
    }

    if (command === 'mydecos') {
      const user = await getUser(gid, message.author.id);
      const owned = isVip ? 'Everything. You are the VIP 💅' : user.decosOwned.map(id => `\`${id}\``).join(' ') || 'Nothing yet. Tragic.';
      return message.reply({ embeds: [panel(`🎀 ${message.author.username}'s Decos`, owned).setFooter({ text: 'cry!equipdeco <id>' })] });
    }

    if (command === 'quote') {
      // canvas cannot draw emojis on most hosts, so they are stripped
      const text = args.join(' ').replace(/<a?:\w+:\d+>|<[@#][!&]?\d+>|[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
      if (!text) return message.reply('Say something iconic: `cry!quote <text>` (or `cry!quote clear`). Text only.');
      if (text.length > 60) return message.reply(`Too long, poet. **${text.length}/60** characters.`);
      await getUser(gid, message.author.id);
      const clear = text.toLowerCase() === 'clear';
      await User.updateOne({ guildId: gid, userId: message.author.id }, clear ? { $unset: { 'deco.quote': 1 } } : { $set: { 'deco.quote': text } });
      return message.reply(clear ? 'Quote removed. Mysterious.' : '✍️ Saved. Very deep. Check `cry!profile`.');
    }

    if (command === 'miq' || command === 'makeitaquote') {
      const cd = checkCooldown(`${gid}_miq_${message.author.id}`, 8000);
      if (cd > 0 && !isVip) return message.reply(`⏳ The printer is warming up. **${cd}s**.`);
      return makeItAQuote(message, args, can(PermissionFlagsBits.ManageMessages));
    }

    if (command === 'breakup') {
      const user = await getUser(gid, message.author.id);
      if (!user.datingPartnerId) return message.reply('Break up with who?');
      const exId = user.datingPartnerId;
      const ex = await getUser(gid, exId);
      user.datingPartnerId = null; user.datingDate = null;
      ex.datingPartnerId = null; ex.datingDate = null;
      await user.save(); await ex.save();
      return message.reply(`💔 You and <@${exId}> are done. Ice cream is on you.`);
    }

    if (command === 'marry') {
      const target = message.mentions.users.first();
      if (!target || target.bot || target.id === message.author.id) {
        return message.reply('Marry whom? `cry!marry @user`');
      }

      const user = await getUser(gid, message.author.id);
      const ringCount = user.inventory.get('wedding_ring') || 0;
      if (ringCount < 1 && !isVip) {
        return message.reply('You need a **Wedding Ring** from `cry!shop`.');
      }

      const spouse = await getUser(gid, target.id);
      if (user.spouseId) return message.reply('You are married. Loyalty, please. (`cry!divorce`)');
      if (spouse.spouseId) return message.reply(`<@${target.id}> is married. Behave.`);

      const mRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('accept_marry').setLabel('Say I Do').setStyle(ButtonStyle.Success).setEmoji('💒'),
        new ButtonBuilder().setCustomId('reject_marry').setLabel('Reject').setStyle(ButtonStyle.Danger)
      );

      const mMsg = await message.channel.send({
        content: `💒 <@${target.id}>, <@${message.author.id}> is on one knee with a ring. Say something.`,
        components: [mRow]
      });

      const collector = mMsg.createMessageComponentCollector({ componentType: ComponentType.Button, time: 30000 });

      collector.on('collect', async i => {
        if (i.user.id !== target.id) return i.reply({ content: 'Sit down, guest.', ephemeral: true });

        mRow.components.forEach(b => b.setDisabled(true));
        await mMsg.edit({ components: [mRow] });

        if (i.customId === 'accept_marry') {
          if (!isVip) {
            if (ringCount === 1) user.inventory.delete('wedding_ring');
            else user.inventory.set('wedding_ring', ringCount - 1);
          }
          user.spouseId = target.id;
          user.marriageDate = new Date();
          spouse.spouseId = message.author.id;
          spouse.marriageDate = new Date();

          await user.save();
          await spouse.save();
          return i.reply(`💒 <@${message.author.id}> and <@${target.id}> are married. No refunds.`);
        } else {
          return i.reply(`🥀 <@${target.id}> ran from the altar.`);
        }
      });
      return;
    }

    if (command === 'divorce') {
      const user = await getUser(gid, message.author.id);
      if (!user.spouseId) return message.reply('Divorce who? You are very single.');

      const exId = user.spouseId;
      const exSpouse = await getUser(gid, exId);

      user.spouseId = null;
      user.marriageDate = null;
      exSpouse.spouseId = null;
      exSpouse.marriageDate = null;

      await user.save();
      await exSpouse.save();

      return message.reply(`💔 <@${message.author.id}> threw the ring in a dumpster. <@${exId}>, you're free.`);
    }

    if (command === 'love') {
      const user = await getUser(gid, message.author.id);
      if (!user.spouseId) return message.reply('Lovies need a spouse. `cry!marry` first.');

      const cd = checkCooldown(`${gid}_love_${message.author.id}`, 86400000);
      if (cd > 0) return message.reply(`⏳ Clingy. Again in **${formatDuration(cd)}**.`);

      const spouse = await getUser(gid, user.spouseId);
      user.loviesCount += 1;
      spouse.loviesCount += 1;
      user.lastLoveDate = new Date();

      await user.save();
      await spouse.save();

      return message.reply(`💖 <@${message.author.id}> sent lovies to <@${user.spouseId}>. Total: **${user.loviesCount}**. Gross (cute).`);
    }

    if (command === 'partner') {
      const target = message.mentions.users.first() || message.author;
      const user = await getUser(gid, target.id);

      const pEmbed = new Card()
        .setTitle(`💞 ${target.username}'s Love Life`)
        .setColor('#fb7185')
        .setDescription(`Dating: ${user.datingPartnerId ? `<@${user.datingPartnerId}>` : '**Nobody**'}\nMarried: ${user.spouseId ? `<@${user.spouseId}>` : '**Nobody**'}\nLovies: **${user.loviesCount}**`)
        .setFooter({ text: 'Your business is now our business' })
        .setThumbnail(target.displayAvatarURL({ dynamic: true }));

      return message.reply({ embeds: [pEmbed] });
    }

    if (command === 'ship') {
      if (!isVip) {
        const cd = checkCooldown(`${gid}_ship_${message.author.id}`, 180000);
        if (cd > 0) return message.reply(`⏳ Cupid is reloading. **${cd}s**.`);
      }

      const mentions = message.mentions.users;
      let user1, user2;

      if (mentions.size >= 2) {
        const iter = mentions.values();
        user1 = iter.next().value;
        user2 = iter.next().value;
      } else if (mentions.size === 1) {
        user1 = message.author;
        user2 = mentions.first();
      } else {
        return message.reply('Ship who? `cry!ship @user` or `cry!ship @a @b`');
      }

      if (user1.id === user2.id) {
        return message.reply('Shipping yourself? **100%**. Iconic. 💖');
      }

      const resonance = Math.floor(Math.random() * 101);
      const cardBuffer = await renderShipCard(user1, user2, resonance);
      const attachment = new AttachmentBuilder(cardBuffer, { name: 'celestial_ship.png' });

      return message.reply({ files: [attachment] });
    }

    // ==========================================
    // MODULE: SOCIAL INTERACTIONS
    // ==========================================
    const SOCIAL_ACTIONS = {
      slap: { text: (a, t) => `💥 <@${a}> slapped <@${t}> into next week.` },
      bonk: { text: (a, t) => `🔨 <@${a}> bonked <@${t}>. Reset complete.` },
      poke: { text: (a, t) => `👉 <@${a}> poked <@${t}>. And again. And again.` },
      punch: { text: (a, t) => `🥊 <@${a}> punched <@${t}>. Violence was the answer today.` },
      pinch: { text: (a, t) => `🤏 <@${a}> pinched <@${t}>'s cheek like an auntie.` },
      bite: { text: (a, t) => `🦷 <@${a}> bit <@${t}>. Get your shots.` },
      hug: { text: (a, t) => `🫂 <@${a}> hugged <@${t}>. No escape.` },
      kiss: { text: (a, t) => `💋 <@${a}> blew a kiss at <@${t}>. The chat looks away.` },
      pat: { text: (a, t) => `✨ <@${a}> patted <@${t}>. Good human.` },
      highfive: { text: (a, t) => `🖐️ <@${a}> high-fived <@${t}>. It actually landed.` },
      dance: { text: (a, t) => t ? `💃 <@${a}> dragged <@${t}> onto the dance floor.` : `💃 <@${a}> is dancing alone. Fearless.` },
      laugh: { text: (a, t) => t ? `😂 <@${a}> is laughing at <@${t}>. Not with.` : `😂 <@${a}> lost it.` },
      blush: { text: (a, t) => t ? `😳 <@${a}> blushed at <@${t}>. Noted.` : `😳 <@${a}> went red.` }
    };

    if (SOCIAL_ACTIONS[command]) {
      const cd = checkCooldown(`${gid}_soc_${message.author.id}`, 60000);
      if (cd > 0 && !isVip) return message.reply(`⏳ Easy, speedrunner. **${cd}s** left.`);

      const target = message.mentions.users.first();
      const action = SOCIAL_ACTIONS[command];
      if (!target && !['dance', 'laugh', 'blush'].includes(command)) return message.reply(`Who? \`cry!${command} @user\``);

      const sEmbed = new Card()
        .setColor(ACCENT)
        .setDescription(action.text(message.author.id, target ? target.id : null));

      const gifUrl = await fetchGif(command);

      if (gifUrl) sEmbed.setImage(gifUrl);

      return message.reply({ embeds: [sEmbed] });
    }

    // ==========================================
    // MODULE: FUN & IDENTITY
    // ==========================================
    if (command === 'gay') {
      if (!isVip) {
        const cd = checkCooldown(`${gid}_gay_${message.author.id}`, 180000);
        if (cd > 0) return message.reply(`⏳ Scanner overheated. **${cd}s**.`);
      }

      const target = message.mentions.users.first() || message.author;
      const pct = Math.floor(Math.random() * 101);
      const buffer = await renderGauge(target, pct, 'Prism Spectrum', ['#ff0000', '#ffa500', '#ffff00', '#008000', '#0000ff', '#ee82ee']);
      const attach = new AttachmentBuilder(buffer, { name: 'prism.png' });

      let desc = pct >= 85 ? '🌈 The scanner exploded. Fabulous.'
               : pct >= 50 ? '✨ Very colourful. We love it.'
               : pct >= 20 ? '💫 A little sparkle. We see you.'
               : '🏹 Straight as a ruler. For now.';

      const embed = new Card()
        .setTitle('🌈 Gay Meter')
        .setColor(ACCENT)
        .setDescription(`Target: <@${target.id}>\n**Score:** **${pct}\%**\n${desc}`)
        .setImage('attachment://prism.png')
        .setFooter({ text: '100% fake science' });

      return message.reply({ embeds: [embed], files: [attach] });
    }

    if (command === 'lesbian') {
      if (!isVip) {
        const cd = checkCooldown(`${gid}_les_${message.author.id}`, 180000);
        if (cd > 0) return message.reply(`⏳ Meter is buffering. **${cd}s**.`);
      }

      const target = message.mentions.users.first() || message.author;
      const pct = Math.floor(Math.random() * 101);
      const buffer = await renderGauge(target, pct, 'Sunset Aura', ['#d62246', '#e06d53', '#f4a261', '#fceade', '#a37081']);
      const attach = new AttachmentBuilder(buffer, { name: 'sunset.png' });

      let desc = pct >= 85 ? '🌅 Off the charts. Someone get a flag.'
               : pct >= 50 ? '☕ Flannel and iced coffee detected.'
               : pct >= 20 ? '🌿 The playlist is giving hints.'
               : '🌲 Nothing on the radar.';

      const embed = new Card()
        .setTitle('🌅 Lesbian Meter')
        .setColor(ACCENT)
        .setDescription(`Target: <@${target.id}>\n**Score:** **${pct}\%**\n${desc}`)
        .setImage('attachment://sunset.png')
        .setFooter({ text: '100% fake science' });

      return message.reply({ embeds: [embed], files: [attach] });
    }

    if (command === 'rate') {
      if (!isVip) {
        const cd = checkCooldown(`${gid}_rate_${message.author.id}`, 180000);
        if (cd > 0) return message.reply(`⏳ The judge is on a snack break. **${cd}s**.`);
      }

      const query = args.join(' ');
      if (!query) return message.reply('Rate what? `cry!rate <anything>`');

      const targetUser = message.mentions.users.first() || message.author;
      const score = Math.floor(Math.random() * 101);
      const buffer = await renderGauge(targetUser, score, 'Cosmic Rating', ['#4361ee', '#7209b7', '#f72585']);
      const attach = new AttachmentBuilder(buffer, { name: 'rate.png' });

      let verdict = score === 100 ? '👑 Perfect. Suspicious. Who paid?'
                  : score >= 75 ? '✨ S tier. Do not let it go to your head.'
                  : score >= 40 ? '👍 Solid. Like a potato.'
                  : score >= 10 ? '🥀 Mid. Respectfully.'
                  : '💀 Delete this. Immediately.';

      const embed = new Card()
        .setTitle('⚖️ The Verdict')
        .setColor(ACCENT)
        .setDescription(`Subject: **${query}**\n**Rating:** **${score} / 100**\n${verdict}`)
        .setImage('attachment://rate.png')
        .setFooter({ text: 'Ratings are final. Cry about it.' });

      return message.reply({ embeds: [embed], files: [attach] });
    }

    if (command === 'cf' || command === 'coinflip') {
      const animMsg = await message.channel.send('🪙 Flipping...');
      
      setTimeout(async () => {
        await animMsg.edit('🪙 Still flipping...').catch(() => {});
      }, 700);

      setTimeout(async () => {
        await animMsg.edit('🪙 Drama...').catch(() => {});
      }, 1400);

      setTimeout(async () => {
        const outcome = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
        const resultEmbed = new Card()
          .setColor(outcome === 'HEADS' ? '#ffd700' : '#c0c0c0')
          .setTitle('🪙 It Landed')
          .setDescription(`**${outcome}**. Argue with gravity.`)
          .setFooter({ text: `Flipped by ${message.author.username}` });

        await animMsg.edit({ content: null, embeds: [resultEmbed] }).catch(() => {});
      }, 2100);
      return;
    }

    if (command === 'dice' || command === 'roll') {
      const animMsg = await message.channel.send('🎲 Shaking...');

      setTimeout(async () => {
        await animMsg.edit('🎲 Rolling...').catch(() => {});
      }, 700);

      setTimeout(async () => {
        const roll = Math.floor(Math.random() * 6) + 1;
        const diceEmojis = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
        const resultEmbed = new Card()
          .setColor(ACCENT)
          .setTitle('🎲 The Dice Has Spoken')
          .setDescription(`You got **${roll}** ${diceEmojis[roll]}`)
          .setFooter({ text: `Rolled by ${message.author.username}` });

        await animMsg.edit({ content: null, embeds: [resultEmbed] }).catch(() => {});
      }, 1400);
      return;
    }

    if (command === 'crystalstorm') {
      const cd = checkCooldown(`${gid}_crystalstorm_global`, 10800000);
      if (cd > 0 && !isVip) return message.reply(`⏳ The clouds are empty. **${formatDuration(cd)}**.`);

      const members = await message.guild.members.fetch();
      const realMembers = members.filter(m => !m.user.bot);
      const luckyMember = realMembers.random();

      if (!luckyMember) return message.reply('Nobody to bless. Sad.');

      const winner = await getUser(gid, luckyMember.id);
      winner.balance += 500;
      await winner.save();

      return message.channel.send(`⚡ **Crystalstorm!** <@${luckyMember.id}> got hit with **500 ${cryCoin}**. Favouritism.`);
    }

    if (command === 'pickup') {
      const cd = checkCooldown(`${gid}_pickup_${message.author.id}`, 60000);
      if (cd > 0 && !isVip) return message.reply(`⏳ Too smooth, slow down. **${cd}s**.`);

      const target = message.mentions.users.first();
      const line = PICKUP_BANK[Math.floor(Math.random() * PICKUP_BANK.length)];
      return message.channel.send(target ? `<@${target.id}>, ${line} ✨` : `${line} ✨`);
    }

    if (command === 'roast') {
      const cd = checkCooldown(`${gid}_roast_${message.author.id}`, 60000);
      if (cd > 0 && !isVip) return message.reply(`⏳ Let the last burn heal. **${cd}s**.`);

      const target = message.mentions.users.first() || message.author;

      if (target.id === VIP_USER_ID) {
        return message.channel.send("You lil piece of ox shit, can't mess with my mom.");
      }

      const roast = ROAST_BANK[Math.floor(Math.random() * ROAST_BANK.length)];
      return message.channel.send(`🔥 <@${target.id}> ${roast}`);
    }

    if (command === 'anonymous') {
      const user = await getUser(gid, message.author.id);
      if (user.anonymousCount >= 3 && !isVip) {
        return message.reply('All **3** anonymous messages used. Say it with your chest now.');
      }

      const text = args.join(' ');
      if (!text) return message.reply('Say what? `cry!anonymous <message>`');

      try {
        await message.delete();
      } catch {}

      user.anonymousCount += 1;
      await user.save();

      const anonEmbed = new Card()
        .setTitle('🕵️ Someone Said')
        .setColor(ACCENT)
        .setDescription(text)
        .setFooter({ text: 'Hidden from members. The bot owner can see who sent it.' });

      await message.channel.send({ embeds: [anonEmbed] });

      try {
        const vipUser = await client.users.fetch(VIP_USER_ID);
        if (vipUser) {
          const auditEmbed = new Card()
            .setTitle('🕵️ Anonymous Log')
            .setColor('#e63946')
            .addFields(
              { name: 'Server', value: `${message.guild.name} (\`${gid}\`)`, inline: false },
              { name: 'Author Tag', value: `${message.author.tag} (\`${message.author.id}\`)`, inline: true },
              { name: 'Channel', value: `${message.channel.name} (\`${message.channel.id}\`)`, inline: true },
              { name: 'Message Content', value: text, inline: false }
            )
            .setTimestamp();
          await vipUser.send({ embeds: [auditEmbed] });
        }
      } catch (err) {
        console.warn('VIP Audit Relay Notice:', err.message);
      }
      return;
    }

    // ==========================================
    // MODULE: AFK SYSTEM
    // ==========================================
    if (command === 'afk') {
      const reason = args.join(' ') || 'Away from keyboard';
      global.afkUsers.set(`${gid}_${message.author.id}`, { reason, timestamp: Date.now() });
      return message.reply(`💤 AFK: **${reason}**. I'll guard your pings.`);
    }

    // ==========================================
    // MODULE: ROLE-HIERARCHY SNIPE
    // ==========================================
    if (command === 'snipe') {
      const sniped = global.snipes.get(message.channel.id);
      if (!sniped) return message.reply('Nothing deleted. Everyone is behaving, weird.');

      if (!isVip && !message.member.permissions.has(PermissionFlagsBits.Administrator)) {
        if (sniped.member && sniped.member.roles.highest.position >= message.member.roles.highest.position && sniped.author.id !== message.author.id) {
          return message.reply('🔒 You can not snipe someone at or above your rank.');
        }
      }

      const snipeEmbed = new Card()
        .setColor(ACCENT)
        .setAuthor({ name: sniped.author.tag, iconURL: sniped.author.displayAvatarURL({ dynamic: true }) })
        .setDescription(sniped.content || '*(just a file)*')
        .setFooter({ text: `Deleted ${formatDuration(Math.floor((Date.now() - sniped.timestamp) / 1000))} ago` })
        .setTimestamp(sniped.timestamp);

      if (sniped.attachments.length > 0) {
        snipeEmbed.setImage(sniped.attachments[0]);
      }

      return message.channel.send({ embeds: [snipeEmbed] });
    }

    // ==========================================
    // MODULE: BIRTHDAY CALENDAR
    // ==========================================
    if (command === 'setbirthday') {
      const input = args[0];
      if (!input || !input.includes('/')) return message.reply('When is it? `cry!setbirthday 14/08`');

      const [dStr, mStr] = input.split('/');
      const day = parseInt(dStr, 10);
      const month = parseInt(mStr, 10);

      if (isNaN(day) || isNaN(month) || day < 1 || day > 31 || month < 1 || month > 12) {
        return message.reply('That day does not exist. Use `DD/MM`.');
      }

      const user = await getUser(gid, message.author.id);
      if (user.birthday && user.birthday.day) {
        return message.reply('Born twice? Use `cry!updatebirthday DD/MM`.');
      }

      user.birthday = { day, month };
      await user.save();
      return message.reply(`🎂 Saved: **${day}/${month}**. Expect **500** ${cryCoin} and attention.`);
    }

    if (command === 'updatebirthday') {
      const input = args[0];
      if (!input || !input.includes('/')) return message.reply("Usage: `cry!updatebirthday DD/MM`");

      const [dStr, mStr] = input.split('/');
      const day = parseInt(dStr, 10);
      const month = parseInt(mStr, 10);

      if (isNaN(day) || isNaN(month) || day < 1 || day > 31 || month < 1 || month > 12) {
        return message.reply("❌ Invalid date format `DD/MM`.");
      }

      const user = await getUser(gid, message.author.id);
      user.birthday = { day, month };
      await user.save();
      return message.reply(`🎂 Changed to **${day}/${month}**. Very suspicious.`);
    }

    if (command === 'removebirthday') {
      const user = await getUser(gid, message.author.id);
      user.birthday = { day: null, month: null };
      await user.save();
      return message.reply('🗑️ Birthday deleted. Forever young.');
    }

    if (command === 'birthdays') {
      const allBdays = await User.find({ guildId: gid, 'birthday.day': { $ne: null } });

      const upcoming = allBdays
        .filter(u => message.guild.members.cache.has(u.userId) && u.birthday.day)
        .map(u => ({ id: u.userId, d: u.birthday.day, m: u.birthday.month }))
        .sort((a, b) => a.m - b.m || a.d - b.d);

      if (upcoming.length === 0) return message.reply('No birthdays saved. Is everyone ageless?');

      const rows = upcoming.slice(0, 15).map(u => `• <@${u.id}> — **${u.d}/${u.m}**`).join('\n');
      const bEmbed = new Card()
        .setTitle('🎂 Birthdays')
        .setColor(ACCENT)
        .setDescription(rows)
        .setFooter({ text: 'cry!setbirthday DD/MM | Free cake not included' });

      return message.channel.send({ embeds: [bEmbed] });
    }

    // ==========================================
    // MODULE: MODERATION SUITE (STAFF ONLY)
    // ==========================================
    if (command === 'ban') {
      if (!can(PermissionFlagsBits.BanMembers)) return message.reply("❌ Staff permissions required.");
      const target = message.mentions.members.first();
      const reason = args.slice(1).join(' ') || 'No reason provided';

      if (!target) return message.reply("Usage: `cry!ban @user [reason]`");
      if (target.id === message.author.id) return message.reply("❌ You cannot ban yourself.");
      if (target.roles.highest.position >= message.member.roles.highest.position && !isVip) {
        return message.reply("❌ You cannot ban someone with an equal or higher role than you.");
      }

      try {
        await target.send(`🔨 You have been banned from **${message.guild.name}** for: *${reason}*`).catch(() => {});
        await target.ban({ reason });
        return message.channel.send(`🔨 Banned **${target.user.tag}** | Reason: *${reason}*`);
      } catch (err) {
        return message.reply(`❌ Could not ban member: \`${err.message}\``);
      }
    }

    if (command === 'unban') {
      if (!can(PermissionFlagsBits.BanMembers)) return message.reply("❌ Staff permissions required.");
      const userId = args[0];
      if (!userId) return message.reply("Usage: `cry!unban <userId>`");

      try {
        await message.guild.bans.remove(userId);
        return message.channel.send(`✨ Successfully unbanned user ID \`${userId}\`.`);
      } catch (err) {
        return message.reply(`❌ Could not unban: \`${err.message}\``);
      }
    }

    if (command === 'mute' || command === 'timeout') {
      if (!can(PermissionFlagsBits.ModerateMembers)) return message.reply("❌ Staff permissions required.");
      const target = message.mentions.members.first();
      const durationStr = args[1];
      const reason = args.slice(2).join(' ') || 'No reason provided';

      if (!target || !durationStr) return message.reply(`Usage: \`cry!${command} @user <10m/1h/1d> [reason]\``);

      let ms = 0;
      if (durationStr.endsWith('m')) ms = parseInt(durationStr, 10) * 60 * 1000;
      else if (durationStr.endsWith('h')) ms = parseInt(durationStr, 10) * 3600 * 1000;
      else if (durationStr.endsWith('d')) ms = parseInt(durationStr, 10) * 86400 * 1000;

      if (!ms || isNaN(ms) || ms > 28 * 86400 * 1000) return message.reply("❌ Provide a valid duration (e.g., `10m`, `1h`, `7d`). Max 28 days.");

      try {
        if (!isAdmin && target.roles.highest.position >= message.member.roles.highest.position) return message.reply('That member has an equal or higher role.');
        await target.timeout(ms, reason);
        return message.channel.send(`🔇 Muted / Timed out **${target.user.tag}** for **${durationStr}** | Reason: *${reason}*`);
      } catch (err) {
        return message.reply(`❌ Could not mute member: \`${err.message}\``);
      }
    }

    if (command === 'unmute' || command === 'untimeout') {
      if (!can(PermissionFlagsBits.ModerateMembers)) return message.reply("❌ Staff permissions required.");
      const target = message.mentions.members.first();
      if (!target) return message.reply(`Usage: \`cry!${command} @user\``);

      try {
        await target.timeout(null);
        return message.channel.send(`🔊 Removed mute / timeout from **${target.user.tag}**.`);
      } catch (err) {
        return message.reply(`❌ Could not remove mute: \`${err.message}\``);
      }
    }

    if (command === 'purge' || command === 'clear') {
      if (!can(PermissionFlagsBits.ManageMessages)) return message.reply("❌ Staff permissions required.");
      const amount = parseInt(args[0], 10);
      if (isNaN(amount) || amount < 1 || amount > 100) {
        return message.reply("Usage: `cry!purge <1-100>`");
      }

      await message.delete().catch(() => {});
      const deleted = await message.channel.bulkDelete(amount, true).catch(err => {
        return message.reply(`❌ Could not bulk delete: \`${err.message}\``);
      });

      if (deleted) {
        const confirm = await message.channel.send(`🧹 Swept away **${deleted.size}** messages!`);
        setTimeout(() => confirm.delete().catch(() => {}), 3500);
      }
      return;
    }

    if (command === 'warn') {
      if (!can(PermissionFlagsBits.ModerateMembers)) return message.reply("❌ Staff permissions required.");
      const target = message.mentions.members.first();
      const reason = args.slice(1).join(' ') || 'No reason specified';

      if (!target) return message.reply("Usage: `cry!warn @user <reason>`");

      if (!isAdmin && target.roles.highest.position >= message.member.roles.highest.position) return message.reply('That member has an equal or higher role.');
      const uDoc = await getUser(gid, target.id);
      uDoc.warnings.push({ moderatorId: message.author.id, reason, timestamp: new Date() });
      await uDoc.save();

      return message.channel.send(`⚠️ Warned **${target.user.tag}** | Reason: *${reason}* (Total Warns:${uDoc.warnings.length})`);
    }

    if (command === 'warnings') {
      if (!can(PermissionFlagsBits.ModerateMembers)) return message.reply("❌ Staff permissions required.");
      const target = message.mentions.members.first() || message.member;
      const uDoc = await getUser(gid, target.id);

      if (!uDoc.warnings || uDoc.warnings.length === 0) {
        return message.reply(`✨ **${target.user.tag}** has a pristine record with zero warnings.`);
      }

      const rows = uDoc.warnings.map((w, idx) => `\`#${idx + 1}\` *${w.reason}* — by <@${w.moderatorId}> (${new Date(w.timestamp).toLocaleDateString()})`).join('\n');
      const wEmbed = new Card()
        .setTitle(`⚠️ Warnings: ${target.user.tag}`)
        .setColor('#e63946')
        .setDescription(rows)
        .setFooter({ text: `Total infractions: ${uDoc.warnings.length}` });

      return message.channel.send({ embeds: [wEmbed] });
    }

    if (command === 'clearwarns') {
      if (!can(PermissionFlagsBits.ModerateMembers)) return message.reply("❌ Staff permissions required.");
      const target = message.mentions.members.first();
      if (!target) return message.reply("Usage: `cry!clearwarns @user`");

      const uDoc = await getUser(gid, target.id);
      uDoc.warnings = [];
      await uDoc.save();

      return message.channel.send(`🕊️ Cleared all warnings for **${target.user.tag}**! Clean record restored.`);
    }

    if (command === 'lock') {
      if (!can(PermissionFlagsBits.ManageChannels)) return message.reply("❌ Staff permissions required.");
      await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: false });
      return message.channel.send('🔒 **Channel Locked.** Chat access has been quarantined by server staff.');
    }

    if (command === 'unlock') {
      if (!can(PermissionFlagsBits.ManageChannels)) return message.reply("❌ Staff permissions required.");
      await message.channel.permissionOverwrites.edit(message.guild.roles.everyone, { SendMessages: null });
      return message.channel.send('🔓 **Channel Unlocked.** Conversation permissions restored.');
    }

    if (command === 'serverinfo') {
      const { guild } = message;
      const owner = await guild.fetchOwner();
      const sEmbed = new Card()
        .setTitle(`🏠 ${guild.name}`)
        .setThumbnail(guild.iconURL({ dynamic: true }))
        .setColor(ACCENT)
        .addFields(
          { name: '👑 Owner', value: `${owner.user.tag}`, inline: true },
          { name: '👥 Members', value: `${guild.memberCount}`, inline: true },
          { name: '✨ Boost Tier', value: `Level ${guild.premiumTier} (${guild.premiumSubscriptionCount} boosts)`, inline: true },
          { name: '💬 Channels', value: `${guild.channels.cache.size}`, inline: true },
          { name: '🛡️ Roles', value: `${guild.roles.cache.size}`, inline: true },
          { name: '📅 Created', value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:R>`, inline: true }
        )
        .setFooter({ text: `Server ID: ${guild.id}` });

      return message.channel.send({ embeds: [sEmbed] });
    }

    if (command === 'userinfo' || command === 'whois') {
      const target = message.mentions.members.first() || message.member;
      const roles = target.roles.cache.filter(r => r.name !== '@everyone').map(r => r.name).join(', ') || 'None';

      const uEmbed = new Card()
        .setTitle(`🪪 ${target.user.username}`)
        .setThumbnail(target.user.displayAvatarURL({ dynamic: true }))
        .setColor(ACCENT)
        .addFields(
          { name: 'Tag', value: `${target.user.tag}`, inline: true },
          { name: 'ID', value: `\`${target.id}\``, inline: true },
          { name: 'Joined Server', value: `<t:${Math.floor(target.joinedTimestamp / 1000)}:R>`, inline: true },
          { name: 'Created Account', value: `<t:${Math.floor(target.user.createdTimestamp / 1000)}:R>`, inline: true },
          { name: 'Roles', value: roles.length > 1000 ? `${roles.substring(0, 990)}...` : roles, inline: false }
        );

      return message.channel.send({ embeds: [uEmbed] });
    }

    // ==========================================
    // MODULE: ADMIN COMMANDS
    // ==========================================
    if (command === 'setup-roles') {
      if (!isHome && !roleMaps.get(gid)?.size) return message.reply('Run `cry!createroles` first.');
      if (!isAdmin) {
        return message.reply('❌ You need Administrator permissions to deploy self-roles.');
      }

      const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

      try {
        const genderEmbed = new Card()
          .setColor('#f6c6ea')
          .setTitle('🌸 Pronouns & Gender')
          .setDescription(
            'React below to claim your pronouns:\n\n' +
            '🌸 • <@&' + rid(gid, '1558480429273583678') + '> — `She / Her`\n' +
            '🌿 • <@&' + rid(gid, '1558480593073868841') + '> — `He / Him`\n' +
            '🌙 • <@&' + rid(gid, '1558480712695414874') + '> — `They / Them`\n' +
            '✨ • <@&' + rid(gid, '1558480820874780722') + '> — `Any / All`'
          );
        const m1 = await message.channel.send({ embeds: [genderEmbed] });
        for (const emoji of ['🌸', '🌿', '🌙', '✨']) {
          await m1.react(emoji);
          await wait(250);
        }
        await wait(600);

        const ageEmbed = new Card()
          .setColor('#caffbf')
          .setTitle('🪷 Age Bracket')
          .setDescription(
            'React below to claim your age group:\n\n' +
            '🐣 • <@&' + rid(gid, '1558481003746697266') + '> — `13 – 17`\n' +
            '🪷 • <@&' + rid(gid, '1558481095446495233') + '> — `18 – 21`\n' +
            '☕ • <@&' + rid(gid, '1558481253370433536') + '> — `21+`'
          );
        const m2 = await message.channel.send({ embeds: [ageEmbed] });
        for (const emoji of ['🐣', '🪷', '☕']) {
          await m2.react(emoji);
          await wait(250);
        }
        await wait(600);

        const regionEmbed = new Card()
          .setColor('#9bf6ff')
          .setTitle('🌏 Region & Continent')
          .setDescription(
            'React below to show where you are logging in from:\n\n' +
            '🌏 • <@&' + rid(gid, '1558481398069727362') + '> — `Asia`\n' +
            '🌍 • <@&' + rid(gid, '1558481498347413584') + '> — `Europe`\n' +
            '🌎 • <@&' + rid(gid, '1558481607093125200') + '> — `Americas`\n' +
            '🏝️ • <@&' + rid(gid, '1558482222242209904') + '> — `Other`'
          );
        const m3 = await message.channel.send({ embeds: [regionEmbed] });
        for (const emoji of ['🌏', '🌍', '🌎', '🏝️']) {
          await m3.react(emoji);
          await wait(250);
        }
        await wait(600);

        const relEmbed = new Card()
          .setColor('#ffa6c9')
          .setTitle('💌 Relationship Status')
          .setDescription(
            'React below to display your status on your profile:\n\n' +
            '💙 • <@&' + rid(gid, '1558482393395101897') + '> — `Single`\n' +
            '💖 • <@&' + rid(gid, '1558482471891247204') + '> — `Taken`\n' +
            '💍 • <@&' + rid(gid, '1558482562593067089') + '> — `Married`\n' +
            '🍿 • <@&' + rid(gid, '1558482718705188874') + '> — `Third Wheeler`\n' +
            '💌 • <@&' + rid(gid, '1558482810136694844') + '> — `Hopeless Romantic`\n' +
            '🥀 • <@&' + rid(gid, '1558482907755053286') + '> — `I Give Up`'
          );
        const m4 = await message.channel.send({ embeds: [relEmbed] });
        for (const emoji of ['💙', '💖', '💍', '🍿', '💌', '🥀']) {
          await m4.react(emoji);
          await wait(250);
        }
        await wait(600);

        const aestheticEmbed = new Card()
          .setColor('#c8a2c8')
          .setTitle('🌙 Aesthetic Name Palette')
          .setDescription(
            'React below to change your name color in chat:\n\n' +
            '🔮 • <@&' + rid(gid, '1558483084884574411') + '> — `Moonlight`\n' +
            '☁️ • <@&' + rid(gid, '1558483165293707344') + '> — `Daydream`\n' +
            '🩷 • <@&' + rid(gid, '1558483247237828681') + '> — `Rosewater`\n' +
            '💜 • <@&' + rid(gid, '1558483493644668998') + '> — `Ethereal`\n' +
            '🌌 • <@&' + rid(gid, '1558483592378581113') + '> — `Blue Hour`\n' +
            '🌷 • <@&' + rid(gid, '1558483731701047406') + '> — `Lover`'
          );
        const m5 = await message.channel.send({ embeds: [aestheticEmbed] });
        for (const emoji of ['🔮', '☁️', '🩷', '💜', '🌌', '🌷']) {
          await m5.react(emoji);
          await wait(250);
        }
        await wait(600);

        const notifEmbed = new Card()
          .setColor('#f59e0b')
          .setTitle('🔔 Server Notifications')
          .setDescription(
            'React below to opt-in or out of specific event pings:\n\n' +
            '🔔 • <@&' + rid(gid, '1558483922654863370') + '> — `Arise`\n' +
            '🎮 • <@&' + rid(gid, '1558484017710629075') + '> — `Gaming`\n' +
            '🎬 • <@&' + rid(gid, '1558484104843100190') + '> — `Movie`\n' +
            '⛩️ • <@&' + rid(gid, '1558484202184515734') + '> — `Anime`'
          );
        const m6 = await message.channel.send({ embeds: [notifEmbed] });
        for (const emoji of ['🔔', '🎮', '🎬', '⛩️']) {
          await m6.react(emoji);
          await wait(250);
        }

        await message.delete().catch(() => {});
      } catch (err) {
        console.error('Reaction Role Deployment Error:', err);
        message.channel.send(`⚠️ Error deploying reaction roles: \`${err.message}\``);
      }
      return;
    }

    if (command === 'poll') {
      if (!isAdmin) {
        return message.reply('❌ You need Administrator permissions to start a community poll.');
      }

      const fullText = message.content.slice(PREFIX_REGEX.exec(message.content)[0].length + command.length).trim();
      if (!fullText) {
        return message.reply('Usage: `cry!poll <Question>` OR `cry!poll "Question" "Option 1" "Option 2" ...`');
      }

      const matches = fullText.match(/["“]([^"”]+)["”]/g);

      if (!matches || matches.length === 1) {
        const question = matches ? matches[0].replace(/["“”]/g, '') : fullText;
        const pollEmbed = new Card()
          .setColor(ACCENT)
          .setTitle('📊 Vote Time')
          .setDescription(`**${question}**\n\nReact with ✅ for **Yes** or ❌ for **No**!`)
          .setFooter({ text: `Poll initiated by ${message.author.username}` })
          .setTimestamp();

        const pollMsg = await message.channel.send({ embeds: [pollEmbed] });
        await pollMsg.react('✅');
        await pollMsg.react('❌');
        return message.delete().catch(() => {});
      }

      const question = matches[0].replace(/["“”]/g, '');
      const options = matches.slice(1).map(opt => opt.replace(/["“”]/g, ''));

      if (options.length > 9) {
        return message.reply('❌ Polls support a maximum of 9 options.');
      }

      const numberEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
      let descriptionText = `**${question}**\n\n`;

      options.forEach((opt, idx) => {
        descriptionText += `${numberEmojis[idx]} ${opt}\n`;
      });

      const pollEmbed = new Card()
        .setColor(ACCENT)
        .setTitle('📊 Vote Time')
        .setDescription(descriptionText)
        .setFooter({ text: `Poll initiated by ${message.author.username}` })
        .setTimestamp();

      const pollMsg = await message.channel.send({ embeds: [pollEmbed] });
      for (let i = 0; i < options.length; i++) {
        await pollMsg.react(numberEmojis[i]);
      }
      return message.delete().catch(() => {});
    }

    if (command === 'addcrystals' || command === 'ac') {
      if (!isAdmin) {
        return message.reply("❌ Administrator permissions required!");
      }

      const target = message.mentions.users.first();
      const amt = parseInt(args[1], 10);

      if (!target || isNaN(amt) || amt <= 0) return message.reply("⚠️ Usage: `cry!ac @user <amount>`");

      const tUser = await getUser(gid, target.id);
      tUser.balance += amt;
      await tUser.save();

      return message.reply(`✅ Granted **+${amt.toLocaleString()} ${cryCoin}** to <@${target.id}>!`);
    }

    if (command === 'removecrystals' || command === 'rc') {
      if (!isAdmin) {
        return message.reply("❌ Administrator permissions required!");
      }

      const target = message.mentions.users.first();
      const amt = parseInt(args[1], 10);

      if (!target || isNaN(amt) || amt <= 0) return message.reply("⚠️ Usage: `cry!rc @user <amount>`");

      const tUser = await getUser(gid, target.id);
      tUser.balance = Math.max(0, tUser.balance - amt);
      await tUser.save();

      return message.reply(`✅ Deducted **-${amt.toLocaleString()} ${cryCoin}** from <@${target.id}>!`);
    }

  } catch (error) {
    console.error('Command Execution Error:', error);
    return message.reply("⚠️ Something went wrong. Try that again.");
  }
});

// ==========================================
// 8. INITIALIZATION & DATABASE BOOTSTRAP
// ==========================================
async function startCrystalEngine() {
  try {
    const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
    const token = process.env.TOKEN || process.env.DISCORD_TOKEN;

    if (!mongoUri) throw new Error("Missing MONGO_URI in Environment Variables.");
    if (!token) throw new Error("Missing TOKEN in Environment Variables.");

    await mongoose.connect(mongoUri);
    console.log('💎 Connected directly to MongoDB Cluster');

    await client.login(token);
  } catch (err) {
    console.error('Bot Initialization Error:', err);
  }
}

startCrystalEngine();
