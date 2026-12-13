import fs from 'node:fs';
import path from 'node:path';
import * as simpleIcons from 'simple-icons';

const lucideDir = path.resolve('node_modules/lucide-static/icons');

/** Curated Lucide stroke icons grouped by explainer video category */
const LUCIDE_GROUPS = {
  pointers: [
    ['arrow-up-right', 'Arrow Up-Right', ['arrow', 'growth', 'pointer']],
    ['arrow-down-right', 'Arrow Down-Right', ['arrow', 'pointer']],
    ['arrow-left-right', 'Swap Arrows', ['arrow', 'exchange', 'sync']],
    ['corner-down-right', 'Turn Arrow', ['arrow', 'branch', 'step']],
    ['corner-right-up', 'Bend Up Arrow', ['arrow', 'turn']],
    ['move-up-right', 'Diagonal Pointer', ['arrow', 'move']],
    ['mouse-pointer-click', 'Click Pointer', ['cursor', 'mouse', 'click']],
    ['pointer', 'Tap Finger', ['hand', 'finger', 'touch']],
    ['hand', 'Open Hand', ['hand', 'stop', 'wave']],
    ['crosshair', 'Crosshair', ['target', 'aim', 'focus']],
    ['compass', 'Compass', ['direction', 'navigate', 'map']],
    ['navigation', 'GPS Arrow', ['navigate', 'pointer', 'location']],
    ['redo-2', 'Curved Redo', ['arrow', 'loop', 'turn']],
    ['undo-2', 'Curved Undo', ['arrow', 'back', 'turn']],
    ['refresh-cw', 'Cycle Arrows', ['loop', 'refresh', 'sync']],
    ['repeat', 'Loop Cycle', ['loop', 'repeat', 'automation']],
    ['shuffle', 'Shuffle Paths', ['random', 'mix', 'flow']],
    ['git-branch', 'Branch Flow', ['git', 'split', 'fork', 'workflow']],
    ['git-merge', 'Merge Flow', ['git', 'combine', 'workflow']],
    ['workflow', 'Workflow Nodes', ['automation', 'diagram', 'nodes']],
  ],
  devices: [
    ['smartphone', 'Phone Outline', ['mobile', 'ios', 'android', 'device']],
    ['tablet', 'Tablet / iPad', ['ipad', 'device', 'screen']],
    ['laptop', 'Laptop Computer', ['macbook', 'pc', 'computer']],
    ['monitor', 'Desktop Screen', ['display', 'computer', 'tv']],
    ['tv', 'Smart TV', ['screen', 'youtube', 'media']],
    ['cpu', 'Processor CPU', ['chip', 'ai', 'hardware', 'compute']],
    ['microchip', 'AI Microchip', ['chip', 'silicon', 'gpu', 'hardware']],
    ['memory-stick', 'RAM Stick', ['memory', 'hardware', 'pc']],
    ['hard-drive', 'Hard Drive', ['storage', 'disk', 'data']],
    ['server', 'Server Stack', ['cloud', 'backend', 'hosting']],
    ['database', 'Database Node', ['sql', 'storage', 'data']],
    ['router', 'Wi-Fi Router', ['network', 'internet', 'hardware']],
    ['wifi', 'Wi-Fi Signal', ['wireless', 'internet', 'network']],
    ['bluetooth', 'Bluetooth', ['wireless', 'device']],
    ['satellite', 'Satellite', ['space', 'signal', 'global']],
    ['radio', 'Broadcast Radio', ['signal', 'podcast', 'audio']],
    ['headphones', 'Headphones', ['audio', 'podcast', 'music']],
    ['mic', 'Studio Mic', ['voiceover', 'podcast', 'audio']],
    ['camera', 'DSLR Camera', ['photo', 'youtube', 'creator']],
    ['video', 'Video Camera', ['film', 'youtube', 'record']],
    ['printer', 'Printer', ['office', 'hardware', 'paper']],
    ['keyboard', 'Mechanical Keys', ['typing', 'pc', 'input']],
    ['mouse', 'Computer Mouse', ['click', 'pc', 'hardware']],
    ['gamepad-2', 'Game Controller', ['gaming', 'console', 'play']],
    ['watch', 'Smart Watch', ['wearable', 'time', 'apple']],
    ['battery-charging', 'Power Battery', ['energy', 'charge', 'power']],
    ['plug', 'Power Plug', ['electric', 'connect', 'api']],
    ['usb', 'USB Port', ['connect', 'hardware', 'cable']],
    ['speaker', 'Studio Speaker', ['sound', 'audio', 'music']],
    ['qr-code', 'QR Code', ['scan', 'ticket', 'link']],
  ],
  boards: [
    ['presentation', 'Slide Board', ['chart', 'deck', 'pitch', 'board']],
    ['kanban', 'Kanban Board', ['tasks', 'agile', 'board', 'project']],
    ['clipboard-list', 'Task Clipboard', ['checklist', 'todo', 'board']],
    ['calendar', 'Calendar', ['schedule', 'date', 'plan']],
    ['folder', 'Folder', ['files', 'organize', 'directory']],
    ['file-text', 'Document Page', ['doc', 'notes', 'script']],
    ['file-code-2', 'Code File', ['dev', 'script', 'programming']],
    ['book-open', 'Open Book', ['learn', 'guide', 'education']],
    ['notebook-pen', 'Notebook & Pen', ['notes', 'write', 'journal']],
    ['mail', 'Email Envelope', ['inbox', 'newsletter', 'message']],
    ['message-square', 'Chat Bubble', ['comment', 'talk', 'speech']],
    ['message-circle', 'Round Speech', ['chat', 'comment', 'bubble']],
    ['terminal', 'Terminal Box', ['cli', 'code', 'dev']],
    ['layout-dashboard', 'Dashboard Grid', ['ui', 'app', 'saas']],
    ['panel-top', 'Web Window', ['browser', 'website', 'ui']],
    ['table', 'Spreadsheet', ['data', 'excel', 'grid']],
    ['layers', 'Stacked Layers', ['stack', 'design', 'architecture']],
    ['box', '3D Cube Box', ['package', 'product', 'container']],
    ['package', 'Delivery Box', ['shipping', 'ecommerce', 'product']],
    ['ticket', 'Event Ticket', ['pass', 'voucher', 'coupon']],
  ],
  concepts: [
    ['brain', 'Human Brain', ['ai', 'mind', 'thinking', 'idea']],
    ['brain-circuit', 'AI Neural Brain', ['ai', 'ml', 'neural', 'smart']],
    ['bot', 'AI Robot', ['ai', 'agent', 'automation', 'chatbot']],
    ['sparkles', 'Magic Sparkles', ['ai', 'new', 'highlight']],
    ['zap', 'Lightning Bolt', ['fast', 'speed', 'energy', 'power']],
    ['flame', 'Fire / Viral', ['hot', 'trending', 'streak']],
    ['rocket', 'Rocket Ship', ['launch', 'startup', 'growth']],
    ['lightbulb', 'Idea Bulb', ['idea', 'insight', 'tip']],
    ['trophy', 'Trophy Win', ['winner', 'goal', 'success']],
    ['crown', 'King Crown', ['premium', 'leader', 'pro']],
    ['medal', 'Gold Medal', ['award', 'rank', 'best']],
    ['gem', 'Diamond Gem', ['value', 'luxury', 'pro']],
    ['dollar-sign', 'Dollar Sign', ['money', 'price', 'revenue']],
    ['coins', 'Coin Stack', ['money', 'crypto', 'profit']],
    ['wallet', 'Digital Wallet', ['pay', 'finance', 'money']],
    ['credit-card', 'Credit Card', ['payment', 'checkout', 'bank']],
    ['piggy-bank', 'Savings Bank', ['save', 'budget', 'finance']],
    ['landmark', 'Bank Building', ['finance', 'government', 'institution']],
    ['briefcase', 'Business Bag', ['work', 'job', 'company']],
    ['handshake', 'Deal Handshake', ['partner', 'sales', 'agreement']],
    ['users', 'Team / Audience', ['people', 'community', 'users']],
    ['user-check', 'Verified User', ['customer', 'profile', 'approved']],
    ['thumbs-up', 'Thumbs Up', ['like', 'good', 'approve', 'youtube']],
    ['thumbs-down', 'Thumbs Down', ['dislike', 'bad', 'warning']],
    ['heart', 'Heart Love', ['favorite', 'health', 'like']],
    ['star', 'Five Star', ['rating', 'review', 'favorite']],
    ['trending-up', 'Trending Up', ['growth', 'stocks', 'profit']],
    ['trending-down', 'Trending Down', ['drop', 'loss', 'crash']],
    ['pie-chart', 'Pie Chart', ['analytics', 'share', 'data']],
    ['bar-chart-3', 'Bar Analytics', ['stats', 'metrics', 'chart']],
    ['activity', 'Pulse Graph', ['health', 'live', 'heartbeat']],
    ['gauge', 'Speedometer', ['performance', 'fast', 'metric']],
    ['lock', 'Padlock', ['security', 'private', 'safe']],
    ['key-round', 'Access Key', ['auth', 'unlock', 'secret']],
    ['shield-check', 'Verified Shield', ['security', 'trust', 'safe']],
    ['bell', 'Notification Bell', ['subscribe', 'alert', 'youtube']],
    ['megaphone', 'Megaphone', ['marketing', 'ads', 'announce']],
    ['search', 'Magnifying Glass', ['find', 'seo', 'research']],
    ['eye', 'Views Eye', ['watch', 'views', 'attention']],
    ['clock', 'Clock Time', ['time', 'deadline', 'hours']],
    ['hourglass', 'Hourglass', ['wait', 'timer', 'patience']],
    ['shopping-cart', 'Shopping Cart', ['ecommerce', 'store', 'buy']],
    ['store', 'Storefront', ['shop', 'retail', 'business']],
    ['truck', 'Delivery Truck', ['logistics', 'shipping', 'supply']],
    ['plane', 'Airplane', ['travel', 'global', 'flight']],
    ['car', 'Car Vehicle', ['auto', 'drive', 'transport']],
    ['building-2', 'Office Tower', ['enterprise', 'company', 'city']],
    ['factory', 'Factory Plant', ['manufacturing', 'industry']],
    ['home', 'House Home', ['real estate', 'home', 'living']],
    ['graduation-cap', 'Education Cap', ['course', 'learn', 'school']],
    ['scale', 'Balance Scale', ['law', 'compare', 'fair']],
    ['wrench', 'Tool Wrench', ['fix', 'build', 'settings']],
    ['hammer', 'Build Hammer', ['create', 'craft', 'construct']],
    ['magnet', 'Lead Magnet', ['attract', 'marketing', 'pull']],
    ['atom', 'Science Atom', ['physics', 'react', 'science']],
    ['dna', 'DNA Helix', ['biology', 'health', 'genetics']],
    ['stethoscope', 'Medical Health', ['doctor', 'health', 'checkup']],
    ['leaf', 'Eco Leaf', ['green', 'nature', 'sustainability']],
    ['sun', 'Bright Sun', ['day', 'light', 'energy']],
    ['moon', 'Night Moon', ['dark', 'sleep', 'night']],
    ['alert-triangle', 'Warning Sign', ['caution', 'error', 'mistake']],
    ['check-circle-2', 'Done Check', ['success', 'complete', 'yes']],
    ['x-circle', 'Cross Error', ['no', 'wrong', 'stop']],
    ['play-circle', 'Play Video', ['youtube', 'watch', 'media']],
    ['share-2', 'Share Network', ['viral', 'social', 'connect']],
    ['link', 'Chain Link', ['url', 'connect', 'backlink']],
    ['filter', 'Sales Funnel', ['funnel', 'marketing', 'leads']],
    ['sliders-horizontal', 'Control Sliders', ['settings', 'tune', 'custom']],
    ['flag', 'Milestone Flag', ['goal', 'finish', 'country']],
    ['bookmark', 'Bookmark Save', ['save', 'later', 'read']],
  ],
};

/** Official Brand & AI Company Logos extracted directly from simple-icons */
const AI_BRAND_SLUGS = [
  ['openai', ['ai', 'chatgpt', 'gpt', 'llm']],
  ['anthropic', ['ai', 'claude', 'llm']],
  ['claude', ['ai', 'anthropic', 'llm']],
  ['googlegemini', ['ai', 'google', 'gemini', 'llm']],
  ['huggingface', ['ai', 'ml', 'models', 'open source']],
  ['perplexity', ['ai', 'search', 'llm']],
  ['mistralai', ['ai', 'llm', 'europe']],
  ['ollama', ['ai', 'local', 'llm']],
  ['nvidia', ['ai', 'gpu', 'chips', 'hardware']],
  ['langchain', ['ai', 'agents', 'dev']],
  ['replicate', ['ai', 'models', 'cloud']],
  ['cursor', ['ai', 'code', 'ide']],
  ['xai', ['ai', 'grok', 'llm']],
  ['meta', ['ai', 'llama', 'social', 'facebook']],
  ['pytorch', ['ai', 'ml', 'python']],
  ['tensorflow', ['ai', 'ml', 'google']],
  ['vercel', ['ai', 'cloud', 'nextjs', 'hosting']],
  ['n8n', ['ai', 'automation', 'workflow']],
  ['zapier', ['automation', 'workflow', 'saas']],
  ['supabase', ['database', 'postgres', 'backend']],
];

const GENERAL_BRAND_SLUGS = [
  ['google', ['search', 'tech', 'big tech']],
  ['apple', ['iphone', 'mac', 'tech']],
  ['youtube', ['video', 'creator', 'social']],
  ['tiktok', ['video', 'shorts', 'social']],
  ['instagram', ['photo', 'reels', 'social']],
  ['x', ['twitter', 'social', 'posts']],
  ['facebook', ['social', 'meta']],
  ['linkedin', ['career', 'b2b', 'social']],
  ['whatsapp', ['chat', 'messaging', 'social']],
  ['telegram', ['chat', 'messaging']],
  ['discord', ['community', 'gaming', 'chat']],
  ['slack', ['team', 'work', 'chat']],
  ['reddit', ['forum', 'community', 'social']],
  ['twitch', ['streaming', 'gaming', 'live']],
  ['spotify', ['music', 'podcast', 'audio']],
  ['netflix', ['streaming', 'movies', 'tv']],
  ['github', ['code', 'git', 'dev']],
  ['gitlab', ['code', 'devops']],
  ['figma', ['design', 'ui', 'ux']],
  ['notion', ['notes', 'docs', 'productivity']],
  ['linear', ['issues', 'product', 'saas']],
  ['stripe', ['payments', 'saas', 'fintech']],
  ['paypal', ['payments', 'money', 'checkout']],
  ['visa', ['card', 'payments', 'bank']],
  ['mastercard', ['card', 'payments', 'bank']],
  ['shopify', ['ecommerce', 'store', 'shop']],
  ['amazon', ['ecommerce', 'aws', 'shopping']],
  ['tesla', ['ev', 'cars', 'tech']],
  ['uber', ['rides', 'transport', 'app']],
  ['airbnb', ['travel', 'stays', 'app']],
  ['nike', ['shoes', 'sports', 'brand']],
  ['adidas', ['shoes', 'sports', 'brand']],
  ['starbucks', ['coffee', 'food', 'brand']],
  ['mcdonalds', ['food', 'fast food', 'brand']],
  ['netflix', ['tv', 'movies']],
  ['bitcoin', ['crypto', 'btc', 'finance']],
  ['ethereum', ['crypto', 'eth', 'web3']],
  ['docker', ['containers', 'devops', 'cloud']],
  ['kubernetes', ['k8s', 'cloud', 'devops']],
  ['cloudflare', ['cdn', 'security', 'cloud']],
  ['firebase', ['google', 'backend', 'app']],
  ['mongodb', ['database', 'nosql']],
  ['postgresql', ['database', 'sql']],
  ['react', ['frontend', 'js', 'ui']],
  ['nextdotjs', ['nextjs', 'react', 'fullstack']],
  ['typescript', ['ts', 'javascript', 'code']],
  ['python', ['code', 'ai', 'data']],
  ['tailwindcss', ['css', 'styling', 'ui']],
  ['android', ['mobile', 'google', 'os']],
  ['linux', ['os', 'server', 'open source']],
  ['zoom', ['video', 'meetings', 'call']],
  ['dropbox', ['storage', 'cloud', 'files']],
  ['canva', ['design', 'graphics']],
  ['steam', ['gaming', 'pc']],
  ['playstation', ['gaming', 'sony', 'console']],
];

// Build lookup map of simple-icons by slug
const siBySlug = new Map();
for (const val of Object.values(simpleIcons)) {
  if (val && typeof val === 'object' && 'slug' in val && 'path' in val) {
    siBySlug.set(val.slug, val);
  }
}

const results = [];
const seenIds = new Set();

// 1. Extract Lucide stroke icons
for (const [category, list] of Object.entries(LUCIDE_GROUPS)) {
  for (const [iconName, label, tags] of list) {
    const filePath = path.join(lucideDir, `${iconName}.svg`);
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    // Clean license comment and normalize stroke attributes for clean board rendering
    const cleaned = raw
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s+/g, ' ')
      .replace(/width="24"\s+height="24"/g, '')
      .replace(/class="[^"]*"/g, '')
      .trim();

    const id = `luc-${iconName}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    results.push({
      id,
      name: label,
      category,
      defaultWidth: 145,
      defaultHeight: 145,
      recommendedEntrance: category === 'pointers' ? 'hand-sketch' : 'draw',
      tags: [iconName.replace(/-/g, ' '), ...tags],
      svg: cleaned,
    });
  }
}

// 2. Extract Official AI & General Brand Logos from simple-icons (converted to stroke-animatable SVGs!)
function addBrandList(entries, category) {
  for (const [slug, tags] of entries) {
    const icon = siBySlug.get(slug);
    if (!icon) continue;
    const id = `brand-${slug}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${icon.path}" fill="none" stroke="currentColor" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    results.push({
      id,
      name: icon.title,
      category,
      defaultWidth: 140,
      defaultHeight: 140,
      recommendedEntrance: 'draw-fill',
      brandColor: `#${icon.hex}`,
      tags: ['logo', 'brand', 'company', slug, ...tags],
      svg,
    });
  }
}

addBrandList(AI_BRAND_SLUGS, 'ai-brands');
addBrandList(GENERAL_BRAND_SLUGS, 'brands');

// 3. Hand-crafted crisp World, Continents & Country Maps!
const MAP_ASSETS = [
  {
    id: 'map-world',
    name: 'World Map',
    defaultWidth: 340,
    defaultHeight: 185,
    tags: ['world', 'earth', 'globe', 'continents', 'global', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 190">
      <!-- North America -->
      <path d="M24 38 L58 24 L98 22 L116 34 L106 54 L92 66 L80 82 L68 92 L58 84 L48 70 L32 58 Z" fill="none" stroke="currentColor" stroke-width="3"/>
      <!-- South America -->
      <path d="M84 102 L106 106 L124 126 L116 154 L102 174 L92 170 L88 144 L78 122 Z" fill="none" stroke="currentColor" stroke-width="3"/>
      <!-- Europe -->
      <path d="M164 36 L192 24 L218 28 L224 44 L210 56 L192 60 L176 58 L166 50 Z" fill="none" stroke="currentColor" stroke-width="3"/>
      <!-- Africa -->
      <path d="M168 68 L204 66 L224 80 L232 98 L220 124 L208 156 L194 162 L182 142 L176 114 L158 98 L156 80 Z" fill="none" stroke="currentColor" stroke-width="3"/>
      <!-- Asia -->
      <path d="M226 30 L278 24 L326 36 L338 56 L320 76 L296 92 L274 96 L254 84 L234 78 L222 58 Z" fill="none" stroke="currentColor" stroke-width="3"/>
      <!-- Australia -->
      <path d="M286 124 L320 120 L336 138 L328 158 L300 160 L284 146 Z" fill="none" stroke="currentColor" stroke-width="3"/>
      <!-- Greenland -->
      <path d="M118 14 L144 12 L152 26 L132 34 L118 26 Z" fill="none" stroke="currentColor" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'map-africa',
    name: 'Africa Continent',
    defaultWidth: 185,
    defaultHeight: 200,
    tags: ['africa', 'continent', 'map', 'world'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 215">
      <path d="M62 22 L104 16 L134 26 L146 46 L168 78 L184 86 L176 108 L156 128 L150 156 L132 186 L114 198 L98 192 L88 164 L82 132 L68 112 L42 106 L22 92 L18 68 L30 44 L46 28 Z" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M164 146 L176 138 L178 166 L166 174 Z" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'map-south-africa',
    name: 'South Africa',
    defaultWidth: 205,
    defaultHeight: 175,
    tags: ['south africa', 'za', 'africa', 'country', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 185">
      <path d="M36 74 L68 58 L98 42 L134 24 L172 22 L192 42 L194 74 L174 106 L146 136 L108 156 L66 160 L38 146 L24 114 Z" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="136" cy="96" r="14" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="4 3"/>
    </svg>`,
  },
  {
    id: 'map-nigeria',
    name: 'Nigeria',
    defaultWidth: 195,
    defaultHeight: 165,
    tags: ['nigeria', 'africa', 'country', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 170">
      <path d="M26 52 L58 26 L112 22 L166 28 L182 54 L164 96 L140 132 L106 146 L70 140 L34 124 L20 90 Z" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'map-kenya',
    name: 'Kenya',
    defaultWidth: 160,
    defaultHeight: 190,
    tags: ['kenya', 'africa', 'country', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 200">
      <path d="M38 30 L88 22 L138 36 L146 98 L134 148 L108 178 L66 154 L36 124 L24 80 Z" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'map-usa',
    name: 'United States',
    defaultWidth: 255,
    defaultHeight: 165,
    tags: ['usa', 'america', 'united states', 'country', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 175">
      <path d="M26 36 L92 32 L152 34 L196 42 L226 28 L250 38 L244 62 L226 84 L218 112 L216 144 L204 148 L192 122 L162 120 L134 128 L118 152 L100 144 L86 122 L46 116 L24 94 L18 62 Z" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'map-uk',
    name: 'United Kingdom',
    defaultWidth: 150,
    defaultHeight: 195,
    tags: ['uk', 'britain', 'england', 'europe', 'country', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 205">
      <path d="M74 18 L98 28 L104 54 L94 76 L112 104 L126 140 L118 166 L82 178 L46 184 L54 156 L72 142 L60 116 L70 92 L58 64 L64 36 Z" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M24 92 L46 86 L50 116 L30 124 L20 108 Z" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'map-europe',
    name: 'Europe',
    defaultWidth: 215,
    defaultHeight: 180,
    tags: ['europe', 'eu', 'continent', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 185">
      <path d="M84 22 L124 14 L158 26 L194 46 L202 88 L184 122 L158 144 L132 136 L116 156 L98 142 L84 126 L56 142 L26 148 L20 122 L44 102 L58 84 L82 72 L78 44 Z" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'map-india',
    name: 'India',
    defaultWidth: 165,
    defaultHeight: 190,
    tags: ['india', 'asia', 'country', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 175 200">
      <path d="M62 18 L92 16 L108 42 L134 54 L156 58 L148 84 L126 92 L114 118 L96 152 L82 184 L68 158 L54 118 L34 94 L22 72 L46 58 L54 36 Z" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'map-australia',
    name: 'Australia',
    defaultWidth: 215,
    defaultHeight: 175,
    tags: ['australia', 'oceania', 'country', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 180">
      <path d="M36 58 L78 34 L126 24 L154 38 L178 24 L196 58 L202 98 L182 134 L154 148 L126 134 L94 128 L54 134 L26 112 L22 82 Z" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M148 158 L166 158 L160 172 L150 170 Z" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'map-brazil',
    name: 'South America / Brazil',
    defaultWidth: 170,
    defaultHeight: 205,
    tags: ['brazil', 'south america', 'latam', 'continent', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 175 210">
      <path d="M56 18 L96 24 L138 48 L154 78 L138 118 L112 150 L92 186 L74 196 L64 166 L52 126 L30 88 L26 52 Z" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'map-globe',
    name: 'World Globe',
    defaultWidth: 165,
    defaultHeight: 165,
    tags: ['globe', 'world', 'earth', 'internet', 'global', 'map'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <circle cx="80" cy="80" r="62" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <ellipse cx="80" cy="80" rx="28" ry="62" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <path d="M18 80 L142 80 M26 50 L134 50 M26 110 L134 110 M80 18 L80 142" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'map-route-pins',
    name: 'Location Route',
    defaultWidth: 220,
    defaultHeight: 145,
    tags: ['route', 'map', 'pin', 'travel', 'journey', 'location'],
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 150">
      <path d="M44 82 C44 82, 22 56, 22 40 C22 26, 32 16, 44 16 C56 16, 66 26, 66 40 C66 56, 44 82, 44 82 Z" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="44" cy="40" r="8" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <path d="M46 92 C72 128, 128 128, 134 86 C140 50, 166 54, 174 88" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="8 6"/>
      <path d="M176 132 C176 132, 154 106, 154 90 C154 76, 164 66, 176 66 C188 66, 198 76, 198 90 C198 106, 176 132, 176 132 Z" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="176" cy="90" r="8" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
];

for (const m of MAP_ASSETS) {
  results.push({
    ...m,
    category: 'maps',
    recommendedEntrance: 'hand-sketch',
  });
}

const output = `// AUTO-GENERATED by scripts/build-board-catalog.mjs — DO NOT EDIT MANUALLY
import { PremadeBoardAsset } from '@/types/board';

export const GENERATED_BOARD_ASSETS: PremadeBoardAsset[] = ${JSON.stringify(results, null, 2)};
`;

const outPath = path.resolve('src/lib/generatedBoardAssets.ts');
fs.writeFileSync(outPath, output, 'utf8');

const counts = results.reduce((acc, r) => {
  acc[r.category] = (acc[r.category] || 0) + 1;
  return acc;
}, {});
console.log(`Generated ${results.length} assets into src/lib/generatedBoardAssets.ts:`, counts);

