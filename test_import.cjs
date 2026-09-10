const jwt = require('jsonwebtoken');
const axios = require('axios');
const secret = process.env.JWT_SECRET || 'secret'; // Fallback for script

const payload = { 
  sub: 'user-id', 
  agencyId: 'agency-123', 
  role: 'super_admin', 
  regionCode: 'NG', 
  currency: 'NGN', 
  sessionId: 'test-session', 
  jti: 'test-jti' 
};
const token = jwt.sign(payload, secret);

async function run() {
  try {
    const res = await axios.post('http://localhost:3000/api/v1/properties/agency-import', {
      postcode: 'M1', // Used as area/town slug for PB
      listingType: 'rent',
      limit: 1,
      agencyId: 'agency-123',
      portals: ['purplebricks']
    }, { headers: { Authorization: `Bearer ${token}` } });
    console.log('Import result:', JSON.stringify(res.data, null, 2));
  } catch (e) {
    console.error('Import error:', e.response?.data || e.message);
  }
}
run();