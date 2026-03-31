const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const [, token] = authHeader.split(" ");

  if (!token) {
    return res.status(401).json({
      message: "Authentication required."
    });
  }

  try {
    const secret = process.env.JWT_SECRET || "cloudshield-demo-secret";
    const decoded = jwt.verify(token, secret);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name,
      accountType: decoded.accountType || "standard"
    };
    return next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token."
    });
  }
}

module.exports = authMiddleware;
