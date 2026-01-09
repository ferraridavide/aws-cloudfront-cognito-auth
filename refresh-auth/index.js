'use strict';

const https = require('https');
const querystring = require('querystring');
const { parse } = require('cookie');
const config = require('./configuration');

function parseCookies(headers) {
  const cookieHeader = headers.cookie;
  if (!cookieHeader || !cookieHeader[0]) return {};
  return parse(cookieHeader[0].value);
}

async function refreshTokens(refreshToken) {
  const params = querystring.stringify({
    grant_type: 'refresh_token',
    client_id: config.clientId,
    refresh_token:  refreshToken
  });

  const authHeader = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: config.cognitoAuthDomain,
      path: '/oauth2/token',
      method: 'POST',
      headers:  {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${authHeader}`
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`Refresh failed: ${data}`));
        }
      });
    });
    
    req.on('error', reject);
    req.write(params);
    req.end();
  });
}

exports.handler = async (event) => {
  const request = event.Records[0].cf.request;
  const headers = request.headers;
  const domainName = headers.host[0].value;
  
  const params = querystring.parse(request.querystring);
  const requestedUri = params.requestedUri || '/';

  const cookies = parseCookies(headers);
  const refreshToken = cookies['spa-auth-edge-refresh-token'];

  if (!refreshToken) {
    // No refresh token - redirect to login
    return {
      status:  '302',
      statusDescription: 'Found',
      headers: {
        location: [{ key:  'Location', value: `https://${domainName}/` }],
        'cache-control': [{ key: 'Cache-Control', value: 'no-cache' }]
      }
    };
  }

  try {
    const tokens = await refreshTokens(refreshToken);

    return {
      status:  '302',
      statusDescription: 'Found',
      headers: {
        location: [{ key:  'Location', value: `https://${domainName}${requestedUri}` }],
        'cache-control': [{ key: 'Cache-Control', value: 'no-cache' }],
        'set-cookie': [
          { key: 'Set-Cookie', value:  `spa-auth-edge-id-token=${tokens.id_token}; ${config.cookieSettings.idToken}` },
          { key:  'Set-Cookie', value: `spa-auth-edge-access-token=${tokens.access_token}; ${config.cookieSettings.accessToken}` }
        ]
      }
    };

  } catch (err) {
    console.error('Refresh auth error:', err);
    // Refresh failed - clear cookies and redirect to login
    return {
      status:  '302',
      statusDescription: 'Found',
      headers: {
        location: [{ key:  'Location', value: `https://${domainName}/` }],
        'cache-control': [{ key: 'Cache-Control', value: 'no-cache' }],
        'set-cookie': [
          { key: 'Set-Cookie', value:  `spa-auth-edge-id-token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT` },
          { key: 'Set-Cookie', value: `spa-auth-edge-access-token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT` },
          { key:  'Set-Cookie', value: `spa-auth-edge-refresh-token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT` }
        ]
      }
    };
  }
};