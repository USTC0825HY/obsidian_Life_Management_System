// All preferences are local to this plugin. Only registered settings are persisted.
const defaults = {
  "general": {
    "desktopPosition": "right",
    "mobilePosition": "tab",
    "ribbon": true,
    "openAtStartup": true
  },
  "appearance": {
    "theme": "qingci",
    "colorMode": "auto",
    "decoration": "bamboo",
    "density": "auto",
    "showShadow": true,
    "reduceMotion": "auto"
  },
  "display": {
    "showWeekNumbers": true,
    "showAdjacent": true,
    "showTasks": true,
    "showReflection": true,
    "showMemo": true,
    "showFuturePlans": true,
    "showMonthSummary": true
  },
  "interaction": {
    "followActiveDiary": true,
    "hoverPreview": true,
    "hoverDelay": 300,
    "phonePreview": true,
    "confirmBeforeCreate": true,
    "collapsePlanDetails": true
  }
};

const palettes = [
  { id: "hu", name: "跟随 Diary & Memo OS" },
  { id: "qingci", name: "青瓷墨竹" },
  { id: "obsidian", name: "跟随 Obsidian" }
];
const options = {
  theme: palettes.map(p => p.id),
  colorMode: ["auto", "light", "dark"],
  decoration: ["bamboo", "none"],
  density: ["auto", "compact", "standard"],
  desktopPosition: ["right", "tab"],
  mobilePosition: ["tab", "right"],
  reduceMotion: ["auto", "reduce"]
};

function normalize(raw) {
  const output = {};
  for (const [group, entries] of Object.entries(defaults)) {
    const clean = output[group] = {};
    for (const [key, fallback] of Object.entries(entries)) {
      const v = raw?.[group]?.[key];
      if (key === "hoverDelay") clean[key] = Number.isFinite(v) ? Math.min(1500, Math.max(100, Math.round(v))) : fallback;
      else if (options[key]) clean[key] = options[key].includes(v) ? v : fallback;
      else clean[key] = typeof v === "boolean" ? v : fallback;
    }
  }
  // Creation always needs an explicit choice.
  output.interaction.confirmBeforeCreate = true;
  return output;
}
const getAvailableThemes = () => palettes.map(p => ({ ...p }));
const getCurrentTheme = settings => normalize(settings).appearance.theme;
function applyColorMode(root, settings) {
  root.dataset.mode = normalize(settings).appearance.colorMode;
}
function applyDecoration(root, settings) {
  root.dataset.decoration = normalize(settings).appearance.decoration;
}
function applyTheme(root, settings) {
  const { appearance } = normalize(settings);
  Object.assign(root.dataset, {
    theme: appearance.theme, density: appearance.density,
    shadow: String(appearance.showShadow), motion: appearance.reduceMotion
  });
  applyColorMode(root, settings);
  applyDecoration(root, settings);
}
function resetAppearance(settings) {
  return normalize({ ...settings, appearance: defaults.appearance });
}
return { defaults, normalize, getAvailableThemes, getCurrentTheme, applyTheme, applyColorMode, applyDecoration, resetAppearance };
