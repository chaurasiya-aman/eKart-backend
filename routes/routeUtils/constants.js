export const AI_CONFIG = {
  model: "openai/gpt-oss-20b",
  temperature: 0.6,
  max_tokens: 512,
  history_limit: 8,
};

export const SHOPPING_KEYWORDS =
  /mobile|phone|smartphone|laptop|notebook|tablet|ipad|buy|show|find|suggest|recommend|budget|price|under|above|cheap|brand|compare|vs|which/i;

export const CATEGORY_MAP = {
  mobile: /\b(mobiles?|phones?|smartphones?)\b/,
  laptop: /\b(laptops?|notebooks?|computers?)\b/,
  tab: /\b(tabs?|tablets?|ipads?)\b/,
};
