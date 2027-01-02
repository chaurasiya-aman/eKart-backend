import { CATEGORY_MAP } from "./constants.js";

export const isShoppingQuery = (text, knownBrands = []) => {
  const hasBrand = knownBrands.some((brand) =>
    brand && text.toLowerCase().includes(brand.toLowerCase())
  );

  return (
    /\b(mobiles?|phones?|smartphones?|tabs?|laptops?|notebooks?|tablets?|ipads?|buy|show|find|suggest|recommend|budget|price|under|above|cheap|brand|compare|vs|which|gaming|deals?)\b/i.test(text) ||
    /\bbest\s+deals\b/i.test(text) ||
    /\b\d+(?:\.\d+)?k\b/i.test(text) ||
    hasBrand
  );
};

export const filterProducts = (products, inputText) => {
  const text = inputText.toLowerCase().trim().replace(
    /(\d+(?:\.\d+)?)\s*k\b/g,
    (_, amount) => String(Number(amount) * 1000)
  );

  let filtered = [...products];

  for (const [category, pattern] of Object.entries(CATEGORY_MAP)) {
    if (pattern.test(text)) {
      filtered = filtered.filter(
        (product) => product.category?.toLowerCase() === category
      );
      break;
    }
  }

  const brands = [
    ...new Set(
      products
        .map((product) => product.brand?.toLowerCase().trim())
        .filter(Boolean)
    ),
  ];
  const matchedBrand = brands.find((brand) => text.includes(brand));

  if (matchedBrand) {
    filtered = filtered.filter(
      (product) => product.brand?.toLowerCase().trim() === matchedBrand
    );
  }

  const rangeMatch = text.match(/(\d[\d,]*)\s*(to|-)\s*(\d[\d,]*)/);
  if (rangeMatch) {
    const min = parseInt(rangeMatch[1].replace(/,/g, ""));
    const max = parseInt(rangeMatch[3].replace(/,/g, ""));
    filtered = filtered.filter((product) => {
      const price = Number(product.productPrice);
      return !Number.isNaN(price) && price >= min && price <= max;
    });
  }

  const underMatch = text.match(/under\s*(?:₹|rs\.?\s*)?(\d[\d,]*)/);
  if (underMatch) {
    const max = parseInt(underMatch[1].replace(/,/g, ""));
    filtered = filtered.filter((product) => Number(product.productPrice) <= max);
  }

  const aboveMatch = text.match(/above\s*(?:₹|rs\.?\s*)?(\d[\d,]*)/);
  if (aboveMatch) {
    const min = parseInt(aboveMatch[1].replace(/,/g, ""));
    filtered = filtered.filter((product) => Number(product.productPrice) >= min);
  }

  if (
    /my budget|within budget|affordable|cheapest|cheap|best deals/.test(text) &&
    !underMatch &&
    !rangeMatch &&
    !aboveMatch
  ) {
    filtered.sort((a, b) => Number(a.productPrice) - Number(b.productPrice));
  }

  filtered = filtered.filter(
    (product, index, allProducts) =>
      index ===
      allProducts.findIndex(
        (item) =>
          item.productName === product.productName &&
          item.productPrice === product.productPrice
      )
  );

  return filtered.slice(0, 6);
};
