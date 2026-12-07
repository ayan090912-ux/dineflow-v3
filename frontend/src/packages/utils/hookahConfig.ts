export interface HookahOption {
  id: string;
  name: string;
  price: number;
  description?: string;
}

export interface HookahCustomizationConfig {
  bases: HookahOption[];
  heads: HookahOption[];
  extras: HookahOption[];
}

export const DEFAULT_HOOKAH_BASE_OPTIONS: HookahOption[] = [
  { id: 'regular-water', name: 'Regular Water Base', price: 0, description: 'Chilled mineral water' },
  { id: 'ice-base', name: 'Ice Base', price: 100, description: 'Double crushed ice for ultra smooth cool smoke' },
  { id: 'redbull-base', name: 'Red Bull Energy Base', price: 250, description: 'Energizing sweet fruity carbonation' },
  { id: 'milk-base', name: 'Milk & Crushed Ice', price: 150, description: 'Creamy thick velvet clouds' },
];

export const DEFAULT_HOOKAH_HEAD_OPTIONS: HookahOption[] = [
  { id: 'clay-head', name: 'Classic Clay Head', price: 0, description: 'Traditional clay for pure authentic heat' },
  { id: 'silicone-head', name: 'Ceramic Silicone Head', price: 100, description: 'Even heat distribution & longer session' },
];

export const DEFAULT_HOOKAH_EXTRA_OPTIONS: HookahOption[] = [
  { id: 'disposable-pipe', name: 'Disposable Hygienic Pipe', price: 50, description: 'Individually sealed sterile pipe' },
  { id: 'extra-coal', name: 'Extra Coconut Coal', price: 50, description: 'Organic slow-burn coconut cubes' },
  { id: 'ice-tip-hose', name: 'Ice Tip Freezing Hose', price: 100, description: 'Sub-zero frozen mouthpiece tip' },
];

export const DEFAULT_HOOKAH_CUSTOMIZATION: HookahCustomizationConfig = {
  bases: DEFAULT_HOOKAH_BASE_OPTIONS,
  heads: DEFAULT_HOOKAH_HEAD_OPTIONS,
  extras: DEFAULT_HOOKAH_EXTRA_OPTIONS,
};

export function resolveHookahCustomization(restaurant?: any): HookahCustomizationConfig {
  const custom =
    restaurant?.billingSettingsJson?.hookahCustomization ||
    restaurant?.billing_settings_json?.hookahCustomization ||
    restaurant?.theme?.hookahCustomization;

  if (!custom) {
    return DEFAULT_HOOKAH_CUSTOMIZATION;
  }

  return {
    bases: Array.isArray(custom.bases) && custom.bases.length > 0 ? custom.bases : DEFAULT_HOOKAH_BASE_OPTIONS,
    heads: Array.isArray(custom.heads) && custom.heads.length > 0 ? custom.heads : DEFAULT_HOOKAH_HEAD_OPTIONS,
    extras: Array.isArray(custom.extras) ? custom.extras : DEFAULT_HOOKAH_EXTRA_OPTIONS,
  };
}
