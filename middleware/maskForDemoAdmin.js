import "dotenv/config";

const DEMO_ADMIN = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
if (!DEMO_ADMIN) throw new Error("DEMO_ADMIN_EMAIL is not set");

const PRIVATE = /^(email|phone|phoneNo|address|shippingAddress|city|zipCode|pincode|about|profilePicPublicId)$/i;

const mask = (value, hide = false) => {
  if (Array.isArray(value)) return value.map((v) => mask(v, hide));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, mask(v, hide || PRIVATE.test(k))]),
    );
  }
  return hide && value ? "Hidden" : value;
};

export const maskForDemoAdmin = (req, res, next) => {
  if (req.user?.email?.toLowerCase() !== DEMO_ADMIN) return next();

  const json = res.json.bind(res);
  res.json = (body) => json(mask(JSON.parse(JSON.stringify(body))));
  next();
};