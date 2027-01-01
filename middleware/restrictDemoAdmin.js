export const restrictDemoAdmin = (req, res, next) => {
  const demoAdminEmail = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  const userEmail = req.user?.email?.trim().toLowerCase();

  if (
    req.user?.role === "admin" &&
    demoAdminEmail &&
    userEmail === demoAdminEmail
  ) {
    return res.status(403).json({
      success: false,
      code: "DEMO_READ_ONLY",
      message: "Demo admin accounts have read-only access.",
    });
  }

  next();
};
