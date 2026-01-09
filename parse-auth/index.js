'use strict';

const https = require('https');
const querystring = require('querystring');
const config = require('./configuration');

async function exchangeCodeForTokens(code, redirectUri) {
  const params = querystring.stringify({
    grant_type: 'authorization_code',
    client_id: config.clientId,
    redirect_uri: redirectUri,
    code:  code
  });

  const authHeader = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64');

  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname:  config.cognitoAuthDomain,
      path: '/oauth2/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`Token exchange failed:  ${data}`));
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
  const domainName = request.headers.host[0].value;
  
  // Parse query string
  const params = querystring.parse(request.querystring);
  
  if (params.error) {
    return {
      status:  '400',
      statusDescription: 'Bad Request',
      body: `Authentication error: ${params.error_description || params.error}`,
      headers: config.cloudFrontHeaders
    };
  }

  const code = params.code;
  const state = params.state;

  if (! code || !state) {
    return {
      status: '400',
      statusDescription: 'Bad Request',
      body: 'Missing authorization code or state',
      headers: config.cloudFrontHeaders
    };
  }

  try {
    // Decode state to get original requested URI
    const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
    const requestedUri = stateData.requestedUri || '/';

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(
      code,
      `https://${domainName}${config.redirectPathSignIn}`
    );

    // Set cookies and redirect to original page
    return {
      status:  '302',
      statusDescription: 'Found',
      headers: {
        location: [{ key: 'Location', value: `https://${domainName}${requestedUri}` }],
        'cache-control': [{ key: 'Cache-Control', value:  'no-cache' }],
        'set-cookie': [
          { key: 'Set-Cookie', value: `spa-auth-edge-id-token=${tokens.id_token}; ${config.cookieSettings.idToken}` },
          { key: 'Set-Cookie', value: `spa-auth-edge-access-token=${tokens.access_token}; ${config.cookieSettings.accessToken}` },
          { key: 'Set-Cookie', value: `spa-auth-edge-refresh-token=${tokens.refresh_token}; ${config.cookieSettings.refreshToken}` }
        ]
      }
    };

  } catch (err) {
    console.error('Parse auth error:', err);
    return {
      status: '500',
      statusDescription: 'Internal Server Error',
      body: 'Authentication failed',
      headers:  config.cloudFrontHeaders
    };
  }
};