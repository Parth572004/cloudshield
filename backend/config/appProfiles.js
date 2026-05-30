function normalizePhone(value = "") {
  return String(value).replace(/[^\d+]/g, "");
}

const DEFAULT_ADMIN_PHONES = [
  "+15555550101",
  "+15555550102"
];

function splitList(value = "") {
  return String(value)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function getAdminPhoneRecipients() {
  const configuredPhones = splitList(process.env.ADMIN_ALERT_PHONES);
  const recipients = (configuredPhones.length ? configuredPhones : DEFAULT_ADMIN_PHONES)
    .map(normalizePhone)
    .filter(Boolean);

  return recipients.length ? recipients : DEFAULT_ADMIN_PHONES;
}

function getSeedAccountConfigs() {
  return [
    {
      name: process.env.STANDARD_USER_NAME || "Standard User",
      email: String(process.env.STANDARD_USER_EMAIL || "standard@cloudshield.local").trim().toLowerCase(),
      password: process.env.STANDARD_USER_PASSWORD || "CloudShieldUser123!",
      accountType: "standard",
      cloudProvider: null,
      cloudConnected: false,
      cloudConnectionMode: null
    },
    {
      name: process.env.DEMO_USER_NAME || "CloudShield Demo",
      email: String(process.env.DEMO_USER_EMAIL || "demo@cloudshield.local").trim().toLowerCase(),
      password: process.env.DEMO_USER_PASSWORD || "CloudShieldDemo123!",
      accountType: "demo",
      cloudProvider: "gcp",
      cloudConnected: true,
      cloudConnectionMode: "demo"
    }
  ];
}

module.exports = {
  getAdminPhoneRecipients,
  getSeedAccountConfigs,
  normalizePhone
};
