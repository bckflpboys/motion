import { AssetCategory, PremadeBoardAsset } from '@/types/board';
import { GENERATED_BOARD_ASSETS } from './generatedBoardAssets';

export const ASSET_CATEGORIES: { id: AssetCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'pointers', label: 'Pointers' },
  { id: 'ai-brands', label: 'AI Logos' },
  { id: 'brands', label: 'Brands' },
  { id: 'maps', label: 'Maps & World' },
  { id: 'devices', label: 'Tech' },
  { id: 'boards', label: 'Boards' },
  { id: 'concepts', label: 'Concepts' },
];

export const HANDCRAFTED_BOARD_ASSETS: PremadeBoardAsset[] = [
  // ==================== POINTERS & ARROWS ====================
  {
    id: 'curved-arrow',
    name: 'Curved Arrow',
    category: 'pointers',
    defaultWidth: 180,
    defaultHeight: 110,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">
      <path d="M18 92 C58 24, 128 18, 178 46" fill="none" stroke="currentColor" stroke-width="5"/>
      <path d="M150 26 L180 47 L148 64" fill="none" stroke="currentColor" stroke-width="5"/>
    </svg>`,
  },
  {
    id: 'loop-arrow',
    name: 'Loop Swoosh',
    category: 'pointers',
    defaultWidth: 200,
    defaultHeight: 120,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 130">
      <path d="M18 98 C56 104, 114 82, 116 48 C118 22, 82 18, 76 44 C70 70, 124 88, 194 42" fill="none" stroke="currentColor" stroke-width="5"/>
      <path d="M168 34 L196 41 L182 67" fill="none" stroke="currentColor" stroke-width="5"/>
    </svg>`,
  },
  {
    id: 'straight-arrow',
    name: 'Bold Arrow',
    category: 'pointers',
    defaultWidth: 190,
    defaultHeight: 80,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 80">
      <path d="M16 40 L176 40" fill="none" stroke="currentColor" stroke-width="6"/>
      <path d="M144 16 L178 40 L144 64" fill="none" stroke="currentColor" stroke-width="6"/>
    </svg>`,
  },
  {
    id: 'pointing-finger',
    name: 'Pointing Hand',
    category: 'pointers',
    defaultWidth: 170,
    defaultHeight: 120,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 130">
      <path d="M22 52 L116 52 C128 52, 134 44, 134 38 C134 30, 126 24, 114 24 L66 24 C56 24, 48 16, 40 20 L22 34 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M116 38 L156 38 C164 38, 168 44, 168 50 C168 56, 164 62, 156 62 L106 62" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M108 62 C118 62, 124 68, 124 75 C124 82, 118 86, 106 86 L82 86" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M104 86 C112 86, 116 92, 116 98 C116 105, 110 110, 96 110 L44 110 C28 110, 20 96, 20 78 L20 52" fill="none" stroke="currentColor" stroke-width="4.5"/>
    </svg>`,
  },
  {
    id: 'cursor-click',
    name: 'Click Cursor',
    category: 'pointers',
    defaultWidth: 120,
    defaultHeight: 130,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 140">
      <path d="M36 22 L36 108 L58 88 L74 122 L90 114 L74 80 L104 78 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M18 14 L26 22 M36 6 L36 15 M54 14 L46 22 M12 36 L22 36" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'circle-highlight',
    name: 'Highlight Ring',
    category: 'pointers',
    defaultWidth: 230,
    defaultHeight: 110,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120">
      <path d="M36 32 C84 10, 184 10, 214 42 C236 66, 204 102, 126 106 C50 110, 14 84, 24 52 C32 28, 86 18, 152 22" fill="none" stroke="currentColor" stroke-width="4.5"/>
    </svg>`,
  },
  {
    id: 'underline-scribble',
    name: 'Underline Swipe',
    category: 'pointers',
    defaultWidth: 240,
    defaultHeight: 50,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 50">
      <path d="M12 28 C72 16, 168 14, 228 24" fill="none" stroke="currentColor" stroke-width="5"/>
      <path d="M36 38 C98 30, 156 30, 204 36" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'target-reticle',
    name: 'Target Focus',
    category: 'pointers',
    defaultWidth: 140,
    defaultHeight: 140,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r="52" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="70" cy="70" r="30" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="70" cy="70" r="9" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M70 8 L70 28 M70 112 L70 132 M8 70 L28 70 M112 70 L132 70" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'curly-bracket',
    name: 'Callout Bracket',
    category: 'pointers',
    defaultWidth: 70,
    defaultHeight: 180,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 180">
      <path d="M52 14 C30 14, 28 28, 28 52 L28 74 C28 86, 16 90, 10 90 C16 90, 28 94, 28 106 L28 128 C28 152, 30 166, 52 166" fill="none" stroke="currentColor" stroke-width="5"/>
    </svg>`,
  },

  // ==================== DEVICES & HARDWARE ====================
  {
    id: 'laptop',
    name: 'Laptop',
    category: 'devices',
    defaultWidth: 230,
    defaultHeight: 160,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 170">
      <rect x="34" y="18" width="172" height="112" rx="10" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <rect x="46" y="30" width="148" height="88" rx="4" fill="none" stroke="currentColor" stroke-width="3"/>
      <path d="M12 136 L228 136 L216 152 L24 152 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M98 136 L142 136" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M62 52 L114 52 M62 68 L156 68 M62 84 L132 84" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'smartphone',
    name: 'Smartphone',
    category: 'devices',
    defaultWidth: 120,
    defaultHeight: 210,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 220">
      <rect x="16" y="12" width="98" height="196" rx="18" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <rect x="26" y="34" width="78" height="142" rx="6" fill="none" stroke="currentColor" stroke-width="3"/>
      <path d="M52 23 L78 23" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <circle cx="65" cy="191" r="7" fill="none" stroke="currentColor" stroke-width="3"/>
      <rect x="36" y="48" width="58" height="36" rx="5" fill="none" stroke="currentColor" stroke-width="3"/>
      <path d="M38 102 L90 102 M38 118 L76 118 M38 136 L86 136" fill="none" stroke="currentColor" stroke-width="3"/>
    </svg>`,
  },
  {
    id: 'desktop-monitor',
    name: 'Monitor',
    category: 'devices',
    defaultWidth: 220,
    defaultHeight: 175,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 180">
      <rect x="18" y="16" width="184" height="118" rx="10" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M18 112 L202 112" fill="none" stroke="currentColor" stroke-width="3"/>
      <path d="M92 134 L86 162 L134 162 L128 134" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M64 164 L156 164" fill="none" stroke="currentColor" stroke-width="5"/>
      <circle cx="110" cy="123" r="3" fill="none" stroke="currentColor" stroke-width="3"/>
    </svg>`,
  },
  {
    id: 'microchip-cpu',
    name: 'CPU / Chip',
    category: 'devices',
    defaultWidth: 160,
    defaultHeight: 160,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect x="40" y="40" width="80" height="80" rx="10" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <rect x="58" y="58" width="44" height="44" rx="4" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <path d="M56 16 L56 40 M80 16 L80 40 M104 16 L104 40" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M56 120 L56 144 M80 120 L80 144 M104 120 L104 144" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M16 56 L40 56 M16 80 L40 80 M16 104 L40 104" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M120 56 L144 56 M120 80 L144 80 M120 104 L144 104" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'server-rack',
    name: 'Server Rack',
    category: 'devices',
    defaultWidth: 155,
    defaultHeight: 185,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 190">
      <rect x="20" y="16" width="120" height="46" rx="8" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <rect x="20" y="72" width="120" height="46" rx="8" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <rect x="20" y="128" width="120" height="46" rx="8" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <circle cx="40" cy="39" r="5" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <circle cx="40" cy="95" r="5" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <circle cx="40" cy="151" r="5" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <path d="M62 39 L120 39 M62 95 L120 95 M62 151 L120 151" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'database',
    name: 'Database',
    category: 'devices',
    defaultWidth: 145,
    defaultHeight: 170,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 180">
      <ellipse cx="75" cy="34" rx="52" ry="18" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M23 34 L23 142 C23 154, 46 162, 75 162 C104 162, 127 154, 127 142 L127 34" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M23 72 C23 84, 46 92, 75 92 C104 92, 127 84, 127 72" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M23 108 C23 120, 46 128, 75 128 C104 128, 127 120, 127 108" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'cloud-node',
    name: 'Cloud',
    category: 'devices',
    defaultWidth: 200,
    defaultHeight: 135,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 140">
      <path d="M54 116 L160 116 C182 116, 196 102, 196 84 C196 68, 184 56, 168 54 C164 30, 142 16, 118 18 C98 20, 82 32, 76 48 C68 44, 58 46, 50 54 C32 58, 18 72, 18 88 C18 104, 34 116, 54 116 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
    </svg>`,
  },
  {
    id: 'keyboard',
    name: 'Keyboard',
    category: 'devices',
    defaultWidth: 230,
    defaultHeight: 100,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 104">
      <rect x="14" y="16" width="212" height="72" rx="10" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M30 34 L46 34 M56 34 L72 34 M82 34 L98 34 M108 34 L124 34 M134 34 L150 34 M160 34 L176 34 M186 34 L210 34" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M30 52 L52 52 M62 52 L78 52 M88 52 L104 52 M114 52 L130 52 M140 52 L156 52 M166 52 L182 52 M192 52 L210 52" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M64 70 L176 70" fill="none" stroke="currentColor" stroke-width="4.5"/>
    </svg>`,
  },

  // ==================== BOARDS & CONTAINERS ====================
  {
    id: 'whiteboard-easel',
    name: 'Easel Board',
    category: 'boards',
    defaultWidth: 210,
    defaultHeight: 200,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 205">
      <rect x="22" y="22" width="166" height="114" rx="6" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M12 136 L198 136" fill="none" stroke="currentColor" stroke-width="5"/>
      <path d="M64 136 L44 192 M146 136 L166 192 M105 136 L105 186 M105 10 L105 22" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M44 52 L116 52 M44 74 L152 74 M44 96 L98 96" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'sticky-note',
    name: 'Sticky Note',
    category: 'boards',
    defaultWidth: 165,
    defaultHeight: 165,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 170">
      <path d="M18 18 L152 18 L152 118 L118 152 L18 152 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M118 152 L118 118 L152 118" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M40 54 L126 54 M40 78 L112 78 M40 102 L92 102" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'speech-bubble',
    name: 'Speech Bubble',
    category: 'boards',
    defaultWidth: 210,
    defaultHeight: 155,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 160">
      <path d="M36 22 L174 22 C188 22, 196 32, 196 46 L196 98 C196 112, 188 120, 174 120 L84 120 L48 148 L54 120 L36 120 C22 120, 14 112, 14 98 L14 46 C14 32, 22 22, 36 22 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
    </svg>`,
  },
  {
    id: 'thought-cloud',
    name: 'Thought Cloud',
    category: 'boards',
    defaultWidth: 210,
    defaultHeight: 160,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 165">
      <path d="M56 106 C32 106, 18 92, 20 74 C22 58, 36 48, 52 50 C58 28, 82 16, 106 22 C126 14, 154 22, 162 42 C182 44, 196 58, 194 76 C192 94, 178 106, 158 106 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <circle cx="56" cy="126" r="10" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="38" cy="146" r="6" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'browser-window',
    name: 'Browser Frame',
    category: 'boards',
    defaultWidth: 250,
    defaultHeight: 175,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 180">
      <rect x="14" y="14" width="232" height="152" rx="12" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M14 48 L246 48" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <circle cx="34" cy="31" r="4" fill="none" stroke="currentColor" stroke-width="3"/>
      <circle cx="50" cy="31" r="4" fill="none" stroke="currentColor" stroke-width="3"/>
      <circle cx="66" cy="31" r="4" fill="none" stroke="currentColor" stroke-width="3"/>
      <rect x="88" y="24" width="136" height="14" rx="7" fill="none" stroke="currentColor" stroke-width="2.5"/>
    </svg>`,
  },
  {
    id: 'checklist-board',
    name: 'Checklist',
    category: 'boards',
    defaultWidth: 170,
    defaultHeight: 195,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 175 200">
      <rect x="18" y="24" width="139" height="160" rx="12" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <rect x="58" y="12" width="59" height="22" rx="6" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M38 68 L46 76 L60 60 M74 68 L134 68" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M38 106 L46 114 L60 98 M74 106 L134 106" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M38 144 L46 152 L60 136 M74 144 L124 144" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },

  // ==================== EXPLAINER ICONS & CONCEPTS ====================
  {
    id: 'lightbulb',
    name: 'Lightbulb Idea',
    category: 'concepts',
    defaultWidth: 145,
    defaultHeight: 175,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 180">
      <path d="M75 28 C46 28, 28 50, 28 74 C28 94, 42 106, 50 120 L54 134 L96 134 L100 120 C108 106, 122 94, 122 74 C122 50, 104 28, 75 28 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M56 146 L94 146 M60 158 L90 158 M66 168 L84 168" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M75 8 L75 18 M20 42 L28 48 M130 42 L122 48 M12 76 L22 76 M128 76 L138 76" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M62 84 C68 74, 82 74, 88 84 M75 84 L75 112" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'growth-chart',
    name: 'Growth Chart',
    category: 'concepts',
    defaultWidth: 210,
    defaultHeight: 165,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 170">
      <path d="M24 22 L24 146 L192 146" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M36 128 L76 92 L114 106 L176 34" fill="none" stroke="currentColor" stroke-width="5"/>
      <path d="M150 32 L178 32 L176 60" fill="none" stroke="currentColor" stroke-width="5"/>
    </svg>`,
  },
  {
    id: 'bar-chart',
    name: 'Bar Stats',
    category: 'concepts',
    defaultWidth: 195,
    defaultHeight: 160,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 165">
      <path d="M16 144 L186 144" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <rect x="30" y="94" width="28" height="50" rx="4" fill="none" stroke="currentColor" stroke-width="4"/>
      <rect x="72" y="64" width="28" height="80" rx="4" fill="none" stroke="currentColor" stroke-width="4"/>
      <rect x="114" y="80" width="28" height="64" rx="4" fill="none" stroke="currentColor" stroke-width="4"/>
      <rect x="152" y="28" width="28" height="116" rx="4" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'rocket',
    name: 'Rocket Launch',
    category: 'concepts',
    defaultWidth: 150,
    defaultHeight: 180,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 155 185">
      <path d="M78 16 C104 42, 112 80, 106 120 L50 120 C44 80, 52 42, 78 16 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <circle cx="78" cy="70" r="14" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M50 96 L24 126 L48 124 M106 96 L132 126 L108 124" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M62 128 C60 148, 70 162, 78 172 C86 162, 96 148, 94 128" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'money-stack',
    name: 'Money / Cash',
    category: 'concepts',
    defaultWidth: 195,
    defaultHeight: 130,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 135">
      <rect x="18" y="22" width="164" height="82" rx="10" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <circle cx="100" cy="63" r="22" fill="none" stroke="currentColor" stroke-width="4"/>
      <path d="M100 47 L100 79 M108 54 C108 50, 92 50, 92 57 C92 63, 108 63, 108 70 C108 76, 92 76, 92 71" fill="none" stroke="currentColor" stroke-width="3.5"/>
      <path d="M32 114 L168 114" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'creator-person',
    name: 'Creator Figure',
    category: 'concepts',
    defaultWidth: 130,
    defaultHeight: 185,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 195">
      <circle cx="70" cy="38" r="22" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M70 60 L70 124" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M26 92 C44 78, 56 76, 70 82 C84 76, 98 78, 118 66" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M70 124 L42 178 M70 124 L98 178" fill="none" stroke="currentColor" stroke-width="4.5"/>
    </svg>`,
  },
  {
    id: 'clock-timer',
    name: 'Clock / Time',
    category: 'concepts',
    defaultWidth: 145,
    defaultHeight: 145,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150">
      <circle cx="75" cy="75" r="56" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M75 40 L75 76 L104 90" fill="none" stroke="currentColor" stroke-width="5"/>
      <path d="M75 26 L75 32 M75 118 L75 124 M26 75 L32 75 M118 75 L124 75" fill="none" stroke="currentColor" stroke-width="3.5"/>
    </svg>`,
  },
  {
    id: 'shield-lock',
    name: 'Security Shield',
    category: 'concepts',
    defaultWidth: 145,
    defaultHeight: 165,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 170">
      <path d="M75 16 L130 38 L130 84 C130 120, 106 144, 75 156 C44 144, 20 120, 20 84 L20 38 Z" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M52 86 L68 102 L100 66" fill="none" stroke="currentColor" stroke-width="5"/>
    </svg>`,
  },
  {
    id: 'gear-system',
    name: 'System Gear',
    category: 'concepts',
    defaultWidth: 145,
    defaultHeight: 145,
    recommendedEntrance: 'draw',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150">
      <circle cx="75" cy="75" r="22" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M65 18 L85 18 L89 34 C95 36, 101 39, 106 43 L122 36 L134 52 L122 65 C124 72, 124 78, 122 85 L134 98 L122 114 L106 107 C101 111, 95 114, 89 116 L85 132 L65 132 L61 116 C55 114, 49 111, 44 107 L28 114 L16 98 L28 85 C26 78, 26 72, 28 65 L16 52 L28 36 L44 43 C49 39, 55 36, 61 34 Z" fill="none" stroke="currentColor" stroke-width="4"/>
    </svg>`,
  },
  {
    id: 'check-badge',
    name: 'Checkmark',
    category: 'concepts',
    defaultWidth: 135,
    defaultHeight: 135,
    recommendedEntrance: 'hand-sketch',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r="54" fill="none" stroke="currentColor" stroke-width="4.5"/>
      <path d="M44 72 L62 90 L98 50" fill="none" stroke="currentColor" stroke-width="6"/>
    </svg>`,
  },
];

export const PREMADE_BOARD_ASSETS: PremadeBoardAsset[] = [
  ...HANDCRAFTED_BOARD_ASSETS,
  ...GENERATED_BOARD_ASSETS,
];

