'use strict';

const config = require('./configuration');

exports.handler = async (event) => {
  const request = event.Records[0].cf.request;
  const domainName = request.headers.host[0].value;

  // Build the logout URL - note the correct endpoint and parameters
  const logoutUrl = `https://${config.cognitoAuthDomain}/logout?` +
    `client_id=${config.clientId}&` +
    `logout_uri=${encodeURIComponent(`https://${domainName}/`)}`;

  console.log('Redirecting to logout URL:', logoutUrl);

  return {
    status: '302',
    statusDescription:  'Found',
    headers: {
      location: [{ key: 'Location', value: logoutUrl }],
      'cache-control':  [{ key: 'Cache-Control', value: 'no-cache' }],
      'set-cookie': [
        { key: 'Set-Cookie', value: `spa-auth-edge-id-token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly` },
        { key: 'Set-Cookie', value: `spa-auth-edge-access-token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly` },
        { key: 'Set-Cookie', value:  `spa-auth-edge-refresh-token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly` },
        { key:  'Set-Cookie', value: `spa-auth-edge-nonce=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Secure; HttpOnly` }
      ]
    }
  };
};