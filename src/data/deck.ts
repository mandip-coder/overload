import type { CardColor, CardDef, CircuitAction } from '../types/game';

export const CARD_BACK_IMAGE = '/images/61_card_back_overload.png';

const COLOR_SHAPE: Record<CardColor, CardDef['shape']> = {
  red: '▲',
  blue: '◆',
  green: '●',
  yellow: '■',
  glitch: '⚡',
};

const COLOR_LABEL: Record<Exclude<CardColor, 'glitch'>, string> = {
  red: 'Crimson',
  blue: 'Cyber',
  green: 'Venom',
  yellow: 'Solar',
};

const CIRCUIT_META: Record<
  CircuitAction,
  { name: string; shortCode: string; description: string; slug: string; baseIndex: number }
> = {
  reverse: {
    name: 'Reverse',
    shortCode: 'RV',
    description: 'Immediately reverses play direction (acts as Skip / extra turn in 2-player games). Adds 0 to Stack.',
    slug: 'reverse',
    baseIndex: 37,
  },
  shield: {
    name: 'Shield',
    shortCode: 'SH',
    description: 'Block 1 Overload or failed Bluff penalty completely. Auto-prompts out-of-turn or equips protection.',
    slug: 'shield',
    baseIndex: 41,
  },
  steal: {
    name: 'Steal',
    shortCode: 'ST',
    description: "Take 1 saved Energy card from any opponent's Vault and place it into your own Vault.",
    slug: 'steal',
    baseIndex: 45,
  },
  double_down: {
    name: 'Double-Down',
    shortCode: '2x',
    description: 'The next active player must play 2 cards on their turn and cannot Cash-Out.',
    slug: 'double_down',
    baseIndex: 49,
  },
  peek: {
    name: 'Peek',
    shortCode: 'PK',
    description: "Secretly inspect any face-down Bluff card on the Stack (or 1 card from an opponent's hand) for 4s.",
    slug: 'peek',
    baseIndex: 53,
  },
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildCardCatalog(): CardDef[] {
  const catalog: CardDef[] = [];
  const colors: Exclude<CardColor, 'glitch'>[] = ['red', 'blue', 'green', 'yellow'];

  // 36 Energy Cards (01..36)
  colors.forEach((color, cIdx) => {
    for (let val = 1; val <= 9; val++) {
      const idx = cIdx * 9 + val;
      catalog.push({
        id: `energy_${color}_${val}`,
        deckIndex: idx,
        name: `${COLOR_LABEL[color]} Energy ${val}`,
        shortCode: String(val),
        category: 'energy',
        color,
        value: val,
        description: `Adds +${val} to the Center Stack. Can also be played face-down as a Blind Bluff (declare 1–9).`,
        imagePath: `/images/${pad2(idx)}_energy_${color}_${val}.png`,
        shape: COLOR_SHAPE[color],
      });
    }
  });

  // 20 Circuit Cards (37..56)
  const circuitOrder: CircuitAction[] = ['reverse', 'shield', 'steal', 'double_down', 'peek'];
  circuitOrder.forEach((action) => {
    const meta = CIRCUIT_META[action];
    colors.forEach((color, cIdx) => {
      const idx = meta.baseIndex + cIdx;
      catalog.push({
        id: `circuit_${action}_${color}`,
        deckIndex: idx,
        name: `${COLOR_LABEL[color]} ${meta.name}`,
        shortCode: meta.shortCode,
        category: 'circuit',
        color,
        value: 0,
        action,
        description: meta.description,
        imagePath: `/images/${pad2(idx)}_circuit_${meta.slug}_${color}.png`,
        shape: COLOR_SHAPE[color],
      });
    });
  });

  // 4 Glitch Cards (57..60)
  catalog.push(
    {
      id: 'glitch_system_reset',
      deckIndex: 57,
      name: 'System Reset',
      shortCode: 'R0',
      category: 'glitch',
      color: 'glitch',
      value: 0,
      action: 'system_reset',
      description: 'Immediately resets the Center Stack total back to 0 and clears all Stack cards to the discard pile.',
      imagePath: '/images/57_glitch_system_reset.png',
      shape: '⚡',
    },
    {
      id: 'glitch_overclock',
      deckIndex: 58,
      name: 'Overclock',
      shortCode: 'OC',
      category: 'glitch',
      color: 'glitch',
      value: 0,
      action: 'overclock',
      description: 'Permanently shifts the Overload Limit for the rest of the round to 15 (High Danger) or 25 (Extended).',
      imagePath: '/images/58_glitch_overclock.png',
      shape: '⚡',
    },
    {
      id: 'glitch_emp',
      deckIndex: 59,
      name: 'EMP',
      shortCode: 'EM',
      category: 'glitch',
      color: 'glitch',
      value: 0,
      action: 'emp',
      description: 'Choose an opponent; they cannot play Circuit or Glitch cards (including Shield) until end of their next turn.',
      imagePath: '/images/59_glitch_emp.png',
      shape: '⚡',
    },
    {
      id: 'glitch_mirror',
      deckIndex: 60,
      name: 'Mirror',
      shortCode: 'MR',
      category: 'glitch',
      color: 'glitch',
      value: 0,
      action: 'mirror',
      description: 'Duplicates the exact number value (or action effect) of the last played card on the Center Stack.',
      imagePath: '/images/60_glitch_mirror.png',
      shape: '⚡',
    }
  );

  return catalog;
}

export const CARD_CATALOG: CardDef[] = buildCardCatalog();

export function shuffleCards(cards: CardDef[]): CardDef[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createShuffledDeck(): CardDef[] {
  return shuffleCards(CARD_CATALOG);
}
