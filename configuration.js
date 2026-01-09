const config = {
  userPoolId: "us-east-1_XXXXXXXXX",
  cognitoIdpBaseUrl: "https://cognito-idp.eu-central-1.amazonaws.com",
  clientId: "your-app-client-id",
  clientSecret: "your-app-client-secret", // Optional, only if configured
  oauthScopes: ["openid", "email", "profile"],
  cognitoAuthDomain: "your-domain.auth.us-east-1.amazoncognito.com",
  redirectPathSignIn: "/parseauth",
  redirectPathSignOut: "/signout",
  redirectPathAuthRefresh: "/refreshauth",
  cookieSettings: {
    idToken: "Path=/; Secure; HttpOnly; SameSite=Lax",
    accessToken: "Path=/; Secure; HttpOnly; SameSite=Lax",
    refreshToken:  "Path=/; Secure; HttpOnly; SameSite=Lax",
    nonce: "Path=/; Secure; HttpOnly; SameSite=Lax"
  },
  cloudFrontHeaders: {
    "content-type": [{ key: "Content-Type", value: "text/html; charset=UTF-8" }],
    "cache-control": [{ key: "Cache-Control", value: "no-cache" }]
  }
};

module.exports = config;