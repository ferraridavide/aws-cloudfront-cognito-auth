'use strict';

const { parse } = require('cookie');
const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');
const config = require('./configuration');

// JWKS client to get Cognito public keys
const client = jwksClient({
  jwksUri: `${config.cognitoIdpBaseUrl}/${config.userPoolId}/.well-known/jwks.json`,
  cache: true,
  cacheMaxAge: 600000 // 10 minutes
});

function getKey(header, callback) {
  client.getSigningKey(header.kid, (err, key) => {
    if (err) {
      callback(err);
      return;
    }
    callback(null, key.getPublicKey());
  });
}

function parseCookies(headers) {
  const cookieHeader = headers.cookie;
  if (!cookieHeader || !cookieHeader[0]) return {};
  return parse(cookieHeader[0].value);
}

function redirectToLogin(request, callbackPath) {
  const domainName = request.headers.host[0].value;
  const requestedUri = request.uri + (request.querystring ?  `?${request.querystring}` : '');
  
  // Create nonce for CSRF protection
  const nonce = require('crypto').randomBytes(16).toString('hex');
  
  // Build the Cognito authorization URL
  const authUrl = `https://${config.cognitoAuthDomain}/oauth2/authorize?` +
    `client_id=${config.clientId}&` +
    `redirect_uri=https://${domainName}${config.redirectPathSignIn}&` +
    `response_type=code&` +
    `scope=${config.oauthScopes.join('+')}&` +
    `state=${Buffer.from(JSON.stringify({ requestedUri, nonce })).toString('base64')}`;

  return {
    status: '302',
    statusDescription: 'Found',
    headers:  {
      location: [{ key: 'Location', value: authUrl }],
      'cache-control': [{ key: 'Cache-Control', value: 'no-cache' }],
      'set-cookie': [
        { key: 'Set-Cookie', value: `spa-auth-edge-nonce=${nonce}; ${config.cookieSettings.nonce}` }
      ]
    }
  };
}

exports.handler = async (event) => {
  const request = event.Records[0].cf.request;
  const headers = request.headers;
  
  // Allow auth callback paths through without checking
  if (request.uri === config.redirectPathSignIn ||
      request.uri === config.redirectPathSignOut ||
      request.uri === config.redirectPathAuthRefresh) {
    return request;
  }

  const cookies = parseCookies(headers);
  const idToken = cookies['spa-auth-edge-id-token'];
  const accessToken = cookies['spa-auth-edge-access-token'];
  const refreshToken = cookies['spa-auth-edge-refresh-token'];

  // No tokens - redirect to login
  if (!idToken || !accessToken) {
    return redirectToLogin(request);
  }

  // Verify the token
  try {
    await new Promise((resolve, reject) => {
      jwt.verify(
        idToken,
        getKey,
        {
          audience: config.clientId,
          issuer: `${config.cognitoIdpBaseUrl}/${config.userPoolId}`,
          algorithms: ['RS256']
        },
        (err, decoded) => {
          if (err) {
            // Token expired - try refresh
            if (err.name === 'TokenExpiredError' && refreshToken) {
              // Redirect to refresh endpoint
              reject({ needsRefresh: true });
            } else {
              reject(err);
            }
          } else {
            resolve(decoded);
          }
        }
      );
    });

    // Token valid - continue to origin
    return request;

  } catch (err) {
    if (err.needsRefresh) {
      // Redirect to refresh auth
      const domainName = headers.host[0].value;
      const requestedUri = request.uri + (request.querystring ? `?${request.querystring}` : '');
      return {
        status: '302',
        statusDescription: 'Found',
        headers:  {
          location:  [{
            key: 'Location',
            value: `https://${domainName}${config.redirectPathAuthRefresh}?requestedUri=${encodeURIComponent(requestedUri)}`
          }],
          'cache-control': [{ key: 'Cache-Control', value: 'no-cache' }]
        }
      };
    }
    
    // Token invalid - redirect to login
    return redirectToLogin(request);
  }
};